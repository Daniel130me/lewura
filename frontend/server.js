// Lewura web tier — zero-dependency static server + API proxy.
//
// The site itself is a single-page client (public/index.html + adapter.js)
// that is built verbatim from the design prototype. This server:
//   1. serves the static site on :3000 (the workspace preview port)
//   2. transparently proxies /api/* to the Express backend on :4000
// Hash routing keeps every page on "/", so no SPA fallback is needed.
'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, 'public');
const API_ORIGIN = process.env.API_ORIGIN || 'http://127.0.0.1:4000';
const API_URL = new URL(API_ORIGIN);
const API_TRANSPORT = API_URL.protocol === 'https:' ? https : http;
if (!['http:', 'https:'].includes(API_URL.protocol)) throw new Error('API_ORIGIN must use http or https');
const PORT = Number(process.env.PORT || 3000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // API proxy — stream both ways, preserve headers/status.
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    const proxied = API_TRANSPORT.request(
      new URL(req.url, API_URL),
      { method: req.method, headers: { ...req.headers, host: API_URL.host } },
      (up) => {
        res.writeHead(up.statusCode || 502, up.headers);
        up.pipe(res);
      },
    );
    proxied.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(502, { 'content-type': 'application/json' });
      }
      res.end(JSON.stringify({ error: 'API_UNAVAILABLE', message: 'Backend is not reachable' }));
    });
    req.pipe(proxied);
    return;
  }

  // Static files.
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/' || pathname === '/payment-return') pathname = '/index.html';
  const file = path.normalize(path.join(ROOT, pathname));
  if (!file.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(file, (err, body) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store', // design iteration happens fast; never cache
    });
    res.end(body);
  });
});

server.listen(PORT, () => {
  console.log(`lewura site listening on http://localhost:${PORT} (API → ${API_URL.origin})`);
});
