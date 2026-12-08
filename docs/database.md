# CampusCrew — Database Schema Design (MongoDB / Mongoose)

This document defines the MongoDB document schemas planned for the Express.js backend. The frontend MVP mock data mirrors these exact entity shapes and field names so migration requires zero structural refactoring.

---

## 1. `User` Collection
Stores both Clients and Freelancers using a role discriminator pattern.

| Field | Type | Required | Notes |
|---|---|---|---|
| `_id` | ObjectId | Yes | Primary key |
| `fullName` | String | Yes | Trimmed full name |
| `email` | String | Yes | Unique, lowercase, indexed |
| `passwordHash` | String | Yes | `bcrypt` hashed password (never returned in API responses) |
| `role` | Enum (`'client'`, `'freelancer'`) | Yes | Immutable role after registration (V1) |
| `avatar` | String | No | Avatar image URL or initials fallback |
| `college` | String | Conditional | Required for freelancers (optional for clients) |
| `program` | String | Conditional | e.g., `B.Tech Computer Science and Engineering` |
| `academicYear` | String | Conditional | e.g., `1st Year`, `2nd Year`, `3rd Year`, `4th Year`, `Masters` |
| `skills` | `[String]` | Conditional | Array of skill tags (e.g., `["React", "Node.js"]`) |
| `bio` | String | No | Short student biography |
| `portfolio` | `[Object]` | No | Freelancer work samples (`{ title, description, category, link }`) |
| `ratingAvg` | Number | Default `0` | Cached average rating (1.0–5.0) |
| `ratingCount` | Number | Default `0` | Total reviews received |
| `completedProjects` | Number | Default `0` | Incremented when an order is marked completed |
| `createdAt` | Date | Auto | Timestamps enabled |

---

## 2. `Task` Collection
Represents a project posted by a Client.

| Field | Type | Required | Notes |
|---|---|---|---|
| `_id` | ObjectId | Yes | Primary key |
| `clientId` | ObjectId (ref `User`) | Yes | Indexed; owner of the task |
| `title` | String | Yes | Concise task title |
| `description` | String | Yes | Detailed requirements |
| `category` | Enum | Yes | One of the 6 marketplace categories |
| `requiredSkills` | `[String]` | Yes | Skills needed |
| `budget` | Number | Yes | Budget in INR (`₹`) or currency unit |
| `deadline` | Date | Yes | Target completion date |
| `attachments` | `[Object]` | No | `{ fileName, fileUrl, fileSize, mimeType }` via Multer |
| `status` | Enum | Default `'Open'` | `'Open'`, `'In Progress'`, `'Submitted'`, `'Completed'`, `'Cancelled'` |
| `proposalCount` | Number | Default `0` | Cached count of submitted proposals |
| `acceptedProposalId` | ObjectId (ref `Proposal`) | No | Set when a proposal is accepted |
| `createdAt` | Date | Auto | Used for newest sorting |

---

## 3. `Proposal` Collection
Represents a Freelancer's bid on a `Task`.

| Field | Type | Required | Notes |
|---|---|---|---|
| `_id` | ObjectId | Yes | Primary key |
| `taskId` | ObjectId (ref `Task`) | Yes | Indexed |
| `freelancerId` | ObjectId (ref `User`) | Yes | Indexed; compound unique index `(taskId, freelancerId)` prevents duplicates |
| `proposedPrice` | Number | Yes | Proposed amount |
| `deliveryDays` | Number | Yes | Estimated delivery time in days |
| `coverMessage` | String | Yes | Pitch from the student freelancer |
| `status` | Enum | Default `'Pending'` | `'Pending'`, `'Accepted'`, `'Rejected'` |
| `createdAt` | Date | Auto | Timestamp |

---

## 4. `Order` Collection
Created automatically when a Client accepts a `Proposal`.

| Field | Type | Required | Notes |
|---|---|---|---|
| `_id` | ObjectId | Yes | Primary key |
| `taskId` | ObjectId (ref `Task`) | Yes | Unique per active/completed task |
| `proposalId` | ObjectId (ref `Proposal`) | Yes | Winning proposal |
| `clientId` | ObjectId (ref `User`) | Yes | Task owner |
| `freelancerId` | ObjectId (ref `User`) | Yes | Assigned student |
| `agreedPrice` | Number | Yes | Copied from `proposal.proposedPrice` |
| `deliveryDays` | Number | Yes | Copied from `proposal.deliveryDays` |
| `status` | Enum | Default `'In Progress'` | `'In Progress'`, `'Submitted'`, `'Completed'` |
| `submission` | Object | No | `{ message, files: [{ fileName, fileUrl }], submittedAt }` |
| `isReviewed` | Boolean | Default `false` | Prevents duplicate reviews |
| `completedAt` | Date | No | Set when client marks complete |
| `createdAt` | Date | Auto | Timestamp |

---

## 5. `Conversation` & `Message` Collections
Messaging is unlocked only after an `Order` exists between `clientId` and `freelancerId`.

### `Conversation`
- `_id`, `orderId` (ref `Order`, unique), `taskId`, `participants: [clientId, freelancerId]`, `lastMessage`, `updatedAt`

### `Message`
- `_id`, `conversationId` (ref `Conversation`, indexed), `senderId` (ref `User`), `text`, `attachment` (`{ fileName, fileUrl }`), `createdAt`

---

## 6. `Review` Collection
Submitted by the Client after an `Order` reaches `Completed`.

| Field | Type | Required | Notes |
|---|---|---|---|
| `_id` | ObjectId | Yes | Primary key |
| `orderId` | ObjectId (ref `Order`) | Yes | Unique index prevents >1 review per order |
| `taskId` | ObjectId (ref `Task`) | Yes | Reference task |
| `clientId` | ObjectId (ref `User`) | Yes | Reviewer |
| `freelancerId` | ObjectId (ref `User`) | Yes | Reviewed student |
| `rating` | Number | Yes | Integer `1` to `5` |
| `comment` | String | Yes | Written feedback |
| `createdAt` | Date | Auto | Timestamp |
