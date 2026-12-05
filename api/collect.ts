import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

function parseReferrerDomain(referrer: unknown): string {
  if (typeof referrer !== 'string' || !referrer.trim()) return 'Direct';
  try {
    const url = new URL(referrer.trim());
    return url.hostname.replace(/^www\./i, '') || 'Direct';
  } catch {
    return 'Direct';
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Vary', 'Origin');

  const origin = (req.headers.origin || '').replace(/\/+$/, '');
  res.setHeader('Access-Control-Allow-Origin', origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseServiceKey) {
    return res.status(503).json({ error: 'Analytics service is not configured.' });
  }

  const apiKey =
    (typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '') ||
    (typeof req.query.key === 'string' ? req.query.key.trim() : '') ||
    (typeof req.body?.api_key === 'string' ? req.body.api_key.trim() : '');

  if (!apiKey) {
    return res.status(401).json({ error: 'Missing x-api-key header.' });
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  const { data: siteRow, error: siteError } = await supabaseAdmin
    .from('sites')
    .select('id, user_id')
    .eq('api_key', apiKey)
    .maybeSingle();

  if (siteError || !siteRow) {
    return res.status(401).json({ error: 'Invalid API key.' });
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const pagePath =
    typeof body.page_path === 'string' && body.page_path.trim()
      ? body.page_path.trim().slice(0, 500)
      : '/';
  const eventName =
    typeof body.event_name === 'string' && body.event_name.trim()
      ? body.event_name.trim().slice(0, 60)
      : 'pageview';
  const referrerDomain = parseReferrerDomain(body.referrer);
  const visitorId =
    typeof body.visitor_id === 'string' && body.visitor_id.trim()
      ? body.visitor_id.trim().slice(0, 120)
      : `v_${Math.random().toString(36).slice(2, 12)}`;
  const deviceType =
    typeof body.device_type === 'string' && body.device_type.trim()
      ? body.device_type.trim().slice(0, 40)
      : 'Desktop';
  const browser =
    typeof body.browser === 'string' && body.browser.trim()
      ? body.browser.trim().slice(0, 60)
      : 'Unknown';
  const os =
    typeof body.os === 'string' && body.os.trim()
      ? body.os.trim().slice(0, 60)
      : 'Unknown';
  const country =
    (typeof req.headers['x-vercel-ip-country'] === 'string'
      ? req.headers['x-vercel-ip-country'].trim()
      : '') || null;

  const { error: insertError } = await supabaseAdmin.from('analytics_events').insert({
    site_id: siteRow.id,
    user_id: siteRow.user_id,
    visitor_id: visitorId,
    page_path: pagePath,
    event_name: eventName,
    referrer_domain: referrerDomain,
    device_type: deviceType,
    browser,
    os,
    country,
  });

  if (insertError) {
    console.error('Analytics collect insert error:', insertError);
    return res.status(500).json({ error: 'Failed to record analytics event.' });
  }

  return res.status(201).json({ ok: true });
}
