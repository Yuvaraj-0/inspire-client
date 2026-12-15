# Inspire storefront and seller dashboard

Use Node 24 or newer and npm. From this directory, install with `npm ci`. Copy
`.env.example` to `.env.local` on first setup and set `VITE_BASE_URL` to the
Express origin. Vite embeds this public setting in the client bundle. Keep
credentials on the API host.

The platform console is at `/super-admin`. Operators use the separate
server-side role bootstrap described in `server/OPERATIONS.md`. The normal
seller dashboard and legacy shop administration keep their original URLs.
The client CI build uses an example HTTPS API domain. Rebuild for the exact
approved host before deployment.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local client at `http://localhost:8080` |
| `npm run typecheck` | Check application and Vite configuration types |
| `npm test` | Run Vitest |
| `npm run build` | Write the production site to `dist/` |
| `npm run preview` | Serve the production build locally |

The API defaults to `http://localhost:3001`. Test the production browser
journeys with a dedicated build and disposable MongoDB as described in
[the release runbook](../server/RELEASE.md). When deploying this repository
independently, the runbook lives in the companion server repository.
