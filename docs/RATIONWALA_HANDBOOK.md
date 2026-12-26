# RationWala — Developer Handbook & Project Memory

> **Purpose of this document:** Keep all system design, file responsibilities, MERN concepts, and phase-by-phase notes in one place so you can revise anytime and build future projects independently.

---

## 1. Project Overview
- **App Name:** `RationWala`
- **Problem Solved:** Enables local shops (kirana, dairy, bakery, medical) in areas where Blinkit/Zomato are unavailable to connect with nearby customers and deliver orders on time using **each shopkeeper's own delivery men**.
- **3 Core Roles:**
  1. **Customer:** Browses shops by area/pincode, checks open/closed status, places single-shop orders (COD first), tracks live delivery status.
  2. **Shopkeeper:** Manages shop profile & open/close toggle, manages products & stock (`inStock`), creates/manages their **own delivery men**, accepts orders, and assigns a rider.
  3. **Delivery Man:** Linked to one shop (`shopId`), toggles availability, views assigned orders with landmark + customer phone, marks `Picked Up` → `Delivered` (with OTP / cash collected status).

---

## 2. MERN Mental Model ("What Change Changes What?")

Think of a MERN app as a **Restaurant**:

| Layer | Technology | Restaurant Analogy | If you edit this code, what changes? |
| :--- | :--- | :--- | :--- |
| **Frontend UI** | React + Vite (`frontend/`) | Dining table & menu | Changing `.jsx` or CSS changes buttons, forms, colors, and what appears on screen. |
| **Routes & Middleware** | Express (`backend/src/routes`, `middleware`) | Waiter & security guard | Changing routes changes URLs (`/api/orders`). Changing middleware changes *who* is allowed access. |
| **Business Logic** | Node.js Controllers (`backend/src/controllers`) | Kitchen | Changing controllers changes calculations, validations, OTP generation, and rules. |
| **Database** | MongoDB + Mongoose (`backend/src/models`) | Pantry & ledger | Changing schemas changes what data can be permanently saved and how records link together. |
| **Real-Time** | Socket.io *(Phase 4)* | Kitchen bell | Lets the server push live alerts/updates to browsers without refreshing. |

---

## 3. Complete Codebase Map (All Files Built & Live)

```text
MERN PROJECT/
├── .github/workflows/ci.yml          # GitHub Actions CI (backend tests + frontend production build)
├── .gitignore                        # Keeps node_modules/, .env, dist/, logs out of GitHub
├── LICENSE                           # MIT open-source license
├── package.json                      # Root scripts: build, start, test, dev:backend, dev:frontend
├── railway.json                      # Railway build/start + /api/health check config
├── README.md                         # V2 portfolio showcase & local setup guide
├── docs/
│   └── RATIONWALA_HANDBOOK.md        # Complete architecture, study notes, and build log
├── backend/
│   ├── .env                          # Local secrets (PORT, MONGO_URI, JWT_SECRET, Cloudinary, Email)
│   ├── .env.example                  # Safe template showing required/optional env variables
│   ├── .gitignore                    # Ignores node_modules/, .env, uploads/
│   ├── package.json                  # Express 5, Mongoose 9, Socket.io, Multer, Cloudinary, xlsx, JWT
│   ├── server.js                     # Unified production + dev HTTP/Socket.io server & React SPA host
│   ├── tests/
│   │   ├── core.test.js              # Built-in node:test suite for geo, mailer, middleware & schemas
│   │   └── hard-cases.test.js        # Security, RBAC, atomic stock race & 100-concurrency test cases
│   └── src/
│       ├── config/db.js              # MongoDB Atlas connection pool + fast fail timeout
│       ├── middleware/
│       │   ├── authMiddleware.js     # protect, optionalProtect & authorize(...roles) RBAC guard
│       │   └── errorMiddleware.js    # validateObjectId, apiNotFound, centralized errorHandler
│       ├── models/                   # User.js, Shop.js, Product.js, Order.js
│       ├── controllers/              # authController, shopController, productController, orderController
│       ├── routes/                   # authRoutes, shopRoutes, productRoutes, orderRoutes, uploadRoutes
│       ├── socket/socket.js          # JWT-authenticated Socket.io rooms + live rider GPS/ETA broadcast
│       └── utils/                    # geo.js (Haversine/ETA), imageUrl.js, mailer.js (Brevo/Resend/SMTP)
└── frontend/
    ├── index.html                    # Playfair Display + Plus Jakarta Sans fonts, theme pre-init, PWA
    ├── package.json                  # React 19, Vite 6, Tailwind CSS v4, Router, Axios, Leaflet, Socket.io
    ├── vite.config.js                # Tailwind plugin + dev proxy (/api, /uploads, /socket.io)
    ├── public/
    │   ├── manifest.webmanifest      # Standalone PWA config
    │   ├── sw.js                     # Network-first app-shell Service Worker
    │   ├── logo.png                  # Brand circular logo
    │   ├── favicon.png / favicon.svg # Browser icons
    │   ├── icon-192.png              # 192x192 PNG app icon
    │   └── icon-512.png              # 512x512 PNG app icon
    └── src/
        ├── main.jsx                  # Mounts React + registers /sw.js
        ├── index.css                 # Tailwind v4 + Light/Dark Gold theme CSS + animations
        ├── App.jsx                   # Routes, CustomerOrGuestOnly, Navbar, drawers, footer
        ├── api/client.js             # Axios instance + Bearer JWT interceptor + error helper
        ├── utils/                    # image.js (browser compression + URL helper), sound.js (chime)
        ├── context/                  # AuthContext, CartContext, LocationContext, SocketContext, ThemeContext
        ├── components/               # Navbar, CartDrawer, FloatingBagBar, AccountDrawer, LiveTrackingMap,
        │                             # EmailLinkBanner, ProductImage, ProtectedRoute
        └── pages/                    # HomePage, ShopPage, CartPage, CustomerOrdersPage,
                                      # LoginPage, RegisterPage, ShopkeeperDashboardPage, DeliveryDashboardPage
```

### Phase 0 Architecture & Flow
```mermaid
flowchart LR
    Browser["User Browser"] -->|"Opens :5173"| Vite["React + Vite Dev Server (:5173)"]
    Vite -->|"Proxy forwards /api/*"| Express["Node.js + Express (:5000)"]
    Express -->|"Returns JSON"| Vite
    Vite -->|"Updates DOM via React State"| Browser
```

---

## 4. Database Blueprint (Current V2 Schema)

Data is stored in **4 MongoDB Collections** via Mongoose Schemas:

1. **`User`**
   - `name` (String, required), `phone` (String, 10 digits, unique — primary login ID), `email` (optional lowercase email for OTP login & password reset), `avatarUrl` (String)
   - `location` (GeoJSON `Point [lng, lat]` with sparse `2dsphere` index) + `locationUpdatedAt` (Date)
   - `passwordHash` (String, hashed via `bcryptjs`, stripped in `toJSON` alongside `loginOtpHash`, `loginOtpExpiresAt`, `passwordResetOtpHash`, `passwordResetOtpExpiresAt`)
   - `role` (`'customer' | 'shopkeeper' | 'delivery'`)
   - `shopId` (`ObjectId` ref `'Shop'` — binds a delivery rider to one shopkeeper)
   - `isAvailable` (Boolean — used by delivery riders)
   - `address` (`{ street, landmark, area, pincode }`)

2. **`Shop`**
   - `ownerId` (`ObjectId` ref `'User'`, required, unique — one shop per owner)
   - `name`, `category` (`'Kirana' | 'Dairy' | 'Bakery' | 'Medical' | 'Vegetables' | 'Toy & Gifting' | 'Other'`)
   - `area`, `pincode` (6 digits), `address`, `phone` (10 digits)
   - `isOpen` (Boolean, default `true`), `deliveryFee` (Number), `minOrder` (Number), `bannerUrl` (String, optional storefront banner photo)
   - `deliveryEnabled` (Boolean, default `true`), `deliveryRadiusKm` (Number, `1–20`, default `10`)
   - `location` (GeoJSON `Point [lng, lat]` with sparse `2dsphere` index)

3. **`Product`**
   - `shopId` (`ObjectId` ref `'Shop'`, required, indexed)
   - `name`, `price`, `unit` (e.g., `"1 kg"`, `"500 ml"`), `category`
   - `inStock` (Boolean, default `true`), `stockQty` (optional exact count; `null` = unlimited)
   - `imageUrl` (String, optional)

4. **`Order`**
   - `customerId` (`ObjectId` ref `'User'`), `shopId` (`ObjectId` ref `'Shop'`), `deliveryManId` (`ObjectId` ref `'User'`, nullable until assigned)
   - `items`: array of `{ productId, name, price, qty }` (**snapshot** of name & price at order time!)
   - `itemsTotal`, `deliveryFee`, `totalAmount` (all calculated **on the server**, never trusted from frontend)
   - `paymentMethod` (`'COD' | 'ONLINE'`), `cashCollected` (Boolean)
   - `address`: `{ street, landmark, area, pincode, phone }`
   - `status`: `'placed' | 'accepted' | 'packed' | 'out_for_delivery' | 'delivered' | 'cancelled'`
   - `deliveryOtp` (4-digit string for doorstep confirmation)
   - `customerLocation` (`{ lat, lng }`), `riderLocation` (`{ lat, lng, updatedAt }`)
   - `hiddenBy` (`[ObjectId]` ref `'User'` — per-user past-order deletion; document is purged when all participants delete it)

### Key Design Rules to Remember
- **Snapshot Pricing:** Copy `name` and `price` into `Order.items` so historical receipts never change when a shop updates prices later.
- **Zero-Trust Pricing:** Frontend only sends `{ productId, qty }`. Backend fetches actual prices from MongoDB and calculates `totalAmount`.
- **Single-Shop Cart:** One order = one shop = one shopkeeper's delivery man.

---

## 5. HTTP & REST API Cheat Sheet

| Method | Meaning | Example Endpoint | Typical Success Code |
| :--- | :--- | :--- | :--- |
| `GET` | Read data | `GET /api/shops?pincode=302001` | `200 OK` |
| `POST` | Create new record / action | `POST /api/orders` | `201 Created` |
| `PATCH` | Partial update (one field) | `PATCH /api/products/:id/stock` | `200 OK` |
| `PUT` | Full update | `PUT /api/shops/:id` | `200 OK` |
| `DELETE` | Remove record | `DELETE /api/products/:id` | `200 OK` |

**Common Error Codes:**
- `400 Bad Request` → Missing/invalid user input (e.g., empty password, invalid phone)
- `401 Unauthorized` → Not logged in / missing or expired JWT token
- `403 Forbidden` → Logged in, but wrong role (e.g., customer trying to open shopkeeper route)
- `404 Not Found` → Record ID or URL doesn't exist
- `500 Internal Server Error` → Unexpected backend crash (always check terminal logs!)

---

## 6. Good Developer Habits (Checklist for Every Project)

1. **Test Backend Routes Before Building UI:** Verify every API works (via HTTP requests) before writing React screens for it.
2. **Never Leak Secrets:** Keep passwords, DB URLs, and JWT secrets in `.env` and list `.env` in `.gitignore`.
3. **Separate Concerns:** Keep URLs (`routes/`), security checks (`middleware/`), logic (`controllers/`), and data shapes (`models/`) in separate files.
4. **Always Validate User Input:** Check required fields and ownership (e.g., Shopkeeper A cannot edit Shopkeeper B's products!).
5. **Commit Small & Clean:** Save working milestones in Git (`Phase 0`, `Phase 1`, etc.) and use branches (`feature/...`) when adding new features after launch.

---

## 7. Build Log
- [x] **Phase 0:** Environment setup, Express `/api/health`, React + Vite `/api` proxy, renamed to **RationWala**, handbook created.
- [x] **Phase 1:** MongoDB Atlas connection (`rationwala` DB), Mongoose models (`User`, `Shop`, `Product`, `Order`), JWT + bcrypt auth, RBAC middleware, and full Shop/Product/Order APIs verified end-to-end.
- [x] **Phase 2:** React Router, Tailwind CSS, Auth & Cart Context, Customer storefront (`/`, `/shops/:shopId`, `/cart`, `/orders`, `/login`, `/register`).
- [x] **Phase 3:** Shopkeeper Dashboard (`/shopkeeper`) & Delivery Man Panel (`/delivery`), rider availability toggle, and COD cash tracking.
- [x] **Phase 4:** Socket.io real-time order alerts + chime, live progress updates, and Multer product image uploads.
- [x] **Phase 5:** Production hardening (ObjectId validation, centralized error handler, security headers, unified React `dist/` serving, `railway.json`), handbook & README finalized.
- [x] **Phase 6 (V2):** 10–20 km geospatial discovery, Leaflet live map + ETA, delivery range toggles, RBAC isolation, avatars & Account drawer, bulk CSV/Excel upload, per-user past-order hiding (`hiddenBy`), Light/Dark Gold dual themes, and HTTPS Brevo Email OTP.
- [x] **Phase 7 (Portfolio Freeze):** MIT `LICENSE`, built-in `node:test` unit + security/concurrency suite (18 tests), GitHub Actions CI, photo-left minimal UI + shopkeeper banners, Auth/Order hardening, V2 `README.md`, and synced handbook.

---

## 8. Phase-by-Phase Study Notes (What Is Sufficient to Master)

### Phase 0 Essentials (Foundations & Client-Server Connection)
1. **Node.js & `npm`:** Node runs JS outside the browser; `npm` installs libraries from `package.json` into `node_modules/`. `"type": "module"` lets Node use `import/export`. `"scripts"` (`npm run dev`) are command shortcuts.
2. **Environment Variables (`.env` + `dotenv`):** Store config/secrets (`PORT`, `CLIENT_URL`) in `.env`; `dotenv.config()` loads them into `process.env`.
3. **Express Basics:** `const app = express()` creates the server. `app.use(...)` attaches middleware (`cors`, `express.json()`). `app.get('/api/health', (req, res) => ...)` handles requests (`req`) and sends responses (`res.json(...)`). `app.listen(PORT)` starts listening.
4. **Ports, CORS & Vite Proxy:** React dev server runs on `:5173`; Express runs on `:5000`. Vite's `server.proxy` forwards `/api/*` from `:5173` to `:5000` so frontend calls `fetch('/api/health')` cleanly.
5. **React Basics (`index.html`, `main.jsx`, `App.jsx`):** `index.html` has `<div id="root">`, `main.jsx` mounts `App`. JSX lets you write HTML-like tags with `{jsExpressions}`. `useState` stores UI data that re-renders on update; `useEffect(..., [])` runs once on mount to fetch backend data.
6. **JSON & `fetch()`:** `fetch('/api/health')` makes an HTTP GET request, `.then(res => res.json())` parses JSON into a JS object, and `.catch(...)` handles errors.

### Phase 1 Essentials (Database, REST APIs & Auth)
1. **MongoDB & Mongoose:** Database → Collection → Document (JSON). Schemas enforce field rules (`required`, `unique`, `enum`), and `ObjectId` + `ref` link collections (e.g., delivery rider → `Shop`).
2. **`async / await` + `try / catch`:** Database operations return Promises; `await` waits for results and `try/catch` prevents server crashes on bad input.
3. **REST APIs:** `GET` (read), `POST` (create), `PATCH` (partial update), `DELETE` (remove) + standard status codes (`200`, `201`, `400`, `401`, `403`, `404`, `500`).
4. **Backend Separation:** `routes/` (URLs) → `middleware/` (guards) → `controllers/` (logic) → `models/` (MongoDB).
5. **Password Hashing (`bcryptjs`):** Hash on signup (`bcrypt.hash`), compare on login (`bcrypt.compare`) — never store plain-text passwords.
6. **JWT & RBAC (`jsonwebtoken`):** Sign `{ userId, role }` on login; verify with `protect` middleware (`401` if invalid) and `authorize(...roles)` (`403` if wrong role).

### Phase 2 Essentials (React Routing, Global State & Storefront)
1. **React Router (`BrowserRouter`, `Routes`, `Route`, `Link`, `useNavigate`, `useParams`):** Switches screens in the browser without full page reloads. `useParams()` reads dynamic URL segments like `:shopId`.
2. **Axios + Request Interceptors (`api/client.js`):** One shared Axios instance automatically attaches `Authorization: Bearer <token>` from `localStorage` before every request.
3. **Context API (`AuthContext`, `CartContext`):** Shares global state (`user`, `cart`) across every page without passing props down 5 levels.
4. **Role-Based Frontend Guards (`ProtectedRoute`):** Redirects logged-out users to `/login` and sends wrong-role users to their own dashboard (`/shopkeeper` or `/delivery`).
5. **Single-Shop Cart Rule + `localStorage`:** Cart persists across refreshes and warns before mixing items from two different shops (since each shop uses its own delivery rider).
6. **Tailwind CSS v4:** Utility classes (`flex`, `grid`, `rounded-2xl`, `bg-emerald-600`, `sm:grid-cols-2`) style mobile-first layouts directly in JSX.

### Phase 3 Essentials (Role Dashboards, CRUD & Rider Dispatch)
1. **Onboarding vs. Active Dashboard State:** If `GET /api/shops/mine` returns `404`, `ShopkeeperDashboardPage` renders the "Create Shop" form; once created, it switches to the 3-tab management dashboard.
2. **Optimistic / Local Array Updates:** When toggling stock or editing/deleting a product, update the `products` React array with `.map(...)` or `.filter(...)` immediately from the API response without reloading the page.
3. **Shopkeeper-Owned Fleet Rule:** `POST /api/auth/delivery-men` binds each rider to `shop._id`, and `PATCH /api/orders/:id/assign` checks `rider.shopId.equals(shop._id)` so shops never touch another shop's riders.
4. **Rider Availability & COD Cash Ledger:** Riders toggle `isAvailable` (`PATCH /api/auth/availability`), and both panels sum `totalAmount` on delivered orders where `cashCollected === true` so shopkeepers know exactly how much cash each rider holds.

### Phase 4 Essentials (Real-Time WebSockets & File Uploads)
1. **HTTP Server + Socket.io (`http.createServer(app)`):** Express alone handles HTTP request/response. Wrapping `app` inside Node's `http.createServer(app)` lets Socket.io share port `5000` for persistent two-way WebSocket connections.
2. **Socket.io JWT Middleware & Rooms:** Clients send `auth: { token }` on connect. The server verifies the JWT once and places each user into private rooms (`user:<id>`, `shop:<id>`, `delivery:<id>`), so Shop A never hears Shop B's orders.
3. **Cleanup in `useEffect` (`socket.off`):** Always remove event listeners in React's `useEffect` cleanup (`return () => socket.off(...)`) so alerts don't fire twice.
4. **File Uploads (`FormData` + `multer`):** Browser sends images as `multipart/form-data` (not JSON). `multer` saves validated image files (`<= 3 MB`, JPG/PNG/WebP/GIF) to `backend/uploads/`, and `express.static` serves `/uploads/<filename>`.

### Phase 5 Essentials (Production Hardening & Cloud Deployment)
1. **Single-Service Production Build:** In production, `npm run build` compiles `frontend/dist` and `node backend/server.js` serves both the API (`/api/*`), WebSockets (`/socket.io`), uploads (`/uploads`), and React SPA fallback (`/{*splat}` → `index.html`) from one URL — eliminating cross-origin issues.
2. **Path Resolution (`fileURLToPath`):** Using `path.dirname(fileURLToPath(import.meta.url))` guarantees `.env`, `uploads/`, and `frontend/dist/` resolve accurately no matter which folder you start `node` from.
3. **Validation & Error Middleware:** `validateObjectId` rejects malformed IDs (`400`) before Mongoose throws `CastError`; `errorHandler` hides internal stack traces when `NODE_ENV=production`.
4. **Graceful Shutdown (`SIGTERM`):** Closing `httpServer` and `mongoose.connection` cleanly avoids dropped requests during Railway deploys.
5. **Cloudinary Cloud Images + Local Fallback (`uploadRoutes.js`):** Checks if `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` exist; if yes, streams uploads to Cloudinary (`rationwala/products`); if not, falls back to local `backend/uploads/`.
6. **Installable PWA (`manifest.webmanifest`, `sw.js`, PNG Icons):** `manifest.webmanifest` defines RationWala's name, theme color (`#059669`), `standalone` display mode, and `192px`/`512px` icons; `sw.js` caches the app shell while keeping `/api`, `/socket.io`, and `/uploads` live network-only; `Navbar.jsx` captures `beforeinstallprompt` for a 1-tap **Install App** button.

---

## 9. Phase 1 Architecture, Flowchart & API Reference

### Phase 1 System Design Chart
```mermaid
flowchart LR
    Client["Client / React / API Caller"] -->|"HTTP + Bearer JWT"| Express["Express Server (:5000)"]
    Express -->|"protect + authorize"| MW["Auth & Role Middleware"]
    MW --> AuthR["/api/auth"]
    MW --> ShopR["/api/shops"]
    MW --> ProdR["/api/products"]
    MW --> OrdR["/api/orders"]
    AuthR --> Ctrl["Controllers (bcrypt, JWT, Price & OTP Logic)"]
    ShopR --> Ctrl
    ProdR --> Ctrl
    OrdR --> Ctrl
    Ctrl -->|"Mongoose ODM (Pool 20)"| Atlas["MongoDB Atlas (rationwala DB)"]
```

### Phase 1 Implemented API Endpoints
- **Auth (`/api/auth`):**
  - `POST /api/auth/register` — Public register (`customer` or `shopkeeper`)
  - `POST /api/auth/login` — Login for any role (`phone` + `password` → JWT)
  - `GET /api/auth/me` — Get current user (`protect`)
  - `POST /api/auth/delivery-men` — Shopkeeper creates their own delivery rider (`protect`, `shopkeeper`)
- **Shops (`/api/shops`):**
  - `GET /api/shops` — Public browse (`?pincode=&area=&openOnly=true`)
  - `GET /api/shops/:shopId` — Public shop details + product menu
  - `POST /api/shops` — Shopkeeper creates shop (`protect`, `shopkeeper`)
  - `GET /api/shops/mine` — Shopkeeper's own shop + delivery riders (`protect`, `shopkeeper`)
  - `PATCH /api/shops/mine/toggle-open` — 1-tap Open/Closed switch (`protect`, `shopkeeper`)
- **Products (`/api/products`):**
  - `POST /api/products` — Add item (`protect`, `shopkeeper`)
  - `PATCH /api/products/:productId` — Edit item (`protect`, `shopkeeper`, owner verified)
  - `PATCH /api/products/:productId/toggle-stock` — 1-tap stock toggle (`protect`, `shopkeeper`, owner verified)
  - `DELETE /api/products/:productId` — Remove item (`protect`, `shopkeeper`, owner verified)
- **Orders (`/api/orders`):**
  - `POST /api/orders` — Customer places single-shop order; server calculates prices + OTP (`protect`, `customer`)
  - `GET /api/orders/my` — Customer order history (`protect`, `customer`)
  - `GET /api/orders/shop` — Shopkeeper's shop orders (`protect`, `shopkeeper`)
  - `PATCH /api/orders/:orderId/status` — Shopkeeper sets `accepted` / `packed` / `cancelled` (`protect`, `shopkeeper`)
  - `PATCH /api/orders/:orderId/assign` — Shopkeeper assigns their own rider → `out_for_delivery` (`protect`, `shopkeeper`)
  - `GET /api/orders/delivery` — Rider's assigned deliveries (`protect`, `delivery`)
  - `PATCH /api/orders/:orderId/deliver` — Rider confirms 4-digit OTP + COD cash collected → `delivered` (`protect`, `delivery`)

---

## 10. Phase 2 Architecture & Customer Flow

### Phase 2 System Design Chart
```mermaid
flowchart LR
    User["Customer Browser (:5173)"] --> Router["React Router (App.jsx)"]
    Router --> Pages["Pages: Home, Shop, Cart, Orders, Login, Register"]
    Pages --> Contexts["AuthContext & CartContext (localStorage)"]
    Contexts --> Axios["Axios Client + JWT Interceptor"]
    Axios -->|"Vite /api Proxy"| Express["Express API (:5000)"]
    Express --> Atlas["MongoDB Atlas (rationwala DB)"]
```

---

## 11. Phase 3 Architecture & Multi-Role Flowchart

### Phase 3 System Design Chart
```mermaid
flowchart LR
    Customer["Customer (/ , /shops/:id , /cart , /orders)"] -->|"JWT (customer)"| API["Express API (:5000)"]
    Shopkeeper["Shopkeeper Dashboard (/shopkeeper)"] -->|"JWT (shopkeeper)"| API
    Delivery["Delivery Panel (/delivery)"] -->|"JWT (delivery)"| API
    API -->|"Shop, Product, Order, User"| Atlas["MongoDB Atlas (RationWala DB)"]
```

---

## 12. Phase 4 Architecture & Real-Time Flow

### Phase 4 System Design Chart
```mermaid
flowchart LR
    React["React App + SocketContext (:5173)"] -->|"HTTP + Multipart Uploads"| Vite["Vite Proxy (/api, /uploads, /socket.io)"]
    React <-->|"WebSocket (JWT Auth)"| Vite
    Vite <-->|"Port 5000"| Server["Node httpServer (Express + Socket.io)"]
    Server -->|"Rooms: user, shop, delivery"| React
    Server -->|"Multer Disk Storage"| Uploads["backend/uploads/"]
    Server -->|"Mongoose"| Atlas["MongoDB Atlas (RationWala DB)"]
```

---

## 13. Phase 5 Production & Deployment Architecture

### Phase 5 System Design Chart
```mermaid
flowchart LR
    Phone["Customer / Shopkeeper / Rider Phone (HTTPS)"] --> Railway["Railway App (Node.js + Express + Socket.io)"]
    Railway -->|"Static React Bundle"| Dist["frontend/dist (Vite Build)"]
    Railway -->|"API & WebSockets"| Logic["Auth, Shop, Product, Order & Upload Routes"]
    Logic -->|"Product Images"| Cloud["Cloudinary CDN (or local /uploads fallback)"]
    Logic -->|"TLS (MONGO_URI)"| Atlas["MongoDB Atlas Cloud (RationWala Cluster)"]
```

---

## 14. Post-Launch Upgrades, Live URL & Complete Commit History (Through Today)

### Live Production Environment
- **Live URL:** `https://rationwala-app-production.up.railway.app`
- **GitHub Repository:** `https://github.com/ChShivamPanwar/RationWala` (`main` branch auto-deploys via Railway)
- **Database:** MongoDB Atlas `Rationwala` cluster (`Project 0`, `0.0.0.0/0` cloud access enabled)
- **Auth & Image Storage:** JWT (`jsonwebtoken`) + `bcryptjs` + `multer` with optional **Cloudinary** cloud upload (automatic fallback to `/uploads` locally)
- **Installable PWA:** Standalone Chrome/Android install via `manifest.webmanifest`, `sw.js`, and 192px/512px PNG icons

### UI Design System (Dual Theme: Fresh Express Light & Dark Gold Editorial)
- **Fresh Express Light (Default):** Crisp light storefront inspired by Blinkit/Zomato with Harvest Forest Green (`#1B5E3A`), Saffron Orange (`#F58220`), visual category tiles, and vibrant store banners (`ThemeContext.jsx`, `index.css`).
- **Dark Editorial Edition:** Obsidian background (`#0A0A0B`), elevated cards (`#141417`), crisp dark inputs (`#1A1A1F`), warm ivory text (`#F5F2EB`), muted stone (`#9E9A90`), champagne gold accent (`#D4AF37`), and emerald (`#10B981`) for `Open` / `Live` / `Delivered` states.
- **Typography:** `Playfair Display` (`font-serif`) for editorial headlines & shop names; `Plus Jakarta Sans` (`font-sans`) for sharp UI controls, forms, prices, and OTP badges.
- **Interactive Additions:** Slide-over `CartDrawer` & `AccountDrawer`, home category filter strip, in-shop live product search, Leaflet live tracking map, and live `Socket.io` chime + status progress bar.

### Complete Git Commit Log
1. `3b53017` — Phase 0 & Phase 1: RationWala setup, Atlas models, JWT auth, and Shop/Product/Order APIs
2. `dd29e67` — Phase 2: Tailwind, React Router, Auth & Cart Context, and RationWala Customer Storefront
3. `252b672` — Phase 3: RationWala Shopkeeper Dashboard, Delivery Panel, and Rider Availability
4. `eeccdba` — Phase 4: RationWala Socket.io real-time order alerts and Multer image uploads
5. `29432ea` — Phase 5: RationWala production hardening, unified build, and Railway config
6. `c6adeb7` — Add Cloudinary cloud uploads with local fallback and installable PWA support
7. `c74ec01` — Redesign RationWala with Maison Lune dark editorial UI and slide-over bag drawer
8. `ce5a49e` — Docs: Complete RationWala handbook through dark UI and live Railway deploy
9. `1655a9a` — Fix mobile responsiveness, image uploads/links, Toy & Gifting category, stock limit checker, and Phone OTP login
10. `fd58f3a` — Remove Demo OTP and add real Email OTP via Gmail SMTP (nodemailer)
11. `aee2108` — Enforce strict email-only input for Email OTP and add SMTP timeouts
12. `543e939` — Add user profile logo, slide-over Account panel, and OTP-required password reset
13. `a25e42d` — Release RationWala V2: 10-20km discovery, live GPS map & ETA, delivery range controls, avatars, RBAC, bulk CSV/Excel upload, and new branding
14. `b60f4f1` — Allow deleting past orders per user and add predefined/custom product category dropdown
15. `e92237c` — Add 1-click Blinkit/Zomato Light & Dark Gold theme switcher and HTTPS Brevo email OTP support for Railway
16. `cda9ed1` — Docs & polish: upgrade V2 README, sync handbook, add MIT license, tests, and CastError handling
17. `6aaf648` — Polish mobile UX: instant shop search, skeletons, retry actions, inline checkout validation, and a11y
18. `aa44c8e` — Minimal photo-left UI, shopkeeper banner uploads, bottom promise, and clean format-on-error validation
19. `bd7f408` — Harden auth/order edge cases, restore cancelled stock, and add 18-case security/concurrency test suite

### Scaling Path for Future Growth (When Traffic Hits 10,000+ Users)
1. **Database Indexes** *(Already started on `Shop.pincode`)* → **CDN/Cloudinary** *(Already wired)* → **Redis Cache** (cache `GET /api/shops?pincode=...` & invalidate on shop toggle) → **Vertical Scaling** (more CPU/RAM) → **Load Balancer + Horizontal Scaling** (multiple stateless Node servers sharing Socket.io via `@socket.io/redis-adapter`).


---

## 15. Phase 6 (V2 Upgrade): Hyperlocal 10–20 km Discovery, Live Map & ETA, RBAC, Avatars & Bulk CSV/Excel

> **Simple Mental Model:** Every feature in V2 follows the exact same MERN rule: **Model stores the data → Controller enforces the rule → Socket/REST sends it live → React renders it cleanly.**

### 15.1 What Was Built & Where Each File Lives

| Feature | Backend Files | Frontend Files | How It Works (Simple Explanation) |
| :--- | :--- | :--- | :--- |
| **Hyperlocal 10–20 km Shop Discovery** | `backend/src/utils/geo.js`, `models/Shop.js`, `controllers/shopController.js` | `context/LocationContext.jsx`, `pages/HomePage.jsx` | Shops store a GeoJSON pin (`[lng, lat]`) with a `2dsphere` index. When a customer opens Home, `LocationContext` reads browser GPS and queries `GET /api/shops?lat=...&lng=...&radiusKm=10..20`. The server computes exact Haversine distance (`distanceKm`) and hides shops farther than the selected 10–20 km radius. |
| **Auto Location Integration (All 3 Roles)** | `models/User.js`, `controllers/authController.js` (`PATCH /api/auth/location`), `socket/socket.js` | `context/LocationContext.jsx`, `components/Navbar.jsx`, `pages/CartPage.jsx`, `pages/ShopkeeperDashboardPage.jsx` | Customers, Shopkeepers, and Delivery Riders automatically sync their GPS coordinates to MongoDB. Delivery riders continuously stream live coordinates via `navigator.geolocation.watchPosition` + Socket.io (`rider:location`). |
| **Live Delivery Tracking Map + ETA** | `models/Order.js`, `socket/socket.js` (`broadcastRiderLocation`), `controllers/orderController.js` | `components/LiveTrackingMap.jsx`, `pages/CustomerOrdersPage.jsx`, `pages/DeliveryDashboardPage.jsx` | Uses **Leaflet** (free OpenStreetMap tiles, ₹0 API cost) to plot 3 pins: **Shop**, **Rider Live**, and **Customer Drop**. Whenever the rider moves, Socket.io pushes `order:location` with updated `distanceKm` and estimated arrival time (`etaMinutes`). |
| **User Profile Picture & Account Panel** | `routes/uploadRoutes.js` (`POST /api/uploads/avatar`), `models/User.js` (`avatarUrl`), `controllers/authController.js` | `components/AccountDrawer.jsx`, `components/Navbar.jsx` | Any logged-in user can upload a profile photo (compressed in browser → Cloudinary `rationwala/avatars` or local `/uploads/` fallback). The photo immediately shows inside the circular Profile Logo in `Navbar` and the slide-over `AccountDrawer` (alongside Past Orders, Profile, OTP-only Password Reset, and Delete Account). |
| **Shop Categories & Search** | `controllers/shopController.js` (`?q=...` global search) | `pages/HomePage.jsx`, `pages/ShopPage.jsx` | Home has a global shop search bar matching shop name, category, area, address, and pincode. Inside each shop, products are organized into **grouped category sections** with category count pills + an instant in-shop product search bar. |
| **Role-Based Shopkeeper Isolation (RBAC)** | `middleware/authMiddleware.js` (`optionalProtect`), `controllers/shopController.js` | `App.jsx` (`CustomerOrGuestOnly`), `components/Navbar.jsx` | Enforced on **both** frontend and backend: shopkeeper accounts are redirected directly to `/shopkeeper`, `GET /api/shops` only ever returns their own shop, and `GET /api/shops/:otherShopId` returns `403 Forbidden`. |
| **Bulk Catalogue Upload (CSV / Excel)** | `routes/productRoutes.js`, `controllers/productController.js` (`POST /api/products/bulk`, `xlsx`) | `pages/ShopkeeperDashboardPage.jsx` | Shopkeepers can download a sample CSV template and upload `.csv`, `.xlsx`, or `.xls` sheets (up to 500 items at once). Rows are validated individually, valid products are inserted with `Product.insertMany`, and skipped rows return clear row-level error messages while single-item add/edit/delete remains intact. |

### 15.2 V2 Live Tracking & Hyperlocal Data Flowchart

```mermaid
flowchart LR
    GPS["Browser Geolocation (Customer / Shopkeeper / Rider)"] --> LocCtx["LocationContext.jsx"]
    LocCtx -->|"GET /api/shops?lat&lng&radiusKm=10..20"| ShopAPI["shopController.js (Haversine Filter)"]
    LocCtx -->|"PATCH /api/auth/location"| AuthAPI["authController.js"]
    LocCtx -->|"Rider watchPosition -> Socket rider:location"| SocketSrv["socket.js (broadcastRiderLocation)"]
    SocketSrv -->|"Saves riderLocation + calculates ETA"| Mongo["MongoDB Atlas (User, Shop, Order)"]
    SocketSrv -->|"Emits order:location (lat, lng, etaMinutes)"| MapUI["LiveTrackingMap.jsx (Leaflet OpenStreetMap)"]
```

### 15.3 New V2 API Endpoints Reference
- `PATCH /api/auth/location` — Syncs `{ lat, lng, syncShop? }` for any logged-in role; broadcasts live rider ETA for active deliveries.
- `PATCH /api/auth/profile` & `PATCH /api/auth/email` — Updates profile details, saved address, avatar URL, and linked email.
- `POST /api/auth/request-otp`, `POST /api/auth/verify-otp` — Email-only 6-digit login OTP flow via `mailer.js` (Brevo HTTPS API, Resend, custom webhook, or Gmail SMTP).
- `POST /api/auth/request-password-otp`, `POST /api/auth/reset-password`, `POST /api/auth/me/password-otp`, `PATCH /api/auth/password` — Public and logged-in OTP-gated password resets.
- `DELETE /api/auth/me` — Permanent account deletion (requires `DELETE` confirmation; cancels active orders and restores bounded `stockQty`).
- `POST /api/uploads/shop-banner` — Uploads compressed storefront banner photo for a shopkeeper (`multipart/form-data`, field `image`).
- `POST /api/uploads/avatar` — Uploads compressed profile picture for any logged-in user (`multipart/form-data`, field `image`).
- `GET /api/shops?q=&lat=&lng=&radiusKm=15` — Global shop search + 10–20 km Haversine filter (returns `distanceKm`, `withinDeliveryRange`, & `etaMinutes`; strictly scoped to owner when called by a shopkeeper).
- `PATCH /api/shops/mine` — Updates shop metadata, `deliveryEnabled`, `deliveryRadiusKm` (`1–20`), and GPS pin.
- `POST /api/products/bulk` — Imports `.csv`, `.xlsx`, or `.xls` product catalogue in bulk (`multipart/form-data`, field `file`, shopkeeper only).
- **Shopkeeper Delivery Range & Deliver ON/OFF (`Shop.deliveryEnabled`, `Shop.deliveryRadiusKm`)**:
  - Every shopkeeper chooses whether to offer home delivery (`Delivering: ON` / `Not Delivering (OFF)`) and sets their exact max delivery range (`1–20 km`, quick presets `2 / 5 / 10 / 15 / 20 km`).
  - `GET /api/shops` annotates each nearby shop with `withinDeliveryRange` (and supports `?deliverableOnly=true`).
  - `ShopPage.jsx` disables adding items with clear `No Delivery` / `Out of Range` badges, and `POST /api/orders` strictly enforces both rules on the server so out-of-range orders can never bypass the UI.
- **Delete Past Orders Safely (`DELETE /api/orders/:orderId`, `Order.hiddenBy`)**:
  - Customers, Shopkeepers, and Delivery Riders can delete any **past** (`delivered` or `cancelled`) order from their own history (active in-progress orders are protected and return `400`).
  - Deleting an order adds the user to `order.hiddenBy` so it immediately disappears from their Orders page, Dashboard, and Profile Side Panel without erasing the other party's receipt/COD ledger. Once every participant on the order deletes it, the document is permanently purged from MongoDB.
- **Dual-Theme Switcher (`ThemeContext.jsx`, `frontend/src/index.css`)**:
  - 1-click toggle in the Navbar (desktop & mobile) and Profile Side Panel → **Settings** switches instantly between **Fresh Express Light** (Blinkit/Zomato style with RationWala's Harvest Forest Green `#1B5E3A`, Saffron Orange `#F58220`, visual category tiles, and Zomato-style storefront banners) and **Editorial Gold Dark** (`#0A0A0B` + `#D4AF37`).
  - Preference persists in `localStorage` (`rw_theme`) and applies via a tiny inline `<head>` script in `index.html` to prevent page-load flicker.
