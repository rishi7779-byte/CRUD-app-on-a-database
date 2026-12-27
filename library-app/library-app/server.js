const http = require('node:http');
const fs = require('node:fs');
const nodePath = require('node:path');
const db = require('./db');
const validate = require('./validate');


function send(res, status, body, headers = {}) {
  if (body === undefined) {
    res.writeHead(status, headers);
    return res.end();
  }
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
}

const fail = (status, message) => Object.assign(new Error(message), { status });

async function readBook(req) {
  const type = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw fail(415, 'Content-Type must be application/json');

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 100_000) throw fail(413, 'Body too large');
    chunks.push(chunk);
  }

  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw fail(400, 'Invalid JSON');
  }

  return validate(data);
}

async function handle(req, res) {
  const path = req.url.split('?')[0];
  if (path === '/' && req.method === 'GET') {
    const page = fs.readFileSync(nodePath.join(__dirname, 'public', 'index.html'));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(page);
  }

  const match = path.match(/^\/books(?:\/(\d+))?\/?$/);
  if (!match) return send(res, 404, { error: 'Route not found' });

  // /books
  if (match[1] === undefined) {
    if (req.method === 'GET') return send(res, 200, db.list());
    if (req.method === 'POST') {
      const book = db.create(await readBook(req));
      return send(res, 201, book, { Location: `/books/${book.id}` });
    }
    return send(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, POST' });
  }

  // /books/:id
  if (!['GET', 'PUT', 'DELETE'].includes(req.method)) {
    return send(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, PUT, DELETE' });
  }
  const id = Number(match[1]);
  const missing = () => send(res, 404, { error: `Book ${id} not found` });
  const existing = db.get(id);
  if (!existing) return missing();

  if (req.method === 'GET') return send(res, 200, existing);
  if (req.method === 'DELETE') {
    db.remove(id);
    return send(res, 204);
  }
  const book = db.update(id, await readBook(req));
  return book ? send(res, 200, book) : missing();
}

const PORT = process.env.PORT || 3000;

const server = http
  .createServer((req, res) => {
    handle(req, res).catch((err) => {
      if (err.message.startsWith('UNIQUE constraint failed: books')) {
        return send(res, 409, { error: 'That book by that author is already saved' });
      }
      if (!err.status) console.error(err);
      send(res, err.status || 500, { error: err.status ? err.message : 'Internal server error' });
    });
  })
  .listen(PORT, () => console.log(`Listening on http://localhost:${server.address().port}`));
