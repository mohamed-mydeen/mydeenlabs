import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const BUCKET = 'contact-attachments';
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB raw (~4 MB base64, safely under Vercel 4.5 MB limit)
const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const uploadRateMap = new Map<string, { count: number; resetAt: number }>();

function isUploadRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = uploadRateMap.get(ip);
  if (!entry || entry.resetAt <= now) {
    uploadRateMap.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 5;
}

function hasValidSignature(ext: string, buf: Buffer): boolean {
  if (buf.length < 4) return false;
  if (ext === 'pdf') return buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46;
  if (ext === 'docx') return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  return false;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Vary', 'Origin');

  const origin = (req.headers.origin || '').replace(/\/+$/, '');
  if (
    origin === 'https://mohamedmydeen.dev' ||
    origin === 'https://www.mohamedmydeen.dev' ||
    origin === 'https://ai.mohamedmydeen.dev' ||
    origin === 'https://metricsbox.vercel.app' ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:')
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(204).end();

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseServiceKey) {
    return res.status(503).json({ error: 'Storage service unavailable.' });
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  // GET: Authenticated admin/owner requests short-lived signed download URL
  if (req.method === 'GET') {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    const { data: userData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !userData?.user) return res.status(401).json({ error: 'Invalid session.' });

    const messageId = typeof req.query?.messageId === 'string' ? req.query.messageId.trim() : '';
    if (!messageId) return res.status(400).json({ error: 'Missing messageId.' });

    const { data: msgRow, error: msgErr } = await supabaseAdmin
      .from('contact_messages')
      .select('user_id, attachment_path, attachment_name')
      .eq('id', messageId)
      .maybeSingle();

    if (msgErr || !msgRow || msgRow.user_id !== userData.user.id || !msgRow.attachment_path) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrl(msgRow.attachment_path, 60, {
        download: msgRow.attachment_name || true,
      });

    if (signErr || !signed?.signedUrl) {
      return res.status(500).json({ error: 'Unable to generate download URL.' });
    }
    return res.status(200).json({ ok: true, url: signed.signedUrl });
  }

  // POST: Public contact attachment upload (expects base64 JSON { filename, mime, contentBase64 })
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const forwarded = req.headers['x-forwarded-for'];
  const clientIp = Array.isArray(forwarded)
    ? forwarded[0]
    : (forwarded || 'unknown').split(',')[0].trim();

  if (isUploadRateLimited(clientIp)) {
    return res.status(429).json({ error: 'Too many uploads. Please wait and try again.' });
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const filename = typeof body.filename === 'string' ? body.filename.trim() : '';
  const mime = typeof body.mime === 'string' ? body.mime.trim() : '';
  const contentBase64 = typeof body.contentBase64 === 'string' ? body.contentBase64 : '';

  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if ((ext !== 'pdf' && ext !== 'docx') || !ALLOWED_MIME.has(mime) || !contentBase64) {
    return res.status(400).json({ error: 'Only valid PDF and DOCX files are allowed.' });
  }

  const buffer = Buffer.from(contentBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_BYTES || !hasValidSignature(ext, buffer)) {
    return res.status(400).json({ error: 'Invalid or oversized document (max 5 MB).' });
  }

  const storagePath = `enquiries/${randomUUID()}.${ext}`;
  const { error: uploadErr } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(storagePath, buffer, { contentType: mime, upsert: false });

  if (uploadErr) {
    return res.status(500).json({ error: 'Failed to store attachment.' });
  }

  return res.status(201).json({ ok: true, attachment_path: storagePath });
}
