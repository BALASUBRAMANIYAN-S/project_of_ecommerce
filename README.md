# ShopNest – E-Commerce Store

A full online store: customers browse products, add them to a cart, check out with **Cash on Delivery** or **online payment (Razorpay)**, and track their orders. Store owners manage products, orders and customers from an **admin dashboard**.

## Features

**Customers**
- Home page with offer banners, categories, featured products and new arrivals
- Product search, category and price filters, sorting and pagination (all kept in the URL, so links can be shared)
- Product page with price, MRP and discount, live stock, quantity picker, related products
- Sizes and colours: customers pick an option, each with its own stock and (optionally) its own price
- Wishlist: a heart on every product saves it for later; works without signing in and moves into the account on sign-in
- Cart that works without signing in; it moves into the account on sign-in
- Checkout with saved addresses, address validation (mobile number, PIN code, state), Cash on Delivery or Razorpay (UPI, cards, netbanking, wallets)
- Free delivery above an amount the admin sets, delivery fee below it
- Order history, order tracker (Placed → Confirmed → Shipped → Delivered), cancel before shipping
- Account page: profile, up to 5 saved addresses, change password

**Admin** (`/admin`)
- Dashboard: revenue, orders to ship, 7-day sales chart, orders by status, recent orders, low-stock alerts
- Products: add, edit, hide or delete, with price, MRP, stock, images, featured flag
- Sizes and colours per product: type the sizes and colours once to create every combination, then set stock and price for each
- Orders: filter, search, confirm → ship → deliver, cancel (stock is returned), mark refunds done
- Customers: list with order count and total spent
- Categories: add, rename, reorder, hide or delete, each with its own picture (renaming moves its products along)
- Home banners: the offer slides on the home page, with title, text, button, link, picture and colour, live preview, reorder, show or hide
- Store settings: store name, tagline, announcement bar, delivery fee, free-delivery amount, Cash on Delivery on/off, contact phone, email and address
- Picture upload from the computer for products, categories and banners (large photos are resized in the browser; pictures are stored in MongoDB, so they survive redeploys)

**Built for production**
- Passwords hashed with bcrypt; sessions in an **httpOnly cookie** (JWT), never readable by scripts
- Every request body is validated on the server; prices and totals are always calculated on the server
- Stock is reserved safely when an order is placed, so two buyers can never get the last item
- Online payments are confirmed by checking Razorpay's signature; unpaid online orders release their stock after 30 minutes
- Security headers (Helmet + Content Security Policy), rate limiting on login and the whole API, gzip compression
- One web service in production: Express serves the API and the built React app

## Tech stack

| Part | Technology |
|------|------------|
| Frontend | React 19, React Router 7, Tailwind CSS 3, Axios, Vite |
| Backend | Node.js, Express 5, Mongoose (MongoDB), Zod validation |
| Auth & security | JWT in httpOnly cookies, bcrypt, Helmet, express-rate-limit |
| Payments | Razorpay Checkout + Cash on Delivery |
| Database | MongoDB (local or MongoDB Atlas) |

## Project structure

```
E-Commerce Site/
├── package.json        build / start scripts for deployment
├── render.yaml         one-click Render deployment
├── BE/                 API (Express + MongoDB)
│   ├── index.js        starts the server
│   ├── .env.example    all settings, copy to .env
│   └── src/
│       ├── app.js      middleware, routes, serves FE/dist in production
│       ├── seed.js     creates the admin account and store settings
│       ├── models/     User, Product, Cart, Order, Category, Banner, Setting, Image
│       ├── routes/     auth, products, cart, orders, admin, adminContent
│       ├── middleware/ auth, validation, errors
│       └── utils/      pricing, stock, Razorpay
└── FE/                 React app
    └── src/
        ├── pages/      store pages and admin/ pages
        ├── components/ layout, product card, address form, UI pieces
        ├── context/    auth, cart, store settings, toasts
        └── lib/        API client, formatting, Razorpay loader
```

## Run it on your computer

You need **Node.js 20+** and **MongoDB** (installed locally, or a free MongoDB Atlas database).

1. Install packages:
   ```bash
   npm run install:all
   ```
2. Create `BE/.env` from `BE/.env.example` and fill in `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
3. Create the admin account:
   ```bash
   npm run seed
   ```
4. Start the API and the website in two terminals:
   ```bash
   npm run dev:api     # http://localhost:3000
   npm run dev:web     # http://localhost:5173
   ```
5. Sign in with your admin email and password, then open **Admin dashboard** from the account menu.
   The store starts empty. The dashboard shows a short checklist: set the store name and contact details, add categories, add products (with pictures uploaded from your computer) and add a home banner.

## Razorpay (online payments)

1. Create a free account at [razorpay.com](https://razorpay.com) and open **Account & Settings → API Keys**.
2. Generate **test mode** keys and put them in `BE/.env`:
   ```
   RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
   RAZORPAY_KEY_SECRET=xxxxxxxxxxxx
   ```
3. Restart the API. "Pay online" now appears at checkout. In test mode no real money moves.
4. Before going live, complete Razorpay's KYC and replace the keys with **live** keys (`rzp_live_...`).

If the keys are empty, the store simply offers Cash on Delivery only.

Refunds are made in the Razorpay dashboard. After refunding, click **Mark refunded** on the order in the admin panel.

## Deploy

### Option A – One service on Render (simplest)

1. Create a free database on [MongoDB Atlas](https://www.mongodb.com/atlas), add a database user, allow access from anywhere (`0.0.0.0/0`), and copy the connection string.
2. Push this project to GitHub.
3. On [Render](https://render.com): **New → Blueprint**, choose the repository. Render reads `render.yaml` and asks for `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and the Razorpay keys.
4. After the first deploy, open the service's **Shell** and run `npm run seed` once to create the admin account, then add your products from the dashboard.

Build command: `npm run build` · Start command: `npm start` · Health check: `/api/health`

### Option B – Frontend on Vercel, API on Render

1. Deploy the API on Render as above.
2. On Render add: `CLIENT_URL=https://your-shop.vercel.app` and `COOKIE_SAMESITE=none`.
3. On Vercel import the repo with **Root Directory = `FE`** and add `VITE_API_URL=https://your-api.onrender.com/api`. `FE/vercel.json` already handles page links.

### Option C – Website on Cloudflare Pages, API on Render

Cloudflare Pages hosts the website. The API (Express + MongoDB) runs on Render, because Cloudflare cannot run it.
The file `FE/functions/api/[[path]].js` forwards every `/api` request from Cloudflare to Render. To the browser
it is all one website, so sign-in cookies just work, with no CORS settings.

**1. MongoDB Atlas**
- **Network Access → Add IP Address → Allow access from anywhere** (`0.0.0.0/0`), so Render can connect.

**2. Push the project to GitHub**
- `BE/.env` is not uploaded (it is in `.gitignore`). You type its values into Render instead.

**3. API on Render**
- [render.com](https://render.com) → **New → Web Service** → pick the repo.
- Root Directory: `BE` · Build Command: `npm ci --omit=dev` · Start Command: `npm start` · Health Check Path: `/api/health`
- **Environment**: add every line from your `BE/.env`, then change or add these:
  - `NODE_ENV=production`
  - `TRUST_PROXY=2`
  - leave out `PORT` (Render sets it)
- Deploy, then open `https://<your-api>.onrender.com/api/health`. It should show `{"ok":true,"db":"up"}`.
- Render **Shell** tab → `npm run seed` once to create the admin account.

**4. Website on Cloudflare Pages**
- [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
- Framework preset: **React (Vite)** · Root directory: `FE` · Build command: `npm run build` · Output directory: `dist`
- **Environment variables**:
  - `API_ORIGIN` = `https://<your-api>.onrender.com` (no `/api` at the end)
  - `NODE_VERSION` = `22`
  - do **not** set `VITE_API_URL`
- **Save and Deploy**. The store opens at `https://<project>.pages.dev`.

**5. Your own domain (optional)**
- Pages project → **Custom domains → Set up a domain**, e.g. `shop.example.com`. Cloudflare adds the DNS record and HTTPS.

**6. Razorpay**
- In the Razorpay dashboard, add your store address (`https://<project>.pages.dev` or your domain) where it asks for your website.

Notes
- On Render's free plan the API sleeps after 15 minutes without visitors. The first visit after that takes about a minute.
- After changing `API_ORIGIN`, redeploy the Pages project (**Deployments → Retry deployment**) so the change applies.

## Settings (`BE/.env`)

| Name | What it does |
|------|--------------|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random text used to sign sessions (required in production) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin account created by `npm run seed` |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay keys; leave empty for Cash on Delivery only |
| `STORE_NAME`, `FREE_SHIPPING_MIN`, `SHIPPING_FEE` | Starting values only. After the first run, change them in **Admin → Store settings** |
| `PAYMENT_TIMEOUT_MIN` | Minutes before an unpaid online order is cancelled (default 30) |
| `CLIENT_URL`, `COOKIE_SAMESITE` | Only for Option B (frontend on another domain) |
| `TRUST_PROXY` | `2` for Option C (Cloudflare in front of Render), otherwise leave it out |

Store name, delivery charges, Cash on Delivery, contact details, categories and home banners are not in `.env`: the admin changes them in the dashboard and they apply at once. Razorpay keys stay in `.env` so they are never stored in the database or shown in the browser.

There is no sample data in the code: every category, product, picture and banner comes from the admin dashboard.
