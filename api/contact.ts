import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

const VALID_CATEGORIES = new Set([
  'Website Development',
  'Freelance Project',
  'Collaboration',
  'Job Opportunity',
  'General Enquiry',
  'Other',
]);

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function sanitizeText(input: string): string {
  // Strip control characters and angle brackets to mitigate XSS/injection
  return input.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
}

// Simple per-instance rate limiter: max 5 contact submissions per 5 minutes per IP
const rateMap = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + 5 * 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 5;
}

const DEFAULT_ALLOWED_ORIGINS = [
  'https://mohamedmydeen.dev',
  'https://www.mohamedmydeen.dev',
  'https://ai.mohamedmydeen.dev',
  'https://blog.mohamedmydeen.dev',
  'https://mydeen.vercel.app',
  'https://mydeenblog.vercel.app',
];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Vary', 'Origin');
  const configuredOrigins = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const allowedOrigins = Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...configuredOrigins]));
  const primaryOrigin = allowedOrigins[0];
  const origin = (req.headers.origin || '').replace(/\/+$/, '');

  const apiKey =
    (typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '') ||
    (typeof req.query?.key === 'string' ? req.query.key.trim() : '');

  if (apiKey) {
    // Allow cross-origin requests from any site when using an API key
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  } else if (
    allowedOrigins.includes(origin) ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:')
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', primaryOrigin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const forwarded = req.headers['x-forwarded-for'];
  const clientIp = Array.isArray(forwarded)
    ? forwarded[0]
    : (forwarded || 'unknown').split(',')[0].trim();

  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      error: 'Too many messages sent recently. Please wait a few minutes and try again.',
    });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return res.status(503).json({
      error: 'Contact service is temporarily unavailable. Please try again later.',
    });
  }

  let body: Record<string, unknown>;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  } catch {
    return res.status(400).json({ error: 'Invalid request format.' });
  }

  // Honeypot spam trap: silently succeed if automated bot fills hidden field
  if (body.website || body._hp) {
    return res.status(200).json({ ok: true });
  }

  const fullName = sanitizeText(String(body.full_name || ''));
  const email = sanitizeText(String(body.email || ''));
  const phone = body.phone ? sanitizeText(String(body.phone)).slice(0, 40) : null;
  const company = body.company ? sanitizeText(String(body.company)).slice(0, 120) : null;
  const rawCategory = sanitizeText(String(body.enquiry_category || 'General Enquiry'));
  const enquiryCategory = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'General Enquiry';
  const subject = sanitizeText(String(body.subject || ''));
  const message = sanitizeText(String(body.message || ''));
  const rawAttachmentPath =
    typeof body.attachment_path === 'string' ? sanitizeText(body.attachment_path).slice(0, 200) : '';
  const attachmentPath = rawAttachmentPath.startsWith('enquiries/') ? rawAttachmentPath : null;
  const attachmentName =
    attachmentPath && typeof body.attachment_name === 'string'
      ? sanitizeText(body.attachment_name).slice(0, 160)
      : null;
  const attachmentMime =
    attachmentPath && typeof body.attachment_mime === 'string'
      ? sanitizeText(body.attachment_mime).slice(0, 120)
      : null;
  const attachmentSize =
    attachmentPath && typeof body.attachment_size === 'number' && body.attachment_size > 0
      ? Math.min(body.attachment_size, 5 * 1024 * 1024)
      : null;

  if (fullName.length < 2 || fullName.length > 120) {
    return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
  }
  if (!EMAIL_REGEX.test(email) || email.length > 160) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (subject.length < 2 || subject.length > 200) {
    return res.status(400).json({ error: 'Please enter a subject (at least 2 characters).' });
  }
  if (message.length < 5 || message.length > 5000) {
    return res.status(400).json({ error: 'Please enter a message (at least 5 characters).' });
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  let siteId: string | null = null;
  let userId: string | null = null;

  if (apiKey) {
    const { data: siteRow, error: siteError } = await supabaseAdmin
      .from('sites')
      .select('id, user_id, domain')
      .eq('api_key', apiKey)
      .maybeSingle();

    if (siteError || !siteRow) {
      return res.status(401).json({ error: 'Invalid API key.' });
    }

    siteId = siteRow.id;
    userId = siteRow.user_id;
  } else {
    // Owner portfolio/blog/AI contact form without x-api-key: resolve owner via sites or primary owner account
    const { data: ownerSite } = await supabaseAdmin
      .from('sites')
      .select('id, user_id')
      .in('domain', [
        'mohamedmydeen.dev',
        'www.mohamedmydeen.dev',
        'ai.mohamedmydeen.dev',
        'blog.mohamedmydeen.dev',
        'mydeen.vercel.app',
      ])
      .limit(1)
      .maybeSingle();

    if (ownerSite) {
      siteId = ownerSite.id;
      userId = ownerSite.user_id;
    } else {
      const { data: ownerUsers } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
      const users = ownerUsers?.users ?? [];
      const primaryOwner =
        users.find((u) => u.email?.toLowerCase() === 'mohamedmydeen.sd@gmail.com') ||
        users.find((u) => u.email?.toLowerCase() === 'mmohamedukasha83@gmail.com');
      if (primaryOwner) {
        userId = primaryOwner.id;
      }
    }

    if (!userId) {
      console.error('Contact routing error: unable to resolve recipient user_id');
      return res.status(500).json({
        error: 'Unable to route your message right now. Please try again later.',
      });
    }
  }

  const { data, error } = await supabaseAdmin
    .from('contact_messages')
    .insert({
      full_name: fullName,
      email,
      phone: phone || null,
      company: company || null,
      enquiry_category: enquiryCategory,
      subject,
      message,
      is_read: false,
      is_replied: false,
      is_archived: false,
      ...(attachmentPath
        ? {
            attachment_path: attachmentPath,
            attachment_name: attachmentName,
            attachment_mime: attachmentMime,
            attachment_size: attachmentSize,
          }
        : {}),
      ...(siteId ? { site_id: siteId } : {}),
      ...(userId ? { user_id: userId } : {}),
    })
    .select('id, created_at')
    .single();

  if (error) {
    console.error('Contact message insert error:', error);
    return res.status(500).json({
      error: 'Unable to save your message right now. Please try again.',
    });
  }

  return res.status(201).json({
    ok: true,
    id: data.id,
    created_at: data.created_at,
  });
}
