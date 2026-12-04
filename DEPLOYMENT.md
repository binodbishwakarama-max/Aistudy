# Deployment Guide 🚀

This guide will help you deploy your **MindFlow 2.0** application to the web so anyone can use it. With the MindFlow 2.0 architecture, the app relies on robust cloud infrastructure.

## 🏗️ Architecture Stack
- **Frontend**: React (Vite) -> Deploy on **Vercel**
- **Backend**: Node.js (Express) -> Deploy on **Render** (or Railway/Fly.io)
- **Database / Auth / Vector Store**: **Supabase** (PostgreSQL + pgvector)
- **Background Queue / Cache**: **Upstash** (Serverless Redis)
- **AI Providers**: **Gemini** (Primary) & **Groq** (Fallback)

---

## Part 1: Infrastructure Setup

### 1. Supabase (Database & Auth)
1. Go to [Supabase](https://supabase.com) and create a new project.
2. Under **Project Settings -> Database**, get your `Connection String` (URI).
3. Under **Project Settings -> API**, get your `Project URL` and `anon public` key.
4. Go to **SQL Editor** in Supabase and run the migration scripts in order (see `MIGRATIONS.md`):
    - `setup.sql`
    - `setup_adaptive.sql`
    - `setup_study_sessions.sql`
    - `setup_citations.sql`
    - `server/migrations/2026-12-04-add-user-stats-achievements-and-deck-update-policy.sql` (for existing databases created before this update)
5. Ensure Email Auth is enabled under **Authentication -> Providers**.

### 2. Upstash (Redis Queue) — **Optional**
MindFlow works without Redis. If `REDIS_URL` is missing, AI generation runs synchronously in the API (same result, slightly slower under heavy load).

Only set this up if you want background job queues:

1. Go to [Upstash](https://upstash.com) and create a new Redis database.
2. Select a region close to your backend server (e.g., if Render is in US East, pick US East).
3. Copy the URL that starts with `rediss://...`.
4. Paste it into Render as `REDIS_URL`.

**If you see `getaddrinfo ENOTFOUND *.upstash.io`:** your Upstash database was deleted or recreated. Either:
- Remove `REDIS_URL` from Render and redeploy (sync fallback), **or**
- Create a new Upstash database and update `REDIS_URL` with the new endpoint.

Check status after deploy: `GET /api/health` → `"redis": "connected" | "unavailable" | "disabled"`.

---

## Part 2: Backend Deployment (Render)

1. **Push to GitHub**
   - Make sure your project is pushed to a GitHub repository.

2. **Create Web Service on Render**
   - Go to [render.com](https://render.com) and Sign Up/Login.
   - Click **"New +" -> "Web Service"**.
   - Connect your GitHub repository.

3. **Configure Service**
   - **Name**: `mindflow-api`
   - **Root Directory**: `server`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node index.js`

4. **Environment Variables**
   - Add the following variables:
     - `GEMINI_API_KEY`: *(Google AI Studio Free Tier key — leave Cloud Billing unlinked if staying strictly free)*
     - `GROQ_API_KEY`: *(Groq Free Plan key from `console.groq.com`)*
     - `GEMINI_MODEL`: *(Optional override, default `gemini-3.8-flash` for generation)*
     - `GEMINI_CHAT_MODEL`: *(Optional override, default `gemini-3.5-flash-lite` for chat)*
     - `GEMINI_FALLBACK_MODELS`: *(Optional comma-separated backups, default `gemini-4-hydrogen,gemini-3.5-flash-lite`)*
     - `GEMINI_EMBEDDING_MODEL`: *(Optional override, default `gemini-embedding-001`)*
     - `GEMINI_EMBEDDING_DIMENSIONS`: *(Optional, default `768` matching Supabase `vector(768)`)*
     - `GROQ_MODEL`: *(Optional failover default `openai/gpt-oss-120b`)*
     - `GROQ_CHAT_MODEL`: *(Optional failover chat default `openai/gpt-oss-120b`)*
     - `GROQ_FALLBACK_MODELS`: *(Optional backups, default `openai/gpt-oss-20b,qwen/qwen3.8-27b`; note `qwen/qwen3.8-27b` is currently classified by Groq as a Preview model while the `gpt-oss` models are Production models)*
     - `AI_ALLOW_PAID_MODELS`: *(Keep `false` — fail-closed allowlist blocks paid and unknown/unlisted model IDs so they cannot be selected by accident)*
     - `SUPABASE_URL`: *(Your Supabase Project URL)*
     - `SUPABASE_ANON_KEY`: *(Your Supabase Anon Public Key)*
     - `SUPABASE_SERVICE_ROLE_KEY`: *(Essential for admin auth/DB write actions in the backend)*
     - `REDIS_URL`: *(Optional — Upstash `rediss://` URL. Leave unset for sync AI processing.)*
     - `CORS_ALLOWED_ORIGINS`: *(Optional comma-separated explicit browser origins, e.g. `https://www.mindflowlearn.co.in,https://preview.example.com`)*
     - `PORT`: `3000` 

> [!IMPORTANT]
> **Free-Tier Quotas & Regional Terms**:
> - Google AI Studio Free Tier inputs/outputs may be used to improve Google products and **must not** be served to end-users in the **EEA, UK, or Switzerland** (Paid Tier billing is required there).
> - Free-tier rate limits (`RPM`, `TPM`, `RPD`, `TPD`) on both Google AI Studio and Groq are dynamic and account/project-specific; verify your live project limits in [aistudio.google.com/rate-limit](https://aistudio.google.com/rate-limit) and [console.groq.com/settings/limits](https://console.groq.com/settings/limits).
> - With `AI_ALLOW_PAID_MODELS=false`, unknown or paid-only model IDs are rejected (fail-closed) and `429` quota exhaustion rotates only through verified free-tier backups before returning HTTP `429`.

5. **Deploy**
   - Click **"Create Web Service"**.
   - Once it's live, copy the URL (e.g., `https://mindflow-api.onrender.com`).

---

## Part 3: Frontend Deployment (Vercel)

1. **Deploy on Vercel**
   - Go to [vercel.com](https://vercel.com) and click **"Add New..." -> "Project"**.
   - Import your GitHub repository.

2. **Configure Project**
   - **Framework Preset**: Vite (Should detect automatically)
   - **Root Directory**: Click "Edit" and select `client`.

3. **Environment Variables**
   - Add the following variables:
     - `VITE_API_URL`: **(IMPORTANT: Use the Render Backend URL from Part 2 + `/api`. Example: `https://mindflow-api.onrender.com/api`)**
     - `VITE_SUPABASE_URL`: *(Your Supabase Project URL)*
     - `VITE_SUPABASE_ANON_KEY`: *(Your Supabase Anon Public Key)*

4. **Deploy**
   - Click **"Deploy"**.
   - Once done, Vercel will give you a live URL for your frontend! 🎉

---

## Part 4: Final Configurations

- **Rate Limiting**: The backend has built-in rate limiters (`express-rate-limit`) which expect requests coming through proxies. Render sets `X-Forwarded-For` headers, which Express handles safely.
- **CORS**: Credentialed CORS is restricted to explicit trusted origins (`https://www.mindflowlearn.co.in`, `https://mindflowlearn.co.in`, localhost in dev, plus any exact origins listed in `CORS_ALLOWED_ORIGINS` / `FRONTEND_URL`). If you deploy a Vercel preview or custom domain that needs API access, add its exact origin to `CORS_ALLOWED_ORIGINS`.

## 🎉 You're Done!
Your AI Study Assistant is ready for the world.
1. Push your code.
2. Render builds the backend.
3. Vercel builds the frontend.
4. Share your link! 🚀
