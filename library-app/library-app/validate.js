const STATUSES = ['to_read', 'reading', 'read'];

// Returns clean values, or throws a 400 error that lists every problem
function validate(data) {
  const errors = [];
  const text = (field, max) => {
    const value = typeof data?.[field] === 'string' ? data[field].trim() : '';
    if (!value || [...value].length > max || value.includes('\0')) {
      errors.push(`${field} must be 1 to ${max} characters of text`);
    }
    return value;
  };

  const title = text('title', 200);
  const author = text('author', 100);
  const year = data?.year ?? null;
  const maxYear = new Date().getFullYear() + 1;
  if (year !== null && !(Number.isInteger(year) && year >= 1 && year <= maxYear)) {
    errors.push(`year must be a whole number from 1 to ${maxYear}, or empty`);
  }
  const status = data?.status ?? 'to_read';
  if (!STATUSES.includes(status)) errors.push(`status must be one of: ${STATUSES.join(', ')}`);

  if (errors.length) throw Object.assign(new Error(errors.join('; ')), { status: 400 });
  return { title, author, year, status };
}

module.exports = validate;
