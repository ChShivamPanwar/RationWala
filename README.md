# RationWala

A hyperlocal **MERN stack** delivery platform connecting local shopkeepers, their own delivery riders, and neighborhood customers in towns and areas where Blinkit/Zomato are unavailable.

## Features
- **Customer Storefront (`/`, `/shops/:shopId`, `/cart`, `/orders`):**
  - Search nearby shops by 6-digit pincode, area/mohalla, and open status
  - Single-shop cart rule (each shop uses its own delivery man)
  - Landmark-first Cash on Delivery (COD) checkout & server-calculated bills
  - Live 5-step order progress tracker & 4-digit delivery OTP
- **Shopkeeper Dashboard (`/shopkeeper`):**
  - Create shop profile & toggle Open/Closed in 1 tap
  - Add/edit/delete products, upload product photos (`multer`), and 1-tap `In Stock / Out of Stock` toggle
  - Create & manage your own delivery riders (bound strictly to your shop)
  - Instant real-time new-order alerts with chime (`Socket.io`), order acceptance, rider dispatch, and COD cash ledger
- **Delivery Rider Panel (`/delivery`):**
  - 1-tap `Available / Offline` status toggle
  - Instant assignment chime alerts, click-to-call customer, landmark directions, and 4-digit OTP + COD cash confirmation

## Tech Stack
- **Frontend:** React 19, Vite 6, Tailwind CSS v4, React Router, Axios, Socket.io Client, Lucide Icons
- **Backend:** Node.js, Express 5, Socket.io, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `multer`
- **Database:** MongoDB Atlas

## Run Locally
1. Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` and `JWT_SECRET`.
2. Install dependencies & run both dev servers:
   ```powershell
   npm --prefix backend install
   npm --prefix frontend install
   ```
   Terminal 1: `npm run dev:backend` (port `5000`)
   Terminal 2: `npm run dev:frontend` (port `5173`)

## Run Unified Production Mode
```powershell
npm run build
npm start
```
Express serves the built React app (`frontend/dist`), API (`/api/*`), uploads (`/uploads/*`), and Socket.io on a single port (`PORT`, default `5000`).

## Documentation
See [docs/RATIONWALA_HANDBOOK.md](docs/RATIONWALA_HANDBOOK.md) for the complete system design, study notes, and phase-by-phase architecture charts.
