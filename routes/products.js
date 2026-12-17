const router = require('express').Router();
const db = require('../db');

const shape = (p) => ({ ...p, details: JSON.parse(p.details) });

router.get('/', (req, res) => {
  const params = [];
  const where = [];
  if (req.query.category) { params.push(String(req.query.category)); where.push('category = ?'); }
  if (req.query.q) { const q = `%${req.query.q}%`; params.push(q, q); where.push('(name LIKE ? OR description LIKE ?)'); }
  const sql = `SELECT * FROM products ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id`;
  res.json(db.prepare(sql).all(...params).map(shape));
});

router.get('/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const p = Number.isInteger(id) && db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!p) return res.status(404).json({ error: 'Product not found.' });
  res.json(shape(p));
});

module.exports = router;
