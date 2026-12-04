/* Local Flutterwave stand-in for e2e testing.
 *
 * Flutterwave's API is unreachable from this sandbox (Cloudflare 403
 * challenge on the datacenter IP), so the e2e suite runs the backend with
 * FLW_BASE_URL pointed at this mock. It implements exactly the three calls
 * the backend makes:
 *   POST /v3/payments                    -> hosted checkout link
 *   GET  /checkout?tx_ref=…              -> fake hosted page, auto-completes
 *                                           and redirects to the return URL
 *   GET  /v3/transactions/:id/verify     -> authoritative verification
 *
 * Usage: node /home/z/my-project/scripts/flw-mock.js  (port 4102)
 */
const http = require('node:http');

const PORT = 4102;
const charges = new Map(); // tx_ref -> { amount, redirect, txId }
let seq = 41000;

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1:' + PORT);
  const send = (code, obj) => {
    res.writeHead(code, { 'content-type': 'application/json' });
    res.end(JSON.stringify(obj));
  };

  if (req.method === 'POST' && u.pathname === '/v3/payments') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        const b = JSON.parse(body || '{}');
        const txRef = String(b.tx_ref || '');
        const txId = 'MOCKTX-' + ++seq;
        charges.set(txRef, { amount: Number(b.amount || 0), redirect: String(b.redirect_url || ''), txId, currency: String(b.currency || 'NGN') });
        const link = `http://127.0.0.1:${PORT}/checkout?tx_ref=${encodeURIComponent(txRef)}`;
        console.log('[flw-mock] payment link issued', txRef, b.amount);
        send(200, { status: 'success', message: 'Hosted Link', data: { link } });
      } catch (e) {
        send(400, { status: 'error', message: 'bad request' });
      }
    });
    return;
  }

  if (u.pathname === '/checkout') {
    const txRef = u.searchParams.get('tx_ref') || '';
    const ch = charges.get(txRef);
    const back = ch ? ch.redirect : '/';
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(`<!doctype html><html><body style="font-family:sans-serif;background:#f5f5f7;text-align:center;padding-top:80px">
<h1>Flutterwave (mock checkout)</h1><p>Simulating a successful card payment for <b>${txRef}</b>…</p>
<script>setTimeout(function(){location.replace('${back}?status=successful&tx_ref=${encodeURIComponent(txRef)}&transaction_id=${ch ? ch.txId : ''}')},1200)</script>
</body></html>`);
    return;
  }

  if (u.pathname === '/v3/banks') {
    return send(200, { status: 'success', data: [
      { name: 'GTBank', code: '058' }, { name: 'Zenith Bank', code: '057' },
      { name: 'Access Bank', code: '044' }, { name: 'First Bank of Nigeria', code: '011' },
      { name: 'United Bank for Africa', code: '033' }, { name: 'Kuda Microfinance Bank', code: '50211' },
    ] });
  }

  if (req.method === 'POST' && u.pathname === '/v3/transfers') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      let amount = 0;
      try { amount = Number(JSON.parse(body || '{}').amount || 0); } catch (e) {}
      console.log('[flw-mock] transfer', amount);
      send(200, { status: 'success', message: 'Transfer queued', data: { id: 'TF-' + ++seq, status: 'SUCCESSFUL', amount, currency: 'NGN' } });
    });
    return;
  }

  const m = u.pathname.match(/^\/v3\/transactions\/([^/]+)\/verify$/);
  if (m) {
    const txId = decodeURIComponent(m[1]);
    const ch = [...charges.values()].find((c) => c.txId === txId);
    if (!ch) return send(404, { status: 'error', message: 'transaction not found' });
    console.log('[flw-mock] verify', txRef(ch));
    return send(200, {
      status: 'success',
      data: { status: 'successful', amount: ch.amount, currency: ch.currency, tx_ref: txRef(ch), meta: null },
    });
  }

  send(404, { status: 'error', message: 'not found' });

  function txRef(c) {
    return [...charges.entries()].find(([, v]) => v === c)[0];
  }
});

server.listen(PORT, '127.0.0.1', () => console.log('flw-mock listening on 127.0.0.1:' + PORT));
