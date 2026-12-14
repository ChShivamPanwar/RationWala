# RationWala

A hyperlocal MERN stack delivery platform connecting local shopkeepers, their own delivery riders, and neighborhood customers in areas where Blinkit/Zomato are not available.

## Architecture
- **Frontend:** React 19 + Vite (`frontend/`)
- **Backend:** Node.js + Express (`backend/`)
- **Database:** MongoDB Atlas + Mongoose *(Phase 1)*
- **Real-Time:** Socket.io *(Phase 4)*

## Roles
1. **Customer:** Browse local shops by area/pincode, place COD/online orders, track live delivery status.
2. **Shopkeeper:** Manage shop open/close status, products & stock, incoming orders, and their own delivery riders.
3. **Delivery Man:** Accept assigned deliveries from their shopkeeper and confirm delivery + cash collection.
