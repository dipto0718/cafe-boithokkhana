// Cafe Boithok-Khana — tiny zero-dependency server.
// Serves the static app and keeps one shared state so phones, the waiter
// tablet and the kitchen screen on the same Wi-Fi stay in sync live (SSE).
import http from 'node:http';
import { readFile, writeFile, mkdir, stat, unlink } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY = 5 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

let state = null;
try {
  state = JSON.parse(readFileSync(DB_FILE, 'utf8'));
} catch {
  state = null; // first run — the first browser seeds the demo data
}

// Guest selfies for the "Upcoming Stars" gallery. Every photo starts as
// "pending" and only appears publicly once the manager approves it.
const SELFIE_DIR = path.join(DATA_DIR, 'selfies');
const SELFIE_DB = path.join(DATA_DIR, 'selfies.json');
const SELFIE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
let selfies = [];
try {
  selfies = JSON.parse(readFileSync(SELFIE_DB, 'utf8'));
} catch {
  selfies = [];
}
async function saveSelfies() {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(SELFIE_DB, JSON.stringify(selfies));
}
const selfieView = ({ id, name, caption, at, status }) => ({ id, name, caption, at, status });

const clients = new Set();
let saveTimer = null;

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await mkdir(DATA_DIR, { recursive: true });
      await writeFile(DB_FILE, JSON.stringify(state));
    } catch (err) {
      console.error('Could not save data/db.json:', err.message);
    }
  }, 250);
}

function broadcast() {
  const msg = `event: state\ndata: ${JSON.stringify(state)}\n\n`;
  for (const client of clients) client.write(msg);
}

// Tell every open screen the gallery changed (they re-fetch the list).
function announceSelfies() {
  for (const client of clients) client.write('event: selfies\ndata: {}\n\n');
}

// Real Wi-Fi / Ethernet first, virtual adapters (VirtualBox, WSL, Docker…) last.
function lanUrls() {
  const virtual = /virtual|vbox|vmware|hyper-v|vethernet|wsl|docker|loopback|tailscale|zerotier/i;
  const preferred = /wi-?fi|wlan|wireless|^en\d|^eth|ethernet/i;
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const addr of list || []) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      const rank = virtual.test(name) ? 2 : preferred.test(name) ? 0 : 1;
      found.push({ rank, url: `http://${addr.address}:${PORT}/` });
    }
  }
  return found.sort((a, b) => a.rank - b.rank).map((x) => x.url);
}

// Compress text responses — keeps the app fast over slow links and tunnels.
const wantsGzip = (req) => /\bgzip\b/.test(req.headers['accept-encoding'] || '');

function sendRaw(req, res, status, headers, buf) {
  if (buf.length > 1024 && wantsGzip(req) && /text|javascript|json|svg/.test(headers['Content-Type'] || '')) {
    buf = zlib.gzipSync(buf, { level: 6 });
    headers = { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' };
  }
  res.writeHead(status, { ...headers, 'Content-Length': buf.length });
  res.end(buf);
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  const buf = Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  sendRaw(res.req, res, status, { 'Content-Type': type, 'Cache-Control': 'no-store' }, buf);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('Body too large'));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleApi(req, res, pathname, searchParams) {
  if (pathname === '/api/state' && req.method === 'GET') {
    return send(res, 200, JSON.stringify(state));
  }

  if (pathname === '/api/state' && req.method === 'PUT') {
    let payload;
    try {
      payload = JSON.parse(await readBody(req));
    } catch {
      return send(res, 400, { error: 'Invalid JSON' });
    }
    if (!payload || typeof payload.state !== 'object' || payload.state === null) {
      return send(res, 400, { error: 'Missing state' });
    }
    const currentRev = state?.rev ?? 0;
    // Optimistic concurrency: a client must build on the latest revision.
    if (payload.baseRev !== currentRev) return send(res, 409, JSON.stringify(state));
    state = { ...payload.state, rev: currentRev + 1 };
    persist();
    broadcast();
    return send(res, 200, { rev: state.rev });
  }

  if (pathname === '/api/events' && req.method === 'GET') {
    const gzip = wantsGzip(req);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      ...(gzip ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
    });
    let out = res;
    if (gzip) {
      out = zlib.createGzip({ level: 6 });
      out.pipe(res);
    }
    const client = {
      write(msg) {
        out.write(msg);
        if (gzip) out.flush(zlib.constants.Z_SYNC_FLUSH);
      },
    };
    client.write(`event: state\ndata: ${JSON.stringify(state)}\n\n`);
    clients.add(client);
    const ping = setInterval(() => client.write(': ping\n\n'), 25000);
    req.on('close', () => {
      clearInterval(ping);
      clients.delete(client);
      if (gzip) out.end();
    });
    return;
  }

  if (pathname === '/api/info' && req.method === 'GET') {
    return send(res, 200, { mode: 'server', port: PORT, lanUrls: lanUrls() });
  }

  if (pathname.startsWith('/api/selfies')) return handleSelfies(req, res, pathname, searchParams);

  return send(res, 404, { error: 'Not found' });
}

async function handleSelfies(req, res, pathname, searchParams) {
  // GET /api/selfies — approved photos (add ?all=1 for the manager's review list)
  if (pathname === '/api/selfies' && req.method === 'GET') {
    const all = searchParams.get('all') === '1';
    const list = selfies.filter((x) => all || x.status === 'approved').sort((a, b) => b.at - a.at);
    return send(res, 200, list.map(selfieView));
  }

  // POST /api/selfies — a guest sends a selfie (starts as pending)
  if (pathname === '/api/selfies' && req.method === 'POST') {
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      return send(res, 400, { error: 'Invalid request' });
    }
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body?.image || ''));
    if (!m) return send(res, 400, { error: 'Please send a JPEG, PNG or WebP photo' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length < 1000 || buf.length > 3 * 1024 * 1024) return send(res, 400, { error: 'Photo is too small or too large' });
    const id = randomUUID().replace(/-/g, '').slice(0, 16);
    const ext = SELFIE_TYPES[m[1]];
    await mkdir(SELFIE_DIR, { recursive: true });
    await writeFile(path.join(SELFIE_DIR, `${id}.${ext}`), buf);
    selfies.push({
      id, ext, status: 'pending', at: Date.now(),
      name: String(body.name || 'Guest').trim().slice(0, 40) || 'Guest',
      caption: String(body.caption || '').trim().slice(0, 120),
    });
    // keep the newest 300
    if (selfies.length > 300) {
      for (const old of selfies.splice(0, selfies.length - 300)) unlink(path.join(SELFIE_DIR, `${old.id}.${old.ext}`)).catch(() => {});
    }
    await saveSelfies();
    announceSelfies();
    return send(res, 200, { ok: true, id, status: 'pending' });
  }

  const match = /^\/api\/selfies\/([a-f0-9]{16})(?:\/(image|approve|hide))?$/.exec(pathname);
  if (!match) return send(res, 404, { error: 'Not found' });
  const [, id, action] = match;
  const item = selfies.find((x) => x.id === id);
  if (!item) return send(res, 404, { error: 'Not found' });

  // GET /api/selfies/:id/image — public once approved; pending only for review
  if (action === 'image' && req.method === 'GET') {
    if (item.status !== 'approved' && searchParams.get('review') !== '1') return send(res, 404, { error: 'Not found' });
    try {
      const data = await readFile(path.join(SELFIE_DIR, `${item.id}.${item.ext}`));
      res.writeHead(200, { 'Content-Type': MIME['.' + item.ext] || 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'Content-Length': data.length });
      return res.end(data);
    } catch {
      return send(res, 404, { error: 'Not found' });
    }
  }

  // POST /api/selfies/:id/approve · /hide — manager review
  if ((action === 'approve' || action === 'hide') && req.method === 'POST') {
    item.status = action === 'approve' ? 'approved' : 'pending';
    await saveSelfies();
    announceSelfies();
    return send(res, 200, selfieView(item));
  }

  // DELETE /api/selfies/:id — manager removes a photo for good
  if (!action && req.method === 'DELETE') {
    selfies = selfies.filter((x) => x.id !== id);
    await unlink(path.join(SELFIE_DIR, `${item.id}.${item.ext}`)).catch(() => {});
    await saveSelfies();
    announceSelfies();
    return send(res, 200, { ok: true });
  }

  return send(res, 405, { error: 'Method not allowed' });
}

async function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const filePath = path.normalize(path.join(ROOT, rel));
  if (!filePath.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');

  const parts = path.relative(ROOT, filePath).split(path.sep);
  const hidden = parts.some((p) => p.startsWith('.')) || ['data', 'node_modules'].includes(parts[0]);
  if (hidden) return send(res, 404, 'Not found', 'text/plain');

  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error('not a file');
    // Unchanged since the browser's copy? Answer 304 so repeat visits are instant.
    const since = Date.parse(req.headers['if-modified-since'] || '');
    if (since && Math.floor(info.mtimeMs / 1000) * 1000 <= since) {
      res.writeHead(304, { 'Cache-Control': 'no-cache', 'Last-Modified': info.mtime.toUTCString() });
      return res.end();
    }
    const data = await readFile(filePath);
    sendRaw(req, res, 200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'Last-Modified': info.mtime.toUTCString(),
    }, data);
  } catch {
    send(res, 404, 'Not found', 'text/plain');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname, searchParams);
    await serveStatic(req, res, pathname);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, { error: 'Server error' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const line = '─'.repeat(52);
  console.log(`\n  ☕  Cafe Boithok-Khana is open\n  ${line}`);
  console.log(`  This computer : http://localhost:${PORT}/`);
  for (const url of lanUrls()) console.log(`  Phones (Wi-Fi): ${url}`);
  console.log(`  ${line}\n  Scan a table QR from the home page with your phone.\n`);
});
