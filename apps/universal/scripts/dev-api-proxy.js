const http = require('node:http');
const https = require('node:https');

const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const requestHeaders = new Set(['accept', 'authorization', 'content-length', 'content-type', 'cookie', 'x-csrf-token']);
const accountRoute = /^\/(?:Identity|session|connect|\.well-known|signin-dinaricchords|_content)(?:\/|\?|$)|^\/account\.css(?:\?|$)/i;

function devApiProxy(next) {
  const target = new URL(process.env.DINARICCHORDS_DEV_API_ORIGIN ?? 'http://127.0.0.1:61709');
  if (!loopbackHost.test(target.host) || !['http:', 'https:'].includes(target.protocol)) {
    throw new Error('DINARICCHORDS_DEV_API_ORIGIN must be a local HTTP or HTTPS origin.');
  }
  const transport = target.protocol === 'https:' ? https : http;

  return (req, res, middlewareNext) => {
    const path = req.url ?? '';
    const accountRequest = accountRoute.test(path);
    if (!accountRequest && !/^\/api\/v1(?:\/|\?|$)/.test(path)) return next(req, res, middlewareNext);

    const host = req.headers.host ?? '';
    const origin = req.headers.origin;
    const protocol = req.socket.encrypted ? 'https' : 'http';
    if (!loopbackAddresses.has(req.socket.remoteAddress) || !loopbackHost.test(host)
      || (origin && origin !== `${protocol}://${host}`)) {
      res.writeHead(403).end();
      return;
    }

    const headers = Object.fromEntries(Object.entries(req.headers).filter(([name]) => requestHeaders.has(name)));
    if (accountRequest) headers.host = host;
    const upstream = transport.request(new URL(path, target.origin), { method: req.method, headers }, (response) => {
      res.writeHead(response.statusCode ?? 502, response.headers);
      response.on('error', (error) => res.destroy(error));
      response.pipe(res);
    });
    upstream.setTimeout(15_000, () => upstream.destroy(new Error('Local API request timed out.')));
    upstream.on('error', () => {
      if (res.destroyed) return;
      if (res.headersSent) return res.destroy();
      res.writeHead(502, { 'Content-Type': 'application/problem+json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({
        type: 'urn:dinaricchords:local-api-unavailable', title: 'The local .NET API is unavailable.', status: 502,
      }));
    });
    res.on('close', () => upstream.destroy());
    req.pipe(upstream);
  };
}

module.exports = { devApiProxy };
