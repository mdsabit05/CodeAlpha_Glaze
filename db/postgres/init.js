require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('./pool');
const seed = require('./seed');

(async () => {
  try {
    await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM products');
    if (rows[0].n === 0) {
      for (const p of seed) {
        await pool.query(
          `INSERT INTO products (name, description, price_cents, category, stock, shape, color, details)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, p);
      }
      console.log(`Seeded ${seed.length} products.`);
    } else {
      console.log('Products already present, skipping seed.');
    }
    console.log('Database ready.');
  } catch (err) {
    console.error('Database setup failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
