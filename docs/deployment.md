# CampusCrew — Production Deployment Guide & Checklist

This checklist prepares CampusCrew for production hosting with **Vercel** (Frontend), **Render** (Backend API), **MongoDB Atlas M0** (Database), and **Cloudinary** (Cloud File Uploads).

> [!IMPORTANT]
> CampusCrew V1 stores **estimated 5% commission snapshots** (`NOT_REQUIRED` / `NOT_STARTED`). Do not configure live payment gateway secrets (Razorpay/Stripe) yet.

---

## 1. MongoDB Atlas Setup (Database)

1. Create a free **M0** cluster in MongoDB Atlas.
2. Under **Database Access**, create a database user with **Read and write to any database** permissions.
3. Under **Network Access**, add `0.0.0.0/0` (required for Render free-tier dynamic outbound IPs) and keep your connection password strong.
4. Copy the driver connection string:
   ```text
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/campuscrew?retryWrites=true&w=majority
   ```

---

## 2. Cloudinary Setup (File Uploads)

1. Create a free Cloudinary account.
2. From the **Programmable Media Dashboard**, copy:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
3. Keep all three secrets strictly on the backend (`backend/.env` / Render Environment Variables) — never expose them in `frontend/`.

---

## 3. Render Backend Setup (`campuscrew-api`)

A Render Blueprint file is included at the repository root: [`render.yaml`](../render.yaml).

- **Root Directory:** `backend`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`

Configure these **Environment Variables** in Render (reference [`backend/.env.example`](../backend/.env.example)):

| Variable | Value / Example | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | Enables `Secure` + `SameSite=None` cookies & error masking |
| `PORT` | `10000` | Assigned by Render (`env.port` fallback `5000`) |
| `CLIENT_URL` | `https://frontend-sepia-five-22.vercel.app` | Comma-separated CORS allowlist (no trailing slash) |
| `MONGODB_URI` | `mongodb+srv://...` | Atlas connection string from Step 1 |
| `JWT_SECRET` | `<32+ char random secret>` | Required (`>= 16` chars enforced on startup) |
| `JWT_EXPIRES_IN` | `7d` | JWT session expiry |
| `CLOUDINARY_CLOUD_NAME` | `<your_cloud_name>` | From Step 2 |
| `CLOUDINARY_API_KEY` | `<your_api_key>` | From Step 2 |
| `CLOUDINARY_API_SECRET` | `<your_api_secret>` | From Step 2 |
| `PLATFORM_COMMISSION_RATE` | `0.05` | Centralized 5% commission estimate |

### Optional: Seed Initial Demo Student Accounts & Starter Tasks
Once `MONGODB_URI` is configured locally in `backend/.env` (temporarily or via Render Shell):
```bash
cd backend
npm run seed
```
This idempotently seeds:
- `rohan.client@campuscrew.dev` / `Password@123` (`client`)
- `ananya.dev@campuscrew.dev` / `Password@123` (`freelancer`)
- `kabir.design@campuscrew.dev` / `Password@123` (`freelancer`)
- 3 starter `Open` tasks for the marketplace.

---

## 4. Vercel Frontend Setup (`frontend`)

1. Set Vercel **Root Directory** to `frontend` (keep existing build command `npm run build` and output directory `dist`).
2. Confirm [`frontend/vercel.json`](../frontend/vercel.json) is committed so nested React Router routes rewrite cleanly to `/index.html`.
3. Add **Environment Variable** in Vercel Project Settings (reference [`frontend/.env.example`](../frontend/.env.example)):

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://<your-render-service>.onrender.com/api` |

4. Trigger a Vercel redeploy after updating `VITE_API_URL` so Vite embeds the production API base URL.

---

## 5. Post-Deploy Smoke Checks

1. `GET https://<your-render-service>.onrender.com/api/health` -> returns `200 OK` with `"database": "connected"` and `"currency": "INR"`.
2. Open `https://frontend-sepia-five-22.vercel.app/explore` and refresh directly -> verify SPA rewrite returns `200` (no Vercel `404`).
3. Register or sign in on `/login`, post a task with an attachment upload, submit a proposal, accept it, verify order breakdown shows `Agreed Price`, `Est. 5% Platform Fee`, and `Est. Net Earnings` (`NOT_REQUIRED`), exchange a chat message, submit work, complete the order, and post a review.
