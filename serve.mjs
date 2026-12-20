import { createServer, request } from 'node:http';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const html = readFileSync(new URL('./dist/index.html', import.meta.url)),
  gzip = gzipSync(html);
const { PORT = '4100', HOST = '127.0.0.1', SYNC_HOST = '127.0.0.1', SYNC_PORT = '8787' } = process.env;
function forward(req) {
  return request({
    host: SYNC_HOST,
    port: SYNC_PORT,
    path: req.url,
    headers: req.headers,
    method: req.method,
  });
}
const server = createServer((req, res) => {
  if (
    (['/rooms', '/views', '/versions'].includes(req.url) && req.method === 'POST') ||
    (req.url === '/health' && req.method === 'GET')
  ) {
    const upstream = forward(req);
    upstream.on('response', (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    upstream.on('error', () => res.writeHead(503).end());
    req.pipe(upstream);
    return;
  }
  if (req.method !== 'GET' || req.url.split('?')[0] !== '/') return res.writeHead(404).end();
  const compressed = req.headers['accept-encoding']?.includes('gzip');
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Accept-Encoding',
    ...(compressed ? { 'Content-Encoding': 'gzip' } : {}),
  });
  res.end(compressed ? gzip : html);
});
server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/sync' || req.headers.upgrade?.toLowerCase() !== 'websocket') return socket.destroy();
  const upstream = forward(req);
  upstream.on('upgrade', (response, peer, first) => {
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        Object.entries(response.headers)
          .map(([k, v]) => k + ': ' + v + '\r\n')
          .join('') +
        '\r\n',
    );
    if (first.length) socket.write(first);
    if (head.length) peer.write(head);
    socket.on('error', () => peer.destroy());
    peer.on('error', () => socket.destroy());
    socket.on('close', () => peer.destroy());
    peer.on('close', () => socket.destroy());
    socket.pipe(peer).pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  upstream.on('response', () => socket.destroy());
  upstream.end();
});
server.listen(Number(PORT), HOST, () => console.log('Pinraft listening at http://' + HOST + ':' + PORT));
