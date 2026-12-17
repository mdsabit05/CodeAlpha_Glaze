# Glaze

A small e-commerce site for handmade ceramics, built for the CodeAlpha internship.

**Live demo:** https://glaze-store.mdsabit.workers.dev

## Features

- Product listings with category filters and search
- Product details page with quantity picker and stock status
- Shopping cart (kept in the browser, survives login)
- Wishlist (heart on every product, kept in the browser)
- User registration and login (password hashing, cookie sessions)
- Order processing: stock check, price taken from the database, stock reduced in one transaction
- Order history with a progress tracker
- Prices in rupees (stored as paise)

## Tech stack

| Layer | Local | Deployed |
| --- | --- | --- |
| Frontend | HTML, CSS, JavaScript (no framework) | same, served by Cloudflare Workers Assets |
| Backend | Node.js + Express | Cloudflare Worker |
| Database | SQLite file (`node:sqlite`) | Cloudflare D1 (SQLite) |

The original plan used PostgreSQL. Those files are kept in `db/postgres/` but the routes now use SQLite.

## Run locally

Requires Node.js 22.5 or newer.

```bash
npm install
cp .env.example .env     # then set JWT_SECRET to a long random string
npm start
```

Open http://localhost:5174. The database file `data/store.db` is created and seeded with 12 products on first start. Delete the `data/` folder to reset it.

## Deploy to Cloudflare

```bash
npx wrangler login
npx wrangler d1 create glaze-db                      # copy database_id into wrangler.toml
node tools/make-d1-sql.js                            # builds worker/d1-init.sql
npx wrangler d1 execute glaze-db --remote --file=worker/d1-init.sql
npx wrangler deploy
npx wrangler secret put JWT_SECRET                   # paste a long random string
```

Redeploy after any change with `npx wrangler deploy`.

## Project structure

```
public/            Frontend pages, CSS, JS and product photos
  index.html         Home and product listing
  product.html       Product details
  cart.html          Cart and checkout
  wishlist.html      Saved products
  orders.html        Order history
  login.html         Log in and register
server.js          Express app (local)
routes/            Express API routes: auth, products, orders
db/                SQLite setup, schema and seed data (db/postgres/ is parked)
worker/index.js    Cloudflare Worker version of the same API
wrangler.toml      Cloudflare config
tools/             Script that builds the D1 seed SQL
```

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/products` | List products (`?category=` and `?q=` filters) |
| GET | `/api/products/:id` | One product |
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| POST | `/api/orders` | Place an order (login required) |
| GET | `/api/orders` | Your orders (login required) |

## Notes

- There is no payment step. Orders are placed without charging anyone.
- Orders always start as "Processing". Nothing yet moves them to Shipped or Delivered.
- The local and deployed versions have separate databases and password hashes, so accounts and orders are not shared between them.
- Product photos are from [Unsplash](https://unsplash.com). The Moss Soup Bowl has no photo and shows a drawn illustration.
