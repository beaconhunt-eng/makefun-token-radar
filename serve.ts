// A tiny static file server for looking at this entry locally.
// Serves the built output in out/ (run main.ts first), with the content types a plain
// dashboard page needs. Development convenience only — not a public server.
//
//   node serve.ts              -> http://localhost:8080/dashboard/index.html
//   node serve.ts --port 8090
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(join(dirname(fileURLToPath(import.meta.url)), 'out'));

function dirname(path) {
  return path.slice(0, path.lastIndexOf(sep));
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.md': 'text/markdown; charset=utf-8',
};

const port = Number(process.argv.find((a) => a.startsWith('--port='))?.slice(7) ?? 8080);

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  const target = resolve(join(root, path === '/' ? 'dashboard/index.html' : `.${path}`));
  if (!target.startsWith(root + sep) && target !== root) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  try {
    const body = await readFile(target);
    res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found — run main.ts first so out/ exists');
  }
}).listen(port, () => console.log(`serving ${root} on http://localhost:${port}`));
