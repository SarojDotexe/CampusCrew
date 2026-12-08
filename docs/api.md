# CampusCrew — REST API Contract (Future Backend)

Base URL: `/api` (configured via `VITE_API_BASE_URL`, defaulting to `http://localhost:5000/api`)

All protected routes require header:
`Authorization: Bearer <jwt_token>`

---

## 1. Authentication (`backend/src/routes/authRoutes.js`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public (Rate-limited) | Register a new Client or Freelancer (`bcryptjs` hash), set `HttpOnly` cookie, return `{ success, user, token }` |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Authenticate with email & password, set `HttpOnly` cookie, return `{ success, user, token }` |
| `POST` | `/api/auth/logout` | Public | Clear `campuscrew_token` `HttpOnly` cookie |
| `GET` | `/api/auth/me` | Protected (`requireAuth`) | Return current authenticated user profile DTO |
| `PATCH` | `/api/auth/profile` | Protected (`requireAuth`) | Update whitelisted profile fields for current user |

---

## 2. Tasks (`backend/src/routes/taskRoutes.js`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/tasks` | Public | List tasks with pagination (`page`, `limit`), `search`, `category`, `status`, `budgetRange`, `deadlineRange`, `sort` |
| `GET` | `/api/tasks/my` | Client (`requireAuth`, `requireRole('client')`) | List all tasks posted by the authenticated client |
| `GET` | `/api/tasks/:id` | Public | Get full task details + client profile summary |
| `POST` | `/api/tasks` | Client (`requireAuth`, `requireRole('client')`) | Create a new task (validates future deadline & budget >= ₹100; stored in integer paise) |
| `PATCH` | `/api/tasks/:id` | Task Owner | Update an `Open` task or set `status: 'Cancelled'` |
| `DELETE` | `/api/tasks/:id` | Task Owner | Delete an `Open` or `Cancelled` task |

---

## 3. Proposals (`backend/src/routes/proposalRoutes.js`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/proposals` | Freelancer (`requireAuth`, `requireRole('freelancer')`) | Submit proposal (`taskId`, `proposedPrice` INR, `estimatedDelivery`, `coverMessage`). Blocks self-bids & duplicates (`409`). |
| `GET` | `/api/proposals/my` | Freelancer | List all proposals submitted by the authenticated freelancer |
| `GET` | `/api/proposals/client` | Client | List all proposals received across the authenticated client's tasks |
| `GET` | `/api/proposals/task/:taskId` | Task Owner | List all proposals for a specific task |
| `PATCH` | `/api/proposals/:id/accept` | Task Owner | Atomically accept one proposal, reject other pending proposals, create `Order` with 5% commission snapshot (`NOT_REQUIRED` / `NOT_STARTED`), and unlock `Conversation` |
| `PATCH` | `/api/proposals/:id/reject` | Task Owner | Reject a pending proposal |

---

## 4. Orders & Commission Estimates (`backend/src/routes/orderRoutes.js`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/orders/my` | Protected (`requireAuth`) | List orders for the current client or freelancer + estimated financial summary (`paymentSupported: false`) |
| `GET` | `/api/orders/:id` | Order Participant | Fetch order details + immutable paise commission snapshot (`403` for non-participants) |
| `PATCH` | `/api/orders/:id/submit` | Assigned Freelancer | Submit delivery message & file URLs (`In Progress -> Submitted`) |
| `PATCH` | `/api/orders/:id/complete` | Order Client | Mark submitted order completed (`Submitted -> Completed`), increment freelancer `completedJobs` |

---

## 5. Messaging (`backend/src/routes/messageRoutes.js`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/messages/conversations` | Protected (`requireAuth`) | List conversations for accepted/completed orders involving current user |
| `POST` | `/api/messages/conversations/order/:orderId` | Order Participant | Retrieve or create conversation tied to an order |
| `GET` | `/api/messages/:conversationId` | Conversation Participant | Fetch chronological message history (`403` for non-members) |
| `POST` | `/api/messages` | Conversation Participant | Send persistent message/attachment; server derives `receiverId` |

---

## 7. Cloud File Uploads (`backend/src/routes/uploadRoutes.js`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/uploads?purpose=tasks\|deliverables\|messages\|avatars` | Protected (`requireAuth`) | Upload up to 5 files (`<= 5 MB` each, `multipart/form-data` field `files`) via Multer memory storage directly to Cloudinary; returns `{ url, publicId, fileName, fileSize, mimeType }`. |

## 6. Freelancers & Reviews (`backend/src/routes/freelancerRoutes.js`, `reviewRoutes.js`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/freelancers` | Public | List featured student freelancers (private email omitted) |
| `GET` | `/api/freelancers/:id` | Public | Get public freelancer profile, work samples, and reviews (private email omitted) |
| `GET` | `/api/reviews/freelancer/:freelancerId` | Public | List all reviews for a freelancer |
| `POST` | `/api/reviews` | Order Client | Submit 1–5 star rating & review for a `Completed` order (one per order; recalculates freelancer average rating) |
