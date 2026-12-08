# CampusCrew — Database Schema Design (MongoDB / Mongoose)

All Mongoose schemas live inside `backend/src/models/` with `timestamps: true` (`createdAt`, `updatedAt`) and custom `toJSON` transforms that strip internal `__v` and sensitive `passwordHash` fields.

---

## Entity Relationships Overview

```text
User (client) ──1:N──▶ Task ──1:N──▶ Proposal ◀──N:1── User (freelancer)
  │                     │               │
  │                     └──────1:1──────┴──▶ Order ──1:1──▶ Conversation ──1:N──▶ Message
  │                                            │
  └────────────────────1:N──────────────────▶ Review (1:1 per Order)
```

---

## 1. `User` (`backend/src/models/User.js`)
Stores both Clients and Freelancers via the `role` field.

| Field | Type | Constraints / Notes |
|---|---|---|
| `name` | String | Required, 2–100 chars, trimmed |
| `email` | String | Required, `unique: true`, lowercase, indexed |
| `passwordHash` | String | Required, `select: false`, stripped from `toJSON()` |
| `role` | Enum | `'client'` or `'freelancer'`, indexed |
| `collegeName` | String | Student college/university |
| `programEnrolled` | String | Degree/program name |
| `academicYear` | Enum | `''`, `'1st Year'`, `'2nd Year'`, `'3rd Year'`, `'4th Year'`, `'Masters / PG'` |
| `skills` | `[String]` | Array of skill tags |
| `bio` | String | Max 1000 chars |
| `profilePicture` | Object | `{ url, publicId }` (Cloudinary) |
| `portfolio` | `[Object]` | `{ title, category, description }` |
| `rating` | Object | `{ average: Number (0..5), count: Number }` |
| `completedJobs` | Number | Default `0`, incremented when an order completes |

---

## 2. `Task` (`backend/src/models/Task.js`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `title` | String | Required, 6–180 chars |
| `description` | String | Required, 20–4000 chars |
| `category` | Enum | One of 6 CampusCrew categories, indexed |
| `requiredSkills` | `[String]` | Required, non-empty array |
| `budget` | Number | Integer **paise** (`INR`), min `10000` (`₹100`) |
| `deadline` | Date | Required |
| `attachments` | `[Object]` | `{ url, publicId, fileName, fileSize, mimeType }` |
| `clientId` | ObjectId (ref `User`) | Required, indexed |
| `status` | Enum | `'Open'`, `'In Progress'`, `'Submitted'`, `'Completed'`, `'Cancelled'` |
| `proposalCount` | Number | Default `0` |
| `acceptedProposalId` | ObjectId (ref `Proposal`) | Nullable |

**Indexes:** `{ status: 1, category: 1, createdAt: -1 }`, `{ clientId: 1, createdAt: -1 }`, text index on `{ title: 'text', description: 'text' }`.

---

## 3. `Proposal` (`backend/src/models/Proposal.js`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `taskId` | ObjectId (ref `Task`) | Required, indexed |
| `freelancerId` | ObjectId (ref `User`) | Required, indexed |
| `proposedPrice` | Number | Integer **paise** (`INR`), min `10000` (`₹100`) |
| `estimatedDelivery` | Number | Integer days (`1..90`) |
| `coverMessage` | String | Required, 20–2000 chars |
| `status` | Enum | `'Pending'`, `'Accepted'`, `'Rejected'`, default `'Pending'` |

**Unique Index:** `{ taskId: 1, freelancerId: 1 }` (`unique: true`) prevents duplicate bids from the same freelancer on a task at the database level.

---

## 4. `Order` (`backend/src/models/Order.js`)
Created atomically inside a MongoDB transaction when a Proposal is accepted. Stores an **immutable financial snapshot** in integer paise.

| Field | Type | Constraints / Notes |
|---|---|---|
| `taskId` | ObjectId (ref `Task`) | Required, `unique: true` |
| `proposalId` | ObjectId (ref `Proposal`) | Required, `unique: true` |
| `clientId` | ObjectId (ref `User`) | Required, indexed |
| `freelancerId` | ObjectId (ref `User`) | Required, indexed |
| `agreedPrice` | Number | Integer **paise** (e.g., `₹250` = `25000`) |
| `currency` | Enum | `'INR'` |
| `commissionRate` | Number | Snapshot decimal rate (e.g., `0.05` for 5%) |
| `platformCommission` | Number | Integer **paise** (e.g., `1250`) |
| `freelancerEarnings` | Number | Integer **paise** (e.g., `23750`) |
| `paymentStatus` | Enum | `'NOT_REQUIRED'` (MVP), `'PENDING'`, `'PAID'`, `'FAILED'`, `'REFUNDED'` |
| `payoutStatus` | Enum | `'NOT_STARTED'` (MVP), `'PENDING'`, `'PAID'`, `'FAILED'` |
| `paymentProvider` | String | `null` in MVP (future `'razorpay'`) |
| `paymentReference` | String | `null` in MVP |
| `orderStatus` | Enum | `'In Progress'`, `'Submitted'`, `'Completed'` |
| `submittedFiles` | `[Object]` | `{ url, publicId, fileName, fileSize, mimeType }` |
| `deliveryMessage` | String | Freelancer handover message |
| `isReviewed` | Boolean | Default `false` |
| `completedAt` | Date | Nullable |

---

## 5. `Conversation` & `Message`
- **`Conversation` (`backend/src/models/Conversation.js`):** `orderId` (`unique: true`), `taskId`, `participants` (exactly 2 User ObjectIds, indexed `{ participants: 1, lastMessageAt: -1 }`), `lastMessage`, `lastMessageAt`.
- **`Message` (`backend/src/models/Message.js`):** `conversationId` (indexed), `senderId`, `receiverId`, `message`, `attachments`, indexed `{ conversationId: 1, createdAt: 1 }`.

---

## 6. `Review` (`backend/src/models/Review.js`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `orderId` | ObjectId (ref `Order`) | Required, `unique: true` (max 1 review per order) |
| `clientId` | ObjectId (ref `User`) | Required |
| `freelancerId` | ObjectId (ref `User`) | Required, indexed |
| `rating` | Number | Integer `1..5` |
| `comment` | String | Required, 10–1000 chars |
