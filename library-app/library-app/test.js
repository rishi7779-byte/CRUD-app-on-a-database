const { test } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'library-'));

function start() {
  const child = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    env: { ...process.env, PORT: '0', DB_FILE: path.join(dir, 'test.db') }
  });
  return new Promise((resolve, reject) => {
    child.on('exit', (code) => reject(new Error(`server exited: ${code}`)));
    child.stdout.on('data', (d) => {
      const url = String(d).match(/http:\/\/localhost:\d+/);
      if (url) resolve({ url: url[0], child });
    });
  });
}

const stop = ({ child }) => new Promise((done) => { child.once('exit', done); child.kill(); });
const json = (method, body) => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
});

test('validation, CRUD and persistence', { timeout: 15000 }, async (t) => {
  let app = await start();
  t.after(() => { app.child.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
  const call = (p, options) => fetch(app.url + p, options);
  const book = { title: 'Emma', author: 'Jane Austen', year: 1815 };

  assert.equal((await call('/books', json('POST', book))).status, 201);
  assert.equal((await call('/books', json('POST', book))).status, 409);
  assert.equal((await call('/books', json('POST', { ...book, year: 'soon' }))).status, 400);
  assert.equal((await call('/books', json('POST', { ...book, status: 'lost' }))).status, 400);
  assert.equal((await call('/books', json('POST', { title: ' ', author: 'x' }))).status, 400);
  assert.equal((await call('/books/1', json('PUT', { ...book, status: 'read' }))).status, 200);
  assert.equal((await call('/books/99', json('PUT', book))).status, 404);

  await stop(app);
  app = await start();

  const saved = await (await call('/books/1')).json();
  assert.deepEqual(saved, { id: 1, ...book, status: 'read' });
  assert.equal((await call('/books/1', { method: 'DELETE' })).status, 204);
  assert.equal((await call('/books/1')).status, 404);
  assert.equal((await call('/')).status, 200);
});
