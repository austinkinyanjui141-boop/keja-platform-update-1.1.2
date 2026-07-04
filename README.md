# Keja

Keja is a full-stack Kenyan property marketplace for long-term rentals and short stays. It runs as a React SPA with a Hono API on Cloudflare Workers, D1 for relational data, and R2 for property images.

## Included MVP features

- Tenant, host and admin accounts with PBKDF2 password hashing and opaque HTTP-only sessions
- Lightweight host identity verification with a contact phone number, ID/passport, selfie review and an honest Identity Verified badge
- Instant search plus county, town, estate, category, listing type, price, bedroom, bathroom and amenity filters
- Paginated rental and Airbnb listings with responsive galleries and nearby properties
- Area reviews for water, electricity, security, noise, roads and internet
- Favourites, tenant inquiries, host replies, suspicious-listing reports and saved-search notifications
- Host listing creation, editing, deletion, pausing, rented status and verification resubmission
- Browser-side image compression and multi-image R2 uploads
- Host views, favourites and inquiry statistics
- Admin user suspension, listing verification, fake-listing removal and report handling
- Dark mode, mobile navigation, skeletons, empty states, errors, animations and lazy-loaded routes

Sale listings are represented in the database design but intentionally unavailable in the UI and API. Payments, bookings, maps, messaging, recommendations, mobile apps and push notifications remain future extension points.

## Architecture

```text
src/
  components/       reusable UI and route guards
  hooks/            TanStack Query data hooks
  lib/              API, image and utility functions
  pages/            route-level UI
  providers/        authentication and toast state
worker/
  db/               Drizzle schema
  domain/           Zod business validation
  lib/              authentication and HTTP utilities
  middleware/       authorization
  routes/           Hono REST resources
migrations/         production-safe D1 migrations
seed/               local-only sample data
```

## Run locally

```bash
npm install
npm run db:migrate:local
npm run db:seed:local
```

Start these in separate terminals:

```bash
npm run dev:api
npm run dev
```

Open `http://127.0.0.1:5173`. Do not open `index.html` directly; Vite compiles the TypeScript and React modules.

Local sample accounts:

| Role | Email | Password |
|---|---|---|
| Tenant | `tenant@keja.test` | `Tenant123!` |
| Host | `host@keja.test` | `Host123!` |
| Admin | `admin@keja.test` | `Admin123!` |

The seed file is intentionally outside `migrations/`, so these known accounts can never be created by a production migration.

## Verification

With both local servers running:

```bash
npm run typecheck
npm run test:api
npm run test:browser
npm run build
```

The API test exercises authentication, listing creation, R2 upload, verification, favourites, inquiry, review, reporting and cleanup. The browser test checks public, tenant, host and admin routes for runtime and console errors.

## Deploy to Cloudflare

1. Authenticate with `npx wrangler login`.
2. Create D1 with `npx wrangler d1 create keja-db`.
3. Replace the placeholder `database_id` in `wrangler.toml`.
4. Create R2 with `npx wrangler r2 bucket create keja-images`.
5. Apply only production migrations with `npm run db:migrate:remote`.
6. Add the production amenities with `npm run db:seed:remote`.
7. Run `npm run deploy`.

Vite compiles frontend TypeScript into optimized static assets. Wrangler bundles the TypeScript Worker API and deploys it with the assets, D1 binding and R2 binding.

## GitHub backup and automatic Cloudflare deployment

Keep the complete source project in GitHub. Generated and machine-specific folders such as
`node_modules/`, `dist/`, and `.wrangler/` are excluded by `.gitignore`; dependencies and the
production bundle can always be recreated.

To restore the project on another computer:

```bash
git clone <repository-url>
cd <repository-folder>
npm install
npm run typecheck
npm run build
```

To deploy manually after restoring:

```bash
npx wrangler login
npm run deploy
```

The `migrations/` directory is version-controlled as database history. Do not apply an old
migration to production again. Only apply a new migration when the application genuinely
introduces a new database change.

For deployment on every push, connect the GitHub repository to the existing `keja-platform`
Worker in Cloudflare under **Settings → Builds**. Use the repository root as the root directory,
`npm run build` as the build command, and `npx wrangler deploy` as the deploy command. The
Worker name must continue to match the `name` in `wrangler.toml`.
