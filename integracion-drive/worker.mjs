const MAX_BODY = 38 * 1024 * 1024;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    if (origin !== 'https://gape90.github.io' || new URL(request.url).pathname !== '/enviar') {
      return new Response(null, {status: 404});
    }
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
      if ([302, 303].includes(response.status)) {
        const next = new URL(response.headers.get('Location'));
        if (next.origin !== 'https://script.googleusercontent.com') throw new Error();
        result = await fetch(next, {redirect:'manual'});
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
