<div align="center">
  <img src="frontend/public/logo.png" alt="RationWala Logo" width="84" height="84" />
  <h1>RationWala</h1>
  <p><strong>Hyperlocal MERN Commerce &amp; Real-Time Delivery Platform</strong></p>
  <p>
    Connecting neighborhood shops (<em>Kirana, Dairy, Bakery, Medical, Vegetables, Toy &amp; Gifting</em>) with nearby customers within a 10–20 km radius — fulfilled by <strong>each shopkeeper's own dedicated delivery riders</strong>.
  </p>
  <p>
    <a href="https://github.com/ChShivamPanwar/RationWala/actions/workflows/ci.yml">
      <img src="https://github.com/ChShivamPanwar/RationWala/actions/workflows/ci.yml/badge.svg" alt="CI Status" />
    </a>
  </p>
  <p>
    <a href="https://rationwala-app-production.up.railway.app"><strong>Live Production App</strong></a>
    &nbsp;&middot;&nbsp;
    <a href="docs/RATIONWALA_HANDBOOK.md"><strong>System Architecture &amp; Handbook</strong></a>
    &nbsp;&middot;&nbsp;
    <a href="LICENSE"><strong>MIT License</strong></a>
  </p>
</div>

---

## Why RationWala

Quick-commerce apps rarely serve smaller towns, suburbs, and local mohallas — while neighborhood shops already have trusted regulars and their own delivery staff. **RationWala** gives every local shopkeeper an instant digital storefront, live order console, bulk catalog tools, and real-time rider dispatch without surrendering delivery control to third-party fleets.

**Live URL:** https://rationwala-app-production.up.railway.app

---

## Key Engineering Highlights

- **Geospatial Discovery & Server-Enforced Delivery Range:** Stores `[lng, lat]` GeoJSON coordinates with MongoDB `2dsphere` indexes (`Shop`, `User`), computes exact Haversine distances (`backend/src/utils/geo.js`) across **10 / 15 / 20 km** customer search radii, and strictly validates both `shop.deliveryEnabled` and per-shop `deliveryRadiusKm` (`1–20 km`) inside `POST /api/orders`.
- **Zero-Trust Server Pricing & Atomic Stock Control:** Clients submit only `{ productId, qty }`. The backend resolves live prices from MongoDB, snapshots item names and prices into `Order.items` so future catalog edits never alter past receipts, decrements bounded `stockQty` atomically with rollback on concurrent stock exhaustion, and generates a 4-digit doorstep delivery OTP.
- **Real-Time Socket.io + Live Map & ETA:** JWT-authenticated WebSocket rooms (`user:<id>`, `shop:<id>`, `delivery:<id>`) push instant order chimes (`order:new`, `order:updated`, `order:assigned`) and continuous rider GPS updates (`rider:location` → `order:location`) rendered on an interactive **Leaflet / OpenStreetMap** map with dynamic arrival ETA (`LiveTrackingMap.jsx`).
- **Strict Multi-Role RBAC & Shop Isolation:** Enforced on both Express routes (`protect`, `optionalProtect`, `authorize`) and React Router (`ProtectedRoute`, `CustomerOrGuestOnly`). Shopkeepers are isolated to their own shop (`GET /api/shops/:otherShopId` returns `403`), and delivery riders bind strictly to one `shopId`.
- **Production-Grade Auth, Media & Resilience:** Supports password auth + 6-digit **Email OTP** login & OTP-gated password resets via **Brevo HTTPS API / Resend / Webhook / Gmail SMTP** (`mailer.js`), **Cloudinary** image uploads with automatic local `/uploads` fallback (`uploadRoutes.js`), bulk `.csv`/`.xlsx`/`.xls` product import (`xlsx`, up to 500 items), per-user safe past-order hiding (`hiddenBy` with physical auto-purge once all participants remove the order), **Light (Fresh Express) / Dark Gold** dual themes, and installable **PWA** support.

---

## Features by Role

### Customer (`/`, `/shops/:shopId`, `/cart`, `/orders`)
- Auto-GPS hyperlocal shop discovery within **10 / 15 / 20 km**, instant client-side search with live suggestions, pincode, category chips, `Open Only`, and `Delivering to Me` filters.
- Photo-left minimal product & shop cards, grouped in-shop product catalog with live search, stock indicators, and a persistent single-shop cart (`FloatingBagBar` + `CartDrawer` + `localStorage`).
- Landmark-first Cash on Delivery (COD) checkout with inline form validation and automatic customer GPS pin capture.
- 5-step live order tracker (`Placed` → `Accepted` → `Packed` → `Out for Delivery` → `Delivered`), 4-digit delivery OTP badge, and live **Leaflet** tracking map + ETA.

### Shopkeeper (`/shopkeeper`)
- Shop onboarding & management: 1-tap `Open / Closed` switch, `Delivering ON / OFF` toggle, custom delivery radius (`1–20 km`), storefront banner photo upload (`POST /api/uploads/shop-banner`), delivery fee, min order, and GPS pin sync.
- Product CRUD with preset/custom categories, exact stock count tracking (`stockQty`), browser-side image compression + Cloudinary/local uploads, and **Bulk CSV / Excel Upload** with sample template download and row-level validation errors.
- Private rider fleet management (`POST /api/auth/delivery-men`), instant new-order chime alerts, status progression, rider dispatch, and COD cash reconciliation ledger.

### Delivery Rider (`/delivery`)
- 1-tap `Available / Offline` status toggle and automatic `watchPosition` GPS streaming over Socket.io + REST.
- Assigned delivery queue with customer tap-to-call, landmark directions, **Leaflet** route map, 4-digit OTP verification, and COD cash collected confirmation.

### Account & Preferences (`AccountDrawer`)
- Profile editor with compressed avatar upload, saved default address, email linking for OTP login, OTP-verified password reset, permanent account deletion (`DELETE` confirmation), Web Audio alert toggle, and 1-click **Fresh Express Light / Editorial Gold Dark** theme switch.

---

## Architecture

```mermaid
flowchart LR
    Browser["React 19 SPA + PWA + Leaflet<br/>(Customer / Shopkeeper / Rider)"]
    Express["Unified Node + Express 5 + Socket.io Server (:5000)<br/>Serves API, WebSockets, /uploads & frontend/dist"]
    Atlas["MongoDB Atlas<br/>(Users, Shops, Products, Orders + 2dsphere)"]
    Cloud["Cloudinary CDN<br/>(Local /uploads fallback)"]
    Mail["Brevo / Resend / SMTP<br/>(6-digit Email OTP)"]

    Browser <-->|"REST + Bearer JWT & Socket.io"| Express
    Express <-->|"Mongoose ODM (Pool 20)"| Atlas
    Express -->|"Product, Banner & Avatar Images"| Cloud
    Express -->|"Login & Reset OTPs"| Mail
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, React Router v7, Axios, Socket.io Client, Leaflet (OpenStreetMap), Lucide Icons |
| **Backend** | Node.js 20+, Express 5, Socket.io, Mongoose 9, `jsonwebtoken`, `bcryptjs`, Multer, SheetJS (`xlsx`), Nodemailer |
| **Cloud & Storage** | MongoDB Atlas, Cloudinary (with local fallback), Brevo HTTPS Email API, Railway |
| **Testing & CI** | Node.js built-in test runner (`node:test`, `node:assert/strict`) — 18 unit, security & concurrency tests + GitHub Actions CI |

---

## API Endpoints Summary

| Group | Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/request-otp`, `POST /api/auth/verify-otp`, `POST /api/auth/request-password-otp`, `POST /api/auth/reset-password`, `GET /api/auth/me`, `PATCH /api/auth/email`, `PATCH /api/auth/profile`, `PATCH /api/auth/location`, `POST /api/auth/me/password-otp`, `PATCH /api/auth/password`, `PATCH /api/auth/availability`, `DELETE /api/auth/me`, `POST /api/auth/delivery-men` |
| **Shops** | `GET /api/shops`, `GET /api/shops/:shopId`, `POST /api/shops`, `GET /api/shops/mine`, `PATCH /api/shops/mine`, `PATCH /api/shops/mine/toggle-open` |
| **Products** | `POST /api/products`, `POST /api/products/bulk`, `PATCH /api/products/:productId`, `PATCH /api/products/:productId/toggle-stock`, `DELETE /api/products/:productId` |
| **Orders** | `POST /api/orders`, `GET /api/orders/my`, `GET /api/orders/shop`, `PATCH /api/orders/:orderId/status`, `PATCH /api/orders/:orderId/assign`, `GET /api/orders/delivery`, `PATCH /api/orders/:orderId/deliver`, `DELETE /api/orders/:orderId` |
| **Uploads** | `POST /api/uploads/product-image`, `POST /api/uploads/shop-banner`, `POST /api/uploads/avatar` |

---

## Run Locally

### 1. Configure Environment
Copy `backend/.env.example` to `backend/.env` and set your required variables (`MONGO_URI`, `JWT_SECRET`). Optional keys enable Cloudinary image hosting (`CLOUDINARY_*`) and Email OTP delivery (`BREVO_API_KEY` + `EMAIL_FROM`, `RESEND_API_KEY`, `EMAIL_WEBHOOK_URL`, or `SMTP_USER` + `SMTP_PASS`).

### 2. Unified Production Mode (Recommended Local Check — `http://localhost:5000`)
```powershell
npm run build
npm test
npm start
```
Express serves the compiled React bundle (`frontend/dist`), `/api/*`, `/uploads/*`, and Socket.io on `http://localhost:5000`.

### 3. Split Dev Mode (Hot Reload)
```powershell
npm --prefix backend install
npm --prefix frontend install
```
- **Terminal 1 (API + Socket.io on `:5000`):** `npm run dev:backend`
- **Terminal 2 (Vite dev server on `:5173`):** `npm run dev:frontend`

---

## Documentation & License

- Full codebase map, data models, architecture diagrams, and phase-by-phase notes: [docs/RATIONWALA_HANDBOOK.md](docs/RATIONWALA_HANDBOOK.md)
- Licensed under the [MIT License](LICENSE)
