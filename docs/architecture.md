# CampusCrew — Frontend & System Architecture

## 1. Architectural Principles
CampusCrew is built with a **clean separation of concerns** so the React frontend can run standalone during the MVP phase (backed by `localStorage` + realistic mock data) and later switch to a real Node.js + Express + MongoDB backend with minimal UI changes.

```text
UI Pages & Components  ──▶  Custom Hooks / Context  ──▶  Service Layer (src/services/)  ──▶  Axios Client (api.js)  ──▶  Express API  ──▶  MongoDB / Cloudinary
```

### Key Architectural Decisions

1. **Service Layer Abstraction (`src/services/`)**
   - UI components never call `axios` or `localStorage` for business data directly.
   - Instead, pages call service functions (e.g., `taskService.getTasks()`, `proposalService.acceptProposal()`, `uploadService.uploadFiles()`).
   - Each service delegates to the centralized `api.js` Axios instance configured with `VITE_API_URL`, `withCredentials: true` (`HttpOnly` cookie session), an in-memory Bearer token fallback, and a `45s` cold-start timeout.
   - **Why:** Decouples React UI components from HTTP payload formatting, upload serialization, and auth transport details.

2. **Role-Based Routing & Protected Routes**
   - Public routes (`/`, `/explore`, `/tasks/:id`, `/freelancers/:id`, `/login`, `/register`) are accessible to everyone.
   - `/client/*` and `/freelancer/*` routes are wrapped in a `ProtectedRoute` guard that checks authentication state and user `role`.
   - Unauthorized access redirects to `/login` or the user's own role dashboard.

3. **Mobile-First Design System (`tailwind.config.js` + `src/index.css`)**
   - Built mobile-first: default styles target `320px–430px` viewports, progressively enhanced via `sm:`, `md:`, `lg:`, `xl:` breakpoints.
   - Consistent tokens:
     - **Primary:** Deep Navy (`#0F172A` / `navy-900`) and Indigo (`#4F46E5` / `brand-600`)
     - **Neutrals:** Slate/Gray surfaces (`#F8FAFC`, `#FFFFFF`, `#E2E8F0`)
     - **Semantic:** Emerald (success/completed), Amber (pending/rating), Rose (error/rejected), Sky (info/in-progress)
   - Minimum `44px` touch target (`min-h-[44px]`) enforced across buttons, inputs, and interactive controls.

4. **Static Showcase Constants & Commission Transparency (`src/data/mockData.js`)**
   - Static display constants (`CATEGORY_DETAILS`, `DEMO_PLATFORM_STATS`) remain in `src/data/mockData.js` for landing-page presentation, while all users, tasks, proposals, orders, messages, and reviews are served from MongoDB via the Express REST API.
   - Orders display Agreed Price, Estimated 5% Platform Fee, and Estimated Net Earnings clearly labeled as estimates (`paymentStatus: "NOT_REQUIRED"`).

5. **Future Socket.IO Readiness (Messaging)**
   - Messages are grouped by `conversationId` tied to an accepted `orderId`.
   - The `messageService` exposes `getConversations()`, `getMessages(conversationId)`, and `sendMessage()`, mirroring REST + Socket.IO event payloads (`message:send`, `message:receive`) for smooth real-time upgrade later.

6. **Security & Performance Baseline**
   - Public, authentication, client dashboard, and freelancer dashboard routes are loaded via `React.lazy()` and `<Suspense>` in `src/App.jsx`, keeping the initial landing page bundle lightweight on mobile networks.
   - CSS overflow containment uses `overflow-x: clip` rather than `overflow-x: hidden` on `html, body` so `position: sticky` headers and sidebars function reliably across all browsers.
   - Backend API security enforces Helmet headers, strict CORS allowlists with `credentials: true`, API & auth rate limiters, recursive NoSQL/prototype-pollution sanitization (`sanitizeRequestInput`), Zod schema validation with `http:`/`https:`-only attachment URLs, `HttpOnly` JWT cookies + in-memory Bearer fallback, and startup secret validation.
