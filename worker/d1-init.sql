CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  description TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  category    TEXT NOT NULL,
  stock       INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  shape       TEXT NOT NULL,
  color       TEXT NOT NULL,
  details     TEXT NOT NULL DEFAULT '[]',  -- JSON array of strings
  image       TEXT                         -- photo path, or NULL to draw an illustration
);

CREATE TABLE IF NOT EXISTS orders (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL REFERENCES users(id),
  total_cents      INTEGER NOT NULL,
  status           TEXT NOT NULL DEFAULT 'processing',
  shipping_name    TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id         INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id       INTEGER NOT NULL REFERENCES products(id),
  name             TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL,
  quantity         INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);

INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Ember Mug', 'Hand-thrown stoneware mug with a wide thumb rest. Holds 350 ml and keeps coffee warm longer than thin porcelain.', 79900, 'Mugs', 24, 'mug', '#c2452d', '["Stoneware, 350 ml","Dishwasher safe","Food-safe glaze"]', '/images/ember-mug.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Tidewater Mug', 'A tall, narrow mug in a sea-green glaze that pools darker near the base. Each one breaks differently in the kiln.', 84900, 'Mugs', 18, 'mug', '#2f7f7a', '["Stoneware, 300 ml","Dishwasher safe","Glaze varies per piece"]', '/images/tidewater-mug.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Cobalt Espresso Cup', 'Small, heavy-walled cup that preheats quickly. Pairs with the Cobalt saucer plate.', 59900, 'Mugs', 30, 'mug', '#2b4cd6', '["Stoneware, 90 ml","Dishwasher safe"]', '/images/cobalt-espresso-cup.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Field Bowl', 'Wide, shallow bowl for noodles, salads and cereal. Stacks flat with others in the set.', 99900, 'Bowls', 20, 'bowl', '#e0b13c', '["Stoneware, 650 ml","Microwave and dishwasher safe"]', '/images/field-bowl.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Ash Serving Bowl', 'Large serving bowl in a matte ash-grey glaze with a raw clay foot ring.', 179900, 'Bowls', 8, 'bowl', '#7d838c', '["Stoneware, 2 L","Dishwasher safe","Raw foot ring"]', '/images/ash-serving-bowl.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Moss Soup Bowl', 'Deep bowl with a gentle curve so the spoon always reaches the bottom.', 94900, 'Bowls', 0, 'bowl', '#5d7a3a', '["Stoneware, 500 ml","Dishwasher safe"]', NULL);
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Column Vase', 'Tall slim vase sized for a few long stems. Glazed inside, so it holds water.', 159900, 'Vases', 12, 'vase', '#1f2a44', '["Stoneware, 28 cm tall","Watertight","Hand wipe recommended"]', '/images/column-vase.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Pebble Vase', 'Round and low, for short flowers and dried grasses. Speckled white glaze.', 139900, 'Vases', 15, 'vase', '#d9d6cc', '["Stoneware, 16 cm tall","Watertight"]', '/images/pebble-vase.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Rust Bud Vase', 'A single-stem vase with a pinched neck in a deep rust glaze.', 89900, 'Vases', 22, 'vase', '#a4491f', '["Stoneware, 14 cm tall","Watertight"]', '/images/rust-bud-vase.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Cobalt Dinner Plate', 'The plate the rest of the range was designed around. Rim catches the glaze in a darker band.', 109900, 'Plates', 26, 'plate', '#2b4cd6', '["Stoneware, 27 cm","Dishwasher safe","Oven safe to 220 C"]', '/images/cobalt-dinner-plate.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Salt Side Plate', 'Everyday side plate in a soft white glaze. Sets of four ship in a single box.', 69900, 'Plates', 40, 'plate', '#e6e4dd', '["Stoneware, 20 cm","Dishwasher safe"]', '/images/salt-side-plate.jpg');
INSERT INTO products (name, description, price_cents, category, stock, shape, color, details, image) VALUES ('Clay Planter', 'Unglazed outside, sealed inside, with a drainage hole and matching saucer.', 119900, 'Planters', 14, 'planter', '#b8744b', '["Terracotta stoneware, 15 cm","Drainage hole and saucer"]', '/images/clay-planter.jpg');
