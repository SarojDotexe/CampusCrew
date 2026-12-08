# CampusCrew — Frontend & System Architecture

## 1. Architectural Principles
CampusCrew is built with a **clean separation of concerns** so the React frontend can run standalone during the MVP phase (backed by `localStorage` + realistic mock data) and later switch to a real Node.js + Express + MongoDB backend with minimal UI changes.

```text
UI Pages & Components  ──▶  Custom Hooks / Context  ──▶  Service Layer (src/services/)  ──▶  Mock Store (localStorage)
                                                                                          └─▶ [Future] Axios HTTP Client ──▶ Express API
```

### Key Architectural Decisions

1. **Service Layer Abstraction (`src/services/`)**
   - UI components never manipulate `localStorage` directly or embed business rules.
   - Instead, pages call service functions (e.g., `taskService.getTasks()`, `proposalService.acceptProposal()`).
   - Each service uses a centralized `api.js` Axios instance (configured with base URL, JSON headers, and JWT Bearer interceptor) and currently delegates to a mock repository while preserving async Promise-based signatures (`async/await`).
   - **Why:** Switching from mock mode to the Express backend only requires swapping the implementation inside `src/services/` without rewriting React components.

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

4. **Centralized Mock Data Seed (`src/data/`)**
   - Realistic student profiles, tasks across all 6 categories, proposals, orders, messages, and reviews are defined in `src/data/`.
   - On first load, `localStorage` is seeded with a versioned key (`campuscrew_db_v1`) so user actions (creating tasks, submitting proposals, accepting offers, sending messages, submitting reviews) persist across page refreshes.

5. **Future Socket.IO Readiness (Messaging)**
   - Messages are grouped by `conversationId` tied to an accepted `orderId`.
   - The `messageService` exposes `getConversations()`, `getMessages(conversationId)`, and `sendMessage()`, mirroring REST + Socket.IO event payloads (`message:send`, `message:receive`) for smooth real-time upgrade later.

6. **Performance & Code Splitting**
   - Public, authentication, client dashboard, and freelancer dashboard routes are loaded via `React.lazy()` and `<Suspense>` in `src/App.jsx`, keeping the initial landing page bundle lightweight on mobile networks.
   - CSS overflow containment uses `overflow-x: clip` rather than `overflow-x: hidden` on `html, body` so `position: sticky` headers and sidebars function reliably across all browsers.
