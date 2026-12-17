// Local database: SQLite file at data/store.db (Node's built-in node:sqlite).
// Seeds itself on first run. The PostgreSQL version is parked in db/postgres/.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const seed = require('./seed');

const dir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(process.env.DB_FILE || path.join(dir, 'store.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

if (db.prepare('SELECT COUNT(*) AS n FROM products').get().n === 0) {
  const ins = db.prepare(`INSERT INTO products (name, description, price_cents, category, stock, shape, color, details)
                          VALUES (?,?,?,?,?,?,?,?)`);
  for (const p of seed) ins.run(...p.slice(0, 7), JSON.stringify(p[7]));
  console.log(`Seeded ${seed.length} products.`);
}

// Older databases: add the image column.
if (!db.prepare('PRAGMA table_info(products)').all().some((c) => c.name === 'image')) {
  db.exec('ALTER TABLE products ADD COLUMN image TEXT');
}
const setImage = db.prepare('UPDATE products SET image = ? WHERE name = ?');
for (const [name, file] of Object.entries(seed.images)) setImage.run('/images/' + file + '.jpg', name);

// Keep prices in step with the seed list (prices are in paise; 100 paise = Rs 1).
const setPrice = db.prepare('UPDATE products SET price_cents = ? WHERE name = ?');
for (const p of seed) setPrice.run(p[2], p[0]);

// Run fn inside a transaction; roll back if it throws.
db.transaction = (fn) => {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
};

module.exports = db;
