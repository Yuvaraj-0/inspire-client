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

See [TechVStore Seller web app](SELLER_PWA.md) for installation, Web Push configuration and phone checks.

## TechVStore deployment

Use one Vercel deployment for `https://techvstore.vercel.app`. Run
`npm run build:storefront` with `VITE_BASE_URL` set to the Render API origin,
then deploy `dist-storefront/` to the existing `inspire-storefronts` project.
It serves the landing page, `/s/:slug`, `/dashboard`, and `/super-admin`.
Set both `CLIENT_BASE_URL` and `PUBLIC_STOREFRONT_URL` on Render to the
platform origin. The Google OAuth provider callback stays on the API.
Verified seller domains serve only their mapped storefront.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local client at `http://localhost:8080` |
| `npm run typecheck` | Check application and Vite configuration types |
| `npm test` | Run Vitest |
| `npm run build:storefront` | Write the shared Vercel site to `dist-storefront/` |
| `npm run build` | Build the legacy shop and local dashboard in `dist/` |
| `npm run preview` | Serve the production build locally |

The API defaults to `http://localhost:3001`. Test the production browser
journeys with a dedicated build and disposable MongoDB as described in
[the release runbook](../server/RELEASE.md). When deploying this repository
independently, the runbook lives in the companion server repository.
