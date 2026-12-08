# CampusCrew — Architectural Decisions Log

This document records key engineering decisions made during the transition from frontend MVP to a production full-stack marketplace.

---

## ADR-001: Separate `app.js` from `server.js` (Phase 2)
- **Decision:** Export the configured Express `app` from `backend/src/app.js` and keep `app.listen(...)` inside `backend/src/server.js`.
- **Why:** Allows `Supertest` to test HTTP endpoints, middleware, CORS, and validation directly in memory without binding a TCP port or causing port-collision flakiness during automated test runs.

## ADR-002: Enable `app.set('trust proxy', 1)` (Phase 2)
- **Decision:** Configure Express to trust the first upstream reverse proxy.
- **Why:** Cloud hosts like Render sit behind TLS reverse proxies. Without `trust proxy`, `express-rate-limit` sees the proxy's internal IP for every user instead of the client's real IP, and `Secure` cookies cannot reliably detect HTTPS.

## ADR-003: Strict `CORS` Allowlist + `credentials: true` (Phase 2)
- **Decision:** Validate the request `Origin` against a comma-separated `CLIENT_URL` allowlist (`http://localhost:5173`, `https://frontend-sepia-five-22.vercel.app`) instead of wildcard `*`.
- **Why:** Wildcard `Access-Control-Allow-Origin: *` is incompatible with `credentials: true` (cookies) and unnecessarily opens the API to arbitrary web origins.

## ADR-004: Centralized Commission Config & Integer Paise Math (Phase 2 / 7)
- **Decision:** Keep the 5% commission rate (`0.05`) in `backend/src/config/commission.js` (backed by `PLATFORM_COMMISSION_RATE`), and store all order monetary amounts in integer paise (`INR`).
- **Why:** Prevents floating-point rounding bugs (e.g., `₹12.50` stored cleanly as `1250` paise) and allows changing the platform fee in the future without altering historical order snapshots.

## ADR-005: `frontend/vercel.json` SPA Rewrite (Phase 2)
- **Decision:** Add `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` in `frontend/vercel.json`.
- **Why:** CampusCrew uses client-side React Router (`BrowserRouter`). Without a catch-all rewrite on Vercel, refreshing nested URLs like `/explore` or `/client/dashboard` hits Vercel's static file server and returns HTTP `404`.

## ADR-006: Dual `HttpOnly` Cookie + Bearer Token Strategy (Phase 4)
- **Decision:** `POST /api/auth/login` and `/api/auth/register` set an `HttpOnly` cookie (`campuscrew_token`, `SameSite=None; Secure` in production) and return a JWT token, while `requireAuth` accepts either the cookie or an `Authorization: Bearer` header.
- **Why:** Vercel (`frontend-sepia-five-22.vercel.app`) and Render (`*.onrender.com`) are different root domains. Strict mobile browsers (like Safari ITP) can block cross-site cookies; supporting in-memory Bearer tokens alongside `HttpOnly` cookies ensures authentication works reliably everywhere without storing secrets in `localStorage`.

## ADR-007: Mass-Assignment Prevention via Zod Transform Whitelisting (Phase 4)
- **Decision:** `updateProfileSchema` explicitly constructs an output object from permitted profile fields (`name`, `collegeName`, `programEnrolled`, `academicYear`, `skills`, `bio`).
- **Why:** Prevents malicious clients from passing `{ "role": "freelancer", "completedJobs": 50 }` into `PATCH /api/auth/profile`.

## ADR-008: Escaped Regex Search & `/my` Route Ordering (Phase 5)
- **Decision:** Escape regex metacharacters (`escapeRegex`) on `GET /api/tasks?search=` queries, and declare `GET /api/tasks/my` before `GET /api/tasks/:id`.
- **Why:** Escaping user input prevents Regex Denial-of-Service (ReDoS) attacks on MongoDB; declaring `/my` before `/:id` prevents Express from matching `"my"` as a task ObjectId parameter.

## ADR-009: Atomic Task Lock + MongoDB Transaction on Proposal Acceptance (Phase 6)
- **Decision:** `proposalService.acceptProposal()` wraps state transitions in a Mongoose transaction (on replica sets like Atlas M0) **and** uses `Task.findOneAndUpdate({ _id, status: 'Open', acceptedProposalId: null }, ...)`.
- **Why:** Prevents race conditions when two accept requests arrive concurrently—only one request can atomically flip the task from `Open` to `In Progress`, ensuring at most one `Order` and one `Conversation` are ever created per task.

## ADR-010: Strict Order State Machine & Tamper-Resistant DTOs (Phase 7)
- **Decision:** Enforce `In Progress -> Submitted -> Completed` via atomic `Order.findOneAndUpdate({ _id, orderStatus }, ...)` checks and strip any monetary/payment fields in `submitWorkSchema`.
- **Why:** Prevents skipping work submission, prevents double-incrementing `freelancer.completedJobs` on double clicks, and guarantees frontend payloads cannot alter server-computed `agreedPrice`, `platformCommission`, `freelancerEarnings`, or `paymentStatus`.

## ADR-011: Multer Memory Storage -> Cloudinary Stream (Phase 8)
- **Decision:** Buffer uploaded files in RAM (`multer.memoryStorage()`, capped at `5 MB` × `5` files) and stream directly to Cloudinary instead of writing to local disk.
- **Why:** Free-tier hosts like Render use ephemeral filesystems that wipe local uploads on sleep/redeploy. Streaming from memory keeps the server stateless, blocks oversized/executable files (including `.html`/`.svg`), and keeps Cloudinary API secrets strictly on the backend.

## ADR-012: Server-Derived `receiverId` & Order-Scoped Conversations (Phase 9)
- **Decision:** Conversations require an existing `Order`, every read/write checks `participants` membership, and `sendMessage` derives `receiverId` from the other participant in MongoDB rather than trusting request body fields.
- **Why:** Prevents users from messaging arbitrary students without an accepted proposal/order or spoofing message recipients.

## ADR-013: Atomic `isReviewed` Claim & Public Profile Privacy (Phase 10)
- **Decision:** `reviewService.submitReview` claims the order via `Order.findOneAndUpdate({ _id, orderStatus: 'Completed', isReviewed: false }, { $set: { isReviewed: true } })`, and `toPublicFreelancerDTO` strips private `email` from public `/api/freelancers/*` responses.
- **Why:** Prevents duplicate reviews under concurrent clicks and protects student email privacy on public profile endpoints.

## ADR-014: Frontend–Backend Integration, In-Memory JWT, & Estimated Commission UI (Phase 11)
- **Decision:** Replaced `mockDb` `localStorage` calls across all `frontend/src/services/*.js` modules with live Express API calls through `api.js` (`VITE_API_URL`, `withCredentials: true`, `45s` timeout), stored fallback JWTs strictly in JS memory (`setAuthToken` / `getAuthToken`), created `uploadService.js` for `FormData` Cloudinary uploads, and displayed Agreed Price, Estimated 5% Platform Fee, and Estimated Net Earnings labeled as estimates (`NOT_REQUIRED`).
- **Why:** Keeps auth credentials out of `localStorage` against XSS, accommodates Render free-tier cold starts cleanly, streams files cleanly via backend Multer-to-Cloudinary, and gives students transparent fee expectations before payment gateways are enabled.

## ADR-015: Request Sanitization, HTTP(S) URL Whitelisting & Legacy Mock Cleanup (Phase 12)
- **Decision:** Added `sanitizeRequestInput` middleware (`backend/src/middleware/sanitize.js`) to strip `$`-prefixed operators, dotted keys, and prototype-pollution keys (`__proto__`, `constructor`, `prototype`) from `req.body`, `req.query`, and `req.params`; extracted shared `httpUrlSchema` / `attachmentMetadataSchema` (`backend/src/validators/commonSchemas.js`) restricting attachment URLs across tasks, orders, and messages to `http:` / `https:`; enforced `JWT_SECRET` length at server startup; and deleted unused `frontend/src/services/mockDb.js`.
- **Why:** Eliminates NoSQL operator injection, prototype pollution, `javascript:` / `data:` URI XSS vectors, and stale prototype storage paths across both client and server layers.

## ADR-016: Render Blueprint & Idempotent Seed Script (Phase 13)
- **Decision:** Added a root `render.yaml` Blueprint for `campuscrew-api` (`rootDir: backend`, `/api/health`, `PLATFORM_COMMISSION_RATE=0.05`, generated `JWT_SECRET`, `sync: false` secrets) and an idempotent `backend/src/scripts/seedDemoData.js` CLI script (`npm run seed`) matching the seeded accounts in `LoginPage.jsx`.
- **Why:** Makes Render Web Service provisioning reproducible, keeps production secrets out of version control, and lets the user populate starter student accounts and open tasks in one safe command without overwriting existing MongoDB records.
