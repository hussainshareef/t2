# T2

Think Twice is a personal finance decision app that helps users analyze purchase decisions, save decision history, and manage their financial profile.

## Overview

- React 19 + Vite frontend
- TanStack Router for page routing
- Supabase for auth and database
- Cloudflare Workers-compatible server entry
- Lovable Cloud OAuth for Google sign-in

## Architecture

The app is built as a frontend-first React application with Supabase as the backend service. It uses client-side Supabase access for authenticated queries and a server-side Supabase admin client for trusted operations.

```
Browser / Client
  ├─ React + TanStack Router
  │   ├─ /login
  │   ├─ /app
  │   ├─ /history
  │   └─ /profile
  ├─ Supabase client (anon/public key)
  │   ├─ profiles
  │   └─ decisions
  └─ Lovable Cloud OAuth

Server / Deployment
  ├─ src/server.ts
  ├─ Cloudflare Workers target
  └─ Supabase admin client (service_role key)
```

## Key files

- `package.json` - npm scripts and dependencies
- `vite.config.ts` - Vite configuration and env support
- `wrangler.jsonc` - Cloudflare Workers deployment config
- `src/server.ts` - SSR entry point for the app
- `src/routes/__root.tsx` - root layout and global providers
- `src/routes/login.tsx` - login page
- `src/routes/_authenticated.tsx` - auth guard layout
- `src/routes/_authenticated/app.tsx` - purchase analyzer page
- `src/routes/_authenticated/history.tsx` - decision history page
- `src/routes/_authenticated/profile.tsx` - user profile page
- `src/components/PurchaseAnalyzer.tsx` - main analyzer UI component
- `src/lib/finance.ts` - purchase decision logic and score calculations
- `src/lib/profile.ts` - profile read/write helpers for Supabase
- `src/integrations/supabase/client.ts` - browser Supabase client
- `src/integrations/supabase/client.server.ts` - server-side Supabase admin client
- `src/integrations/supabase/types.ts` - generated Supabase DB types
- `src/integrations/supabase/auth-middleware.ts` - server auth verification
- `src/integrations/lovable/index.ts` - Lovable Cloud auth wrapper
- `src/hooks/use-auth.tsx` - auth state hook
- `supabase/config.toml` - local Supabase project config
- `supabase/migrations/` - database migrations

## Supabase environment variables

Create a `.env.local` file at the repo root with the following values:

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-key>

SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
```

Notes:

- `VITE_` variables are used in client-side code.
- `SUPABASE_SERVICE_ROLE_KEY` is only for server-side use and must not be committed.
- `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` support server-side auth/middleware.

## Local setup

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Create `.env.local` with Supabase keys.
3. Start the app:
   ```powershell
   npm run dev
   ```

## Supabase local development

If you use the Supabase CLI locally:

```powershell
npx supabase start
npx supabase status
```

If you need to apply migrations:

```powershell
npx supabase db reset
```

## What the app does

- `src/routes/_authenticated/app.tsx` saves purchase decisions into `decisions`
- `src/lib/profile.ts` reads/writes the `profiles` table
- `src/routes/_authenticated/history.tsx` shows saved decision history
- `src/hooks/use-auth.tsx` keeps auth state current

## Diagram

The app flow is:

1. User signs in via Lovable Cloud / Supabase OAuth
2. The app loads profile data from Supabase
3. The user enters purchase details in `PurchaseAnalyzer`
4. The app computes a recommendation using `src/lib/finance.ts`
5. On save, the decision is inserted into Supabase `decisions`
6. The `history` page fetches saved decisions for the current user

For a more detailed diagram, see `ARCHITECTURE_DIAGRAM.md`.

## Docker setup (local development)

The project includes a full Docker Compose stack that runs the entire app locally
with a local Supabase instance (PostgreSQL + GoTrue auth + PostgREST API).

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) 4.30+
- Git

### Quick start

```bash
# 1. Copy the Docker environment file
cp .env.docker.example .env

# 2. (Optional) Edit .env to configure Google OAuth
#    Without it, email/password auth works out of the box.

# 3. Launch the stack
docker compose up -d

# 4. Wait for everything to start (first pull takes a few minutes)
docker compose logs -f migrate  # watch migrations apply

# 5. Open the app
open http://localhost:5173

# 6. Sign up with email/password (or Google OAuth if configured)
```

### What gets started

| Service     | Port | Purpose                                          |
| ----------- | ---- | ------------------------------------------------ |
| **App**     | 5173 | T2 frontend (TanStack Start SSR)                 |
| **Gateway** | 8000 | Nginx API gateway (routes to auth/rest)          |
| **Auth**    | 9999 | GoTrue (Supabase auth — email/password + Google) |
| **REST**    | 3000 | PostgREST (REST API for supabase-js)             |
| **Studio**  | 8083 | Supabase Studio (admin UI for your DB)           |
| **DB**      | 5432 | PostgreSQL with Supabase extensions              |

### Useful commands

```bash
# View logs
docker compose logs -f app

# Stop the stack
docker compose down

# Wipe the database and start fresh
docker compose down -v && docker compose up -d

# Open Supabase Studio (manage tables, run SQL)
open http://localhost:8083

# Run a custom SQL query against the local DB
docker compose exec db psql -U postgres -d postgres -c "SELECT * FROM categories;"
```

### Auth modes

**Email / password** (default, no setup needed):

- Go to http://localhost:5173/login
- Click "Create account" and enter email + password
- Works immediately (GoTrue auto-confirms emails in local dev)

**Google OAuth** (optional):

1. Create a Google OAuth 2.0 credential at the [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Add `http://localhost:5173` as an authorized JavaScript origin
3. Add `http://localhost:8000/auth/v1/callback` as an authorized redirect URI
4. Set `GOOGLE_OAUTH_ENABLED=true`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET` in `.env`
