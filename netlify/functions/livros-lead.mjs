const allowedOrigins = new Set([
  'https://tratornapratica.com.br', 'https://www.tratornapratica.com.br'
]);

function reply(status, ok = false) {
  return new Response(JSON.stringify({ ok }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}

export default async function handler(req) {
  if (req.method !== 'POST') return reply(405);
  const origin = req.headers.get('origin');
  if (!allowedOrigins.has(origin) && origin !== new URL(req.url).origin) return reply(403);
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || '')) return reply(415);
  if (Number(req.headers.get('content-length')) > 2048) return reply(413);
  let data;
  try {
    const raw = await req.text();
    if (raw.length > 2048) return reply(413);
    data = JSON.parse(raw);
  } catch { return reply(400); }
  if (!data || typeof data !== 'object') return reply(400);
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const phone = typeof data.whatsapp === 'string' ? data.whatsapp : '';
  const id = typeof data.id === 'string' ? data.id : '';
  if (data.company || name.length < 2 || name.length > 100 || !/\p{L}/u.test(name) ||
      !/^[1-9][0-9][0-9]{8,9}$/.test(phone) ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id) ||
      typeof data.optIn !== 'boolean') return reply(400);

  const endpoint = process.env.TNP_SHEETS_URL;
  const secret = process.env.TNP_SHEETS_SECRET;
  if (!secret || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint || '')) return reply(503);
  try {
    const upstream = await fetch(endpoint, {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name, whatsapp: phone, optIn: data.optIn, secret })
    });
    if (!upstream.ok || (await upstream.json())?.ok !== true) return reply(502);
    return reply(200, true);
  } catch { return reply(502); }
}
