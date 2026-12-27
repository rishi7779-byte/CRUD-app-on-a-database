const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'library.db'));
db.exec('PRAGMA foreign_keys = ON');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

const SELECT = `SELECT b.id, b.title, a.name AS author, b.year, b.status
                FROM books b JOIN authors a ON a.id = b.author_id`;

const list = () => db.prepare(`${SELECT} ORDER BY b.id`).all();
const get = (id) => db.prepare(`${SELECT} WHERE b.id = ?`).get(id);

// All statements succeed together, or none do
function transaction(work) {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function authorId(name) {
  db.prepare('INSERT INTO authors (name) VALUES (?) ON CONFLICT (name) DO NOTHING').run(name);
  return db.prepare('SELECT id FROM authors WHERE name = ?').get(name).id;
}

const removeUnusedAuthors = () =>
  db.exec('DELETE FROM authors WHERE id NOT IN (SELECT author_id FROM books)');

const create = (b) => transaction(() => {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO books (title, author_id, year, status) VALUES (?, ?, ?, ?)')
    .run(b.title, authorId(b.author), b.year, b.status);
  return get(lastInsertRowid);
});

const update = (id, b) => transaction(() => {
  const { changes } = db
    .prepare('UPDATE books SET title = ?, author_id = ?, year = ?, status = ? WHERE id = ?')
    .run(b.title, authorId(b.author), b.year, b.status, id);
  removeUnusedAuthors();
  return changes ? get(id) : undefined;
});

const remove = (id) => transaction(() => {
  const { changes } = db.prepare('DELETE FROM books WHERE id = ?').run(id);
  removeUnusedAuthors();
  return changes > 0;
});

module.exports = { list, get, create, update, remove };
