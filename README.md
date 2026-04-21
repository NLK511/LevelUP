# LevelUP

LevelUP is a Next.js + Postgres + Prisma app for tracking employee career growth against a career ladder.

## Implemented MVP
- local sign up and sign in
- optional Microsoft Entra ID sign in
- employee dashboard
- private vs shared evidence
- file uploads with access-controlled download
- manager dashboard for direct reports
- evidence review workflow
- admin ladder management
- admin user assignments
- CSV exports
- Prisma schema, ladder import, and seed scripts
- baseline sanity checks and unit tests

## Stack
- Next.js App Router
- Postgres
- Prisma
- Auth.js / NextAuth

## Setup
1. Copy env file:
   - `cp .env.example .env`
2. Update `DATABASE_URL` and `AUTH_SECRET`
3. Bootstrap dependencies and Prisma:
   - `npm run setup:dev`
4. Import the full 2025 H2 ladder only, if needed:
   - `npm run db:import-ladder`
5. Seed demo data and the full ladder:
   - `npm run db:seed`
6. Start the app:
   - `npm run dev`
7. Run sanity checks and tests:
   - `npm run sanity`
   - `npm run test:run`
   - `npm run test:e2e` (requires seeded data and a runnable app/database)

## Quick start with Docker Compose
If you have Docker installed, you can run Postgres locally with one command.

1. Start Postgres:
   - `docker compose up -d`
2. Copy env file:
   - `cp .env.example .env`
3. Install dependencies:
   - `npm install`
4. Bootstrap dependencies and Prisma:
   - `npm run setup:dev`
5. Optionally import only the full ladder:
   - `npm run db:import-ladder`
6. Seed demo data and the full ladder:
   - `npm run db:seed`
7. Start the app:
   - `npm run dev`
8. Run sanity checks and tests:
   - `npm run sanity`
   - `npm run test:run`
   - `npm run test:e2e` (requires seeded data and a runnable app/database)
9. Open:
   - `http://localhost:3000`

The included `docker-compose.yml` starts Postgres on `localhost:5432` with:
- database: `levelup`
- user: `postgres`
- password: `postgres`

If Prisma client is missing or dependencies were not installed yet, run:
- `npm run setup:dev`

To stop the database:
- `docker compose down`

To stop it and remove local database data:
- `docker compose down -v`

## Ladder import
- source JSON: `docs/data/career-ladder-2025-h2.json`
- import script: `npm run db:import-ladder`
- seed script: `npm run db:seed` also imports the full ladder before creating demo users
- implementation note: because the current schema stores expectations on `level` rather than `path + level`, path-specific levels are imported as path-scoped level names such as `Data Engineer · Engineer II`

## Demo accounts
After seeding:
- admin: `admin@levelup.local` / `admin1234`
- manager: `manager@levelup.local` / `admin1234`
- employee: `employee@levelup.local` / `employee1234`

## File uploads
Allowed types:
- `.png`
- `.jpeg`
- `.pdf`
- `.txt`
- `.xlsx`
- `.csv`

Limit:
- 5 MB per file

Uploaded files are stored locally under `uploads/` in the current implementation.

## Tests and sanity checks
- `npm run sanity` validates critical files, scripts, env example, and schema presence
- `npm run test:run` runs the Vitest unit and integration suite
- `npm run test:e2e` runs Playwright smoke journeys for employee, manager, and admin flows
- current automated coverage includes:
  - progress calculation helpers
  - CSV export helpers
  - file upload validation rules
  - auth config and permission helpers
  - dashboard data loaders
  - server actions
  - CSV export and file download routes
  - critical app structure

## Notes
- manager visibility is limited to direct reports
- private evidence is employee-only, except admins can access it
- validated progress counts shared evidence with latest outcome `VALIDATED`
- employee coverage counts all evidence
- manager coverage counts shared evidence only
