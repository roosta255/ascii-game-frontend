# ASCII Game Frontend – Infrastructure & Environment Guide

This document explains how the frontend is structured, how it is deployed, how the Windows host configuration works, and how local vs production environments behave.

---

# 1. Overview

The ASCII Game frontend is a Vite + React + TypeScript application deployed to Cloudflare Workers (static assets).

It communicates with a backend API that may run:

- Locally inside a DevContainer
- Exposed publicly through a Cloudflare Tunnel
- Or hosted in a remote production environment

The frontend is fully static. All runtime configuration is controlled via environment variables at build time.

---

# 2. Tech Stack

Frontend:
- React
- TypeScript
- Vite
- Cloudflare Workers static assets (hosting), deployed by GitHub Actions

Backend:
- Node API
- Docker DevContainer
- Optional Cloudflare Tunnel

---

# 3. Environment Variables

The frontend uses Vite environment variables.

Important variables:

VITE_API_URL
The base URL (no trailing /api) for the backend API.

Examples:

Local development:
VITE_API_URL=http://localhost:8080

Production (Cloudflare):
VITE_API_URL=https://game-backend-prod.callawayservice.com

Base path (auto-provided by Vite):
import.meta.env.BASE_URL

This controls routing when deployed to Cloudflare Workers (static assets).

---

# 4. Local Development Setup

Prerequisites:
- Docker Desktop running
- VSCode
- DevContainer extension
- Node 18+

Steps:

1. Start Docker Desktop
2. Open the backend project in VSCode
3. Reopen in DevContainer
4. Start backend server inside container
5. Start frontend locally

Frontend commands:

npm install
npm run dev

The frontend runs at:
http://localhost:5173

The backend runs at:
http://localhost:3000

In local mode:
- The frontend talks to localhost

---

# 5. Production Deployment (Cloudflare Workers)

Every push to `main` deploys automatically via `.github/workflows/deploy.yml`:
npm ci -> npm test -> npm run build -> wrangler deploy.

Pull requests run `.github/workflows/pr-validation.yml` (tests, build, and
`wrangler deploy --dry-run`) and never deploy.

Worker config lives in `wrangler.jsonc`. Unknown paths serve index.html
(`not_found_handling: single-page-application`) so deep links like `/hs` and
`/match/123` work on refresh.

One-time setup (repo owner):
1. GitHub repo -> Settings -> Secrets and variables -> Actions, add:
   - CLOUDFLARE_API_TOKEN (create from the "Edit Cloudflare Workers" template,
     scoped to your account and domain zone)
   - CLOUDFLARE_ACCOUNT_ID (Cloudflare dashboard -> Workers & Pages -> right sidebar)
2. The custom domain `game.callawayservice.com` is set in `wrangler.jsonc` under
   `routes` (DNS must be on Cloudflare); it is attached on deploy.
3. Add the site's origin to the backend CORS allowlist.

Manual deploy from a machine with `wrangler login`: `npm run deploy`.
Preview the production build locally: `npm run cf:dev`.

Important:
Environment variables are baked in at build time.
If you change VITE_API_URL, you must rebuild and redeploy.

---

# 6. Windows Host Configuration

When running locally on Windows:

Windows Host
  ↓
Docker Desktop
  ↓
DevContainer
  ↓
Backend API

Key behaviors:

- Locking Windows does NOT stop containers.
- Sleep mode DOES pause Docker and break tunnels.
- If using Cloudflare Tunnel, sleep will disconnect it.

Recommended Power Settings:

Settings → System → Power & Sleep

Set:
- Sleep: Never (if backend must remain online)
- Screen off: Any value is fine

To confirm containers are running:

docker ps

---

# 7. Cloudflare Tunnel (Optional Public Access)

When exposing local backend publicly:

cloudflared tunnel run <tunnel-name>

This provides a public HTTPS URL.

Important notes:

- Tunnel dies if machine sleeps
- Tunnel must be restarted manually if connection drops
- The deployed frontend must use the tunnel URL in VITE_API_URL

---

# 8. Local vs Production Behavior

Local Mode:
- VITE_API_URL points to localhost
- import.meta.env.BASE_URL is '/'
- No subdirectory routing

Production Mode:
- VITE_API_URL points to public backend URL
- BASE_URL is '/'

Common Issue:
If VITE_API_URL is empty in production, the frontend will request:

/api/...

Which returns HTML instead of JSON and causes:

JSON.parse: unexpected character at line 1 column 1

Fix:
Ensure VITE_API_URL is correctly set (see .env.production) before building.

---

# 9. Debugging Checklist

If production fetch fails but local works:

1. Open Network tab
2. Check request URL
3. Confirm it hits backend domain
4. Confirm response Content-Type is application/json
5. Confirm response is not HTML

If HTML is returned, API base is misconfigured.

---

# 10. Deployment Workflow Summary

Local development:
- Run backend in DevContainer
- Run frontend with npm run dev

Production deploy:
- Merge to main; GitHub Actions deploys to Cloudflare Workers
- Verify the site URL

---

# 11. Architecture Summary

Cloudflare Workers (Static Frontend)
        ↓
Public Backend URL (Cloudflare or Hosted API)
        ↓
Game Engine + Generators

The frontend never hosts server logic.
It only fetches JSON from the backend.

---

# 12. Final Notes

- Environment variables are compile-time only in Vite.
- Changing .env requires rebuild.
- Locking Windows is safe.
- Sleeping Windows breaks tunnels.
- Always verify VITE_API_URL in production build.

This document describes the current infrastructure as of the ASCII Game project setup.

