// Local preview with compression. node serve.mjs [folder] [port]
import http from 'http'; import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, process.argv[2] || 'dist'), port = +process.argv[3] || 4517;
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html';
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end('Not found'); }
  const t = T[path.extname(f)] || 'application/octet-stream', h = { 'content-type': t, 'cache-control': /html/.test(t) ? 'no-cache' : 'public, max-age=3600' };
  let b = fs.readFileSync(f);
  if (/text/.test(t) && /gzip/.test(q.headers['accept-encoding'] || '')) { b = zlib.gzipSync(b); h['content-encoding'] = 'gzip'; }
  r.writeHead(200, h); r.end(b);
}).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port + ' -> ' + root));
