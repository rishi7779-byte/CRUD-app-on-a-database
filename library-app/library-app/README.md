# Library

A web page, a JSON API and a SQLite database. Needs Node 22.13 or newer, with nothing to install.

    node server.js     # open http://localhost:3000
    node --test        # runs test.js on a temporary database

Node may print a warning that SQLite is experimental.

## Files

- `public/index.html`: the page, which reads and writes only through the API
- `server.js`: routes and status codes
- `validate.js`: input checks
- `db.js`: all the SQL
- `schema.sql`: the tables

The data is saved in `library.db`, so it survives a restart. Delete that file to start over.

## Schema

    authors(id, name UNIQUE)
    books(id, title, author_id -> authors.id, year, status, created_at)
    UNIQUE (title, author_id)

## API

| Method | Route      | Success | Errors                  |
|--------|------------|---------|-------------------------|
| GET    | /books     | 200     |                         |
| GET    | /books/:id | 200     | 404                     |
| POST   | /books     | 201     | 400, 409, 413, 415      |
| PUT    | /books/:id | 200     | 400, 404, 409, 413, 415 |
| DELETE | /books/:id | 204     | 404                     |

Body: `{"title":"Emma","author":"Jane Austen","year":1815,"status":"read"}`.
`year` is optional. `status` is `to_read` (default), `reading` or `read`.

## Decisions

- **SQLite:** a real database in one file, with no database server to set up.
- **Separate authors table:** each author is stored once, and is removed with their last book.
- **Checks in two places:** `validate.js` gives readable errors; the database constraints are a backstop.
- **Parameterised queries:** user input is never pasted into SQL.
- **PUT replaces the book:** leaving out `year` or `status` resets it.
- **Duplicates:** the same title and author returns 409. Title matching is case-sensitive; author matching ignores case for English letters.
