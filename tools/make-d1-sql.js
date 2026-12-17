// Builds worker/d1-init.sql (schema + seed) for `wrangler d1 execute`.
const fs = require('fs');
const path = require('path');
const seed = require('../db/seed');
const q = (v) => (typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
let sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8') + '\n';
for (const p of seed) {
  const img = seed.images[p[0]] ? `/images/${seed.images[p[0]]}.jpg` : null;
  sql += `INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES (${[p[0], p[1], p[2], p[3], p[4], p[5], p[6], JSON.stringify(p[7])].map(q).join(', ')}, ${img ? q(img) : 'NULL'});\n`;
}
fs.writeFileSync(path.join(__dirname, '..', 'worker', 'd1-init.sql'), sql);
console.log('wrote worker/d1-init.sql');
