# CampusCrew Backend

Node.js + Express.js REST API for CampusCrew (*Students. Skills. Opportunities.*).

## Current Status (Phases 2–13 Complete — Ready for Deployment)

Implemented:
- Express app shell (`src/app.js`) & HTTP entrypoint (`src/server.js`) with Helmet, strict CORS allowlist, API & auth rate limiters, and NoSQL/prototype-pollution request sanitization (`src/middleware/sanitize.js`)
- Centralized environment loader (`src/config/env.js`), DB connector (`src/config/db.js`), Cloudinary client (`src/config/cloudinary.js`), and 5% commission config (`src/config/commission.js`)
- All 7 Mongoose schemas with indexes (`src/models/`)
- Real JWT (`HttpOnly` cookie + Bearer fallback) & `bcryptjs` authentication (`src/routes/authRoutes.js`)
- Task Management APIs (`src/routes/taskRoutes.js`)
- Proposal Management APIs (`src/routes/proposalRoutes.js`) + centralized integer-paise `commissionService`
- Order Management APIs (`src/routes/orderRoutes.js`)
- Cloud File Uploads (`src/routes/uploadRoutes.js`, `src/middleware/upload.js`, `src/services/uploadService.js`) with Multer memory storage -> Cloudinary
- Persistent Messaging APIs (`src/routes/messageRoutes.js`) with order-scoped conversation membership enforcement
- Reviews, Ratings & Public Freelancer Profiles (`src/routes/reviewRoutes.js`, `src/routes/freelancerRoutes.js`)
- Idempotent seed script (`src/scripts/seedDemoData.js`, `npm run seed`)
- Vitest/Supertest test suites (`health`, `models`, `security`, `auth`, `tasks`, `proposals`, `orders`, `uploads`, `messages`, `reviews`)

## Local Setup

```bash
cd backend
cp .env.example .env
npm install
npm test
npm run seed   # Optional: seed demo client, freelancers, and starter tasks
npm run dev
```

See `../docs/database.md`, `../docs/api.md`, `../docs/architecture.md`, `../docs/decisions.md`, and `../docs/deployment.md` for full system and deployment specifications.
