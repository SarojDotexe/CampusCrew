# CampusCrew Backend (Reserved)

This directory is reserved for the future **Node.js + Express.js + MongoDB** backend.

## Planned Modules

- `src/config/` — Database connection (`mongoose`), environment configuration, Multer storage
- `src/models/` — Mongoose schemas (`User`, `Task`, `Proposal`, `Order`, `Conversation`, `Message`, `Review`)
- `src/middleware/` — JWT authentication (`authMiddleware`), role-based access control (`requireRole`), error handling
- `src/controllers/` — Business logic enforcing all marketplace rules
- `src/routes/` — Express routers matching `/api/auth`, `/api/tasks`, `/api/proposals`, `/api/orders`, `/api/messages`, `/api/reviews`

See `../docs/database.md`, `../docs/api.md`, and `../docs/architecture.md` for full specifications.
