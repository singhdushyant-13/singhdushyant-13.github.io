// A small local server for the tests. Usage: node tests/serve.mjs [folder] [port]
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { createGzip } from 'node:zlib';

const [folder = 'dist', port = '4330'] = process.argv.slice(2);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.woff': 'font/woff', '.xml': 'application/xml', '.txt': 'text/plain' };

createServer((request, response) => {
  let file = join(folder, normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  const found = existsSync(file);
  if (!found) file = join(folder, '404.html');
  // GitHub Pages compresses text, so do the same here to keep speed checks realistic.
  const zip = /\.(html|css|js|svg|xml|txt)$/.test(file) && /gzip/.test(request.headers['accept-encoding'] ?? '');
  response.writeHead(found ? 200 : 404, { 'content-type': types[extname(file)] ?? 'application/octet-stream', ...(zip ? { 'content-encoding': 'gzip' } : {}) });
  const body = createReadStream(file);
  (zip ? body.pipe(createGzip()) : body).pipe(response);
}).listen(Number(port), '127.0.0.1');
