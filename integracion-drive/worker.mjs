const SITE_ORIGIN = 'https://gape90.github.io';
const MAX_BODY = 38 * 1024 * 1024;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const pathname = new URL(request.url).pathname;
    if (origin !== SITE_ORIGIN) return new Response(null, {status:404});
    if (pathname === '/descargar') return downloadPDF(request, env);
    if (pathname !== '/enviar') return new Response(null, {status:404});
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Cache-Control': 'no-store',
      'Vary': 'Origin'
    };
    const reply = (status, data) => Response.json(data, {status, headers: cors});
    if (request.method === 'OPTIONS') {
      return new Response(null, {status: 204, headers: {
        ...cors,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'X-Drive-Verification, Content-Type'
      }});
    }
    if (request.method !== 'POST') return reply(405, {ok:false, code:'invalid'});
    if (!env.TURNSTILE_SECRET || !env.DRIVE_RELAY_SECRET || !env.DRIVE_SCRIPT_URL || !env.UPLOAD_RATE) {
      return reply(503, {ok:false, code:'configuration'});
    }
    const userKey = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!(await env.UPLOAD_RATE.limit({key:userKey})).success) {
      return reply(429, {ok:false, code:'rate'});
    }
    const token = request.headers.get('X-Drive-Verification');
    if (!token || token.length > 2048) return reply(403, {ok:false, code:'verification'});
    const length = Number(request.headers.get('Content-Length'));
    if (!request.body || !Number.isInteger(length) || length < 1 || length > MAX_BODY) {
      return reply(413, {ok:false, code:'too_large'});
    }
    try {
      const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method:'POST',
        body:new URLSearchParams({secret:env.TURNSTILE_SECRET, response:token})
      });
      const challenge = await verification.json();
      if (!challenge.success || challenge.hostname !== 'gape90.github.io' ||
          challenge.action !== 'envio_informe') return reply(403, {ok:false, code:'verification'});
      const endpoint = new URL(env.DRIVE_SCRIPT_URL);
      if (endpoint.origin !== 'https://script.google.com' ||
          !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint.pathname) ||
          endpoint.search || endpoint.hash) return reply(503, {ok:false, code:'configuration'});
      const response = await fetch(endpoint, {
        method:'POST',
        headers:{'Content-Type':'text/plain; charset=utf-8'},
        body: prependSecret(request.body, env.DRIVE_RELAY_SECRET, length),
        redirect:'manual'
      });
      let result = response;
      let previous = endpoint;
      for (let hop = 0; [301, 302, 303, 307, 308].includes(result.status) && hop < 3; hop++) {
        const location = result.headers.get('Location');
        if (!location) throw new Error();
        const next = new URL(location, previous);
        if (next.origin !== 'https://script.googleusercontent.com') throw new Error();
        result = await fetch(next.href, {method:'GET', redirect:'manual'});
        previous = next;
      }
      if (!result.ok) throw new Error();
      const outcome = await result.json();
      if (outcome.ok === true) return reply(200, {ok:true});
      const status = {invalid:400, duplicate:409, configuration:503, retry:503}[outcome.code];
      if (typeof status === 'number') return reply(status, {ok:false, code:outcome.code});
    } catch (error) {
      return reply(502, {ok:false, code:'retry'});
    }
    return reply(502, {ok:false, code:'retry'});
  }
};

function prependSecret(body, secret, length) {
  const prefix = new TextEncoder().encode(secret + '\n');
  const { readable, writable } = new FixedLengthStream(prefix.byteLength + length);
  const writer = writable.getWriter();
  writer.write(prefix).then(() => {
    writer.releaseLock();
    return body.pipeTo(writable);
  }).catch(error => {
    if (writable.locked) {
      writer.abort(error).catch(() => {});
      writer.releaseLock();
    }
  });
  return readable;
}

function downloadError(code, status) {
  return Response.json({ok:false, code}, {status, headers:{'Cache-Control':'no-store'}});
}

async function downloadPDF(request, env) {
  if (request.method !== 'POST') return downloadError('invalid',405);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/x-www-form-urlencoded')) return downloadError('invalid',415);
  if (!env.UPLOAD_RATE) return downloadError('configuration',503);
  const key = 'pdf:' + (request.headers.get('CF-Connecting-IP') || 'unknown');
  if (!(await env.UPLOAD_RATE.limit({key})).success) return downloadError('rate',429);
  const size = Number(request.headers.get('Content-Length'));
  if (!Number.isSafeInteger(size) || size < 1 || size > 9 * 1024 * 1024) return downloadError('too_large',413);
  try {
    const fields = new URLSearchParams(await request.text());
    const name = fields.get('name') || '';
    const data = fields.get('data') || '';
    if (!/^Informe_2026_[\p{L}\p{N}_]{1,80}\.pdf$/u.test(name) ||
        data.length > 4 * Math.ceil((2 * 1024 * 1024) / 3) ||
        !/^[A-Za-z0-9+/]+=*$/.test(data)) return downloadError('invalid',400);
    const decoded = atob(data);
    if (!decoded.startsWith('%PDF-') || decoded.length > 2 * 1024 * 1024) return downloadError('invalid',400);
    const asciiName = name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w.]/g,'_');
    return new Response(Uint8Array.from(decoded, c=>c.charCodeAt(0)), {headers:{
      'Content-Type':'application/pdf',
      'Content-Disposition':'attachment; filename="'+asciiName+'"; filename*=UTF-8\'\''+encodeURIComponent(name),
      'Content-Length':String(decoded.length),
      'Cache-Control':'private, no-store',
      'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':'sandbox'
    }});
  } catch {
    return downloadError('invalid',400);
  }
}
