// Local preview restricted to the static website at its Pages path.
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = await realpath(fileURLToPath(new URL('../site/', import.meta.url)));
const prefix = '/Quadrotor-Motion-Planning/';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
};

export function preview(port = 4173) {
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://127.0.0.1').pathname;
      if (path === '/' || path === prefix.slice(0, -1)) {
        res.writeHead(302, { Location: prefix });
        res.end();
        return;
      }
      if (!path.startsWith(prefix)) throw Error();
      const relative = path.slice(prefix.length) || 'index.html';
      if (!/^[a-zA-Z0-9_.\/-]+$/.test(relative)) throw Error();
      const file = await realpath(resolve(folder, relative));
      if (!file.startsWith(folder + sep) || !types[extname(file)]) throw Error();
      const data = await readFile(file);
      res.writeHead(200, {
        'Content-Type': types[extname(file)],
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
  return new Promise((ok, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () =>
      ok({ server, url: 'http://127.0.0.1:' + server.address().port + prefix }),
    );
  });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await preview(Number(process.env.PORT || 4173));
  console.log('Local ' + url);
}
