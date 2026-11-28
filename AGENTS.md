# ShopLedger

## Stack

- Node.js application using Express 4 and body-parser.
- Browser UI served from `public/`; plain HTML, CSS, and JavaScript.
- Local JSON persistence in `data/db.json` through `lib/store.js`.
- No database server or frontend build step is configured.

## Module map

- `server.js`: configures Express, serves the UI, mounts API routes, and serves printable invoices.
- `routes/`: `orders.js` handles orders; `products.js` handles catalog and coupons; `customers.js` handles customer accounts and settlements; `reports.js` handles dashboard, pricing preview, reconciliation, and export endpoints.
- `lib/`: `store.js` reads/writes JSON and audit entries; `orders.js` manages order records; `inventory.js` handles stock; `pricing.js`, `coupons.js`, and `tax.js` calculate order totals; `ledger.js` handles khata accounts and settlements; `invoice.js` renders invoices; `reports.js` builds dashboard and reconciliation data; `dates.js` provides date helpers.
- `config.js`: port, shop details, tax settings, inventory defaults, and coupons.
- `data/db.json`: current product, order, customer, settlement, and audit data.
- `public/`: browser interface (`index.html`, `css/style.css`, `js/app.js`).

## Commands

- `npm start` — runs `node server.js`.
- `node server.js` — starts the application directly.
- `npm test` — currently a placeholder that exits with an error because no test suite is configured.

## Change rules

- Write characterization tests before changing behaviour.
- Change only the module the ticket is about.
- Tests must never touch `data/db.json`.
- Add no dependencies.
