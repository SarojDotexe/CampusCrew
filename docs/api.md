# CampusCrew — REST API Contract (Future Backend)

Base URL: `/api` (configured via `VITE_API_BASE_URL`, defaulting to `http://localhost:5000/api`)

All protected routes require header:
`Authorization: Bearer <jwt_token>`

---

## 1. Authentication
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new Client or Freelancer; returns `{ user, token }` |
| `POST` | `/api/auth/login` | Public | Authenticate with email & password; returns `{ user, token }` |
| `GET` | `/api/auth/me` | Protected | Return current authenticated user profile |

---

## 2. Tasks
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/tasks` | Public | List tasks with query params (`search`, `category`, `minBudget`, `maxBudget`, `deadline`, `sort`) |
| `GET` | `/api/tasks/:id` | Public | Get full task details + client summary |
| `POST` | `/api/tasks` | Client | Create a new task (supports `multipart/form-data` via Multer for reference files) |
| `PUT` | `/api/tasks/:id` | Task Owner | Update task details or cancel an `Open` task |

---

## 3. Proposals
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/proposals` | Freelancer | Submit proposal (`taskId`, `proposedPrice`, `deliveryDays`, `coverMessage`). Enforces no self-bidding & no duplicates. |
| `GET` | `/api/proposals/:taskId` | Task Owner | List all proposals for a specific task |
| `GET` | `/api/proposals/my` | Freelancer | List all proposals submitted by the logged-in freelancer |
| `PUT` | `/api/proposals/:id/accept` | Task Owner | Accept one proposal, reject others on that task, and create an `Order` |
| `PUT` | `/api/proposals/:id/reject` | Task Owner | Reject a specific proposal |

---

## 4. Orders & Work Submission
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/orders` | Internal / Owner | Created automatically upon proposal acceptance |
| `GET` | `/api/orders/my` | Protected | List orders for current client or freelancer |
| `PUT` | `/api/orders/:id/submit` | Assigned Freelancer | Upload deliverables & delivery message (`status -> Submitted`) |
| `PUT` | `/api/orders/:id/complete` | Order Client | Mark order as `Completed`, update task & freelancer stats |

---

## 5. Messaging
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/messages/conversations` | Protected | List conversations for active/completed orders |
| `GET` | `/api/messages/:conversationId` | Participant | Fetch message history for a conversation |
| `POST` | `/api/messages` | Participant | Send message (`conversationId`, `text`, optional `attachment`) |

---

## 6. Freelancers & Reviews
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/freelancers/:id` | Public | Get public freelancer profile, work samples, and reviews |
| `POST` | `/api/reviews` | Order Client | Submit 1–5 star rating & review for a `Completed` order (once per order) |
