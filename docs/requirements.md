# CampusCrew — Requirements Specification

## 1. Product Vision
**CampusCrew** (*Students. Skills. Opportunities.*) is a student-to-student freelance marketplace connecting college students who need academic, technical, or creative tasks completed (**Clients**) with peers who have relevant skills and want to earn money and build real-world experience (**Freelancers**).

## 2. User Roles

### Client
- Posts tasks with title, description, category, required skills, budget, deadline, and reference attachments.
- Reviews proposals from student freelancers, compares price/delivery time, and accepts one proposal.
- Collaborates with the hired freelancer via messaging (unlocked after proposal acceptance).
- Reviews submitted deliverables, marks the order complete, and submits a 1–5 star rating and review.

### Freelancer
- Maintains a student-specific public profile (college name, program enrolled, academic year, skills, bio, avatar, average rating, completed projects, work samples).
- Browses and filters open tasks in the Task Marketplace.
- Submits proposals (proposed price, estimated delivery time, cover message) to open tasks.
- Collaborates via messaging on accepted orders, uploads/submits completed work, and tracks active/completed projects.

## 3. Core Business Rules
1. Clients can create and manage their own tasks.
2. Freelancers can browse open tasks.
3. Freelancers cannot submit proposals to their own tasks.
4. A freelancer cannot submit duplicate proposals for the same task.
5. Only the task owner can accept proposals.
6. Only one proposal can be accepted per task (accepting one automatically rejects remaining pending proposals).
7. Accepting a proposal creates an active order/project and transitions task status from `Open` to `In Progress`.
8. Only the assigned freelancer can submit completed work.
9. Only the client can mark the order as `Completed`.
10. Only clients with completed orders can submit reviews (at most one review per order).

> **Security Note:** In the frontend MVP, these rules are enforced in the service layer and UI for realistic prototyping. When the Express + MongoDB backend is implemented, **every rule must be independently enforced on the server** using JWT identity and database checks.

## 4. Mobile-First Responsive Requirements
- Primary target: mobile smartphones (`320px`, `375px`, `390px`, `430px`), scaling cleanly up to tablets (`768px`) and desktops (`1024px`, `1440px`).
- Zero unwanted horizontal overflow on any viewport.
- Minimum `44px × 44px` interactive touch targets for buttons, nav links, and form controls.
- Slide-out navigation drawer on mobile for both public navbar and role dashboards.
- Single-column card layouts on mobile, collapsible filter panels on marketplace pages, full-screen native-style mobile messaging.

## 5. V1 Scope Exclusions
Explicitly out of scope for V1:
- Real payment gateway, escrow, or withdrawals (earnings are demo figures only).
- Admin dashboard, AI chatbot/matching, push notifications, subscriptions, native mobile app, complex analytics.

## 6. Development Phases
- **Phase 1:** Requirements analysis, project structure, React/Vite/Tailwind setup, design system & core primitives.
- **Phase 2:** Landing page, sticky navbar with mobile drawer, footer, responsive layouts.
- **Phase 3:** Authentication (Login, Registration with role selection & conditional freelancer fields, mock auth context).
- **Phase 4:** Client Dashboard & Freelancer Dashboard (stats, sidebars/drawers, task creation).
- **Phase 5:** Task Marketplace (Explore Tasks with search, filters, sorting) & Task Details page.
- **Phase 6:** Proposal Submission & Proposal Management (compare, accept/reject, order creation).
- **Phase 7:** Freelancer Public Profile, Messaging Interface, Work Submission, Ratings & Reviews.
- **Phase 8:** Full QA, error checking, responsive audit (`320px`–`1440px`), performance & documentation updates.
