# Homie

**English** · [Tiếng Việt](README.vi.md)

Homie helps people find and compare rental rooms in Ho Chi Minh City. It has a React and TypeScript web app and an Express API on Node.js and TypeScript, with MongoDB Atlas or in-memory sample data.

- [Features](#features) · [Demo](#demo) · [Install and run](#run-locally-on-windows) · [Tests and coverage](#check-test-and-build)
- [API documentation](apps/api/README.md) · [API contract v0.5](docs/API-CONTRACT-v0.5.md) (Vietnamese)
- [CONTRIBUTING.md](CONTRIBUTING.md): Git workflow, commit rules and pull requests

## Features

- Search rooms with a sentence and filters; optionally score and rank them by budget and commute.
- Set up to 3 destinations; view commute times (motorbike, walking, bus, metro) and routes on a map.
- View room details and nearby places (including a "near bus stop" tag).
- Compare 2 to 4 rooms.
- Register, log in, log out and change password.
- Room seekers: save rooms and report a listing.
- Listing providers: post a listing with photos, edit it, mark it rented and remove it.

## Demo

<https://software-engineering-beta-fawn.vercel.app>

[Deploy on Render (Vietnamese)](docs/RENDER.vi.md)

This link currently serves the web app only. **No API is deployed**, so search, accounts and other data features do not work there. Run the project locally to try them.

## Repository structure

```text
.
├── apps/
│   ├── web/                       # React frontend (Vite, strict TypeScript)
│   │   ├── index.html             # Loads Be Vietnam Pro and Material Symbols
│   │   ├── eslint.config.js       # ESLint flat config
│   │   ├── vite.config.ts         # Dev server, @/ alias, /health proxy
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── main.tsx           # Entry point
│   │       ├── app/               # App, router, route paths, providers
│   │       ├── pages/             # One component per route
│   │       ├── features/          # Feature code, each with components and hooks
│   │       │   ├── search/        # Search box, filters, results, AI analysis, compare bar
│   │       │   ├── room-details/  # Room details sections and sidebar
│   │       │   ├── compare/       # Comparison columns, AI summary, saved-room picker
│   │       │   └── map/           # Leaflet map (OpenStreetMap tiles), routes, map dialogs
│   │       ├── components/        # Shared components
│   │       │   ├── ui/            # Button, Chip, Dialog, Toast, ...
│   │       │   ├── layout/        # Header, footer, breadcrumbs, app layout
│   │       │   ├── rooms/         # Room card and prompts
│   │       │   └── destination/   # Destination chip, dialog and notice
│   │       ├── services/          # API client and browser stores
│   │       ├── data/              # Amenity and place lists
│   │       ├── lib/               # Pure logic: scoring, commute, formatters
│   │       ├── hooks/             # Shared React hooks and stores
│   │       ├── types/             # Shared TypeScript types
│   │       └── styles/            # Design tokens and global CSS
│   └── api/                       # Express backend (see apps/api/README.md)
│       ├── src/
│       │   ├── app.ts             # createApp(): Express app without listen
│       │   ├── server.ts          # Bootstrap, graceful shutdown
│       │   ├── container.ts       # Composition root (dependency wiring)
│       │   ├── config/            # Validated environment
│       │   ├── common/            # Errors, validation, logger, helpers
│       │   ├── domain/            # Room, Search, Commute, Evaluation types
│       │   ├── modules/           # Feature modules
│       │   │   ├── searches/      # Search endpoints
│       │   │   ├── places/        # Place suggestions
│       │   │   ├── rooms/         # Room details and compare
│       │   │   ├── scoring/       # Pure scoring logic
│       │   │   ├── commute/       # Commute estimator and service
│       │   │   ├── nlp/           # Query parsers (rules, Gemini)
│       │   │   ├── auth/          # Accounts and sessions
│       │   │   ├── saved-rooms/   # Saved rooms
│       │   │   ├── reports/       # Listing reports
│       │   │   ├── listings/      # Post and edit listings, photo upload
│       │   │   └── scraper/       # Phongtro123 scraper
│       │   ├── infrastructure/    # External systems
│       │   │   ├── repositories/  # Memory and MongoDB repositories
│       │   │   ├── clients/       # Gemini, routing, geocoding
│       │   │   └── db/            # Mongoose schemas, indexes, seeding
│       │   ├── scripts/           # Seed command
│       │   ├── data/seed/         # Sample rooms, places, metro stations
│       │   └── test-utils/        # Helpers for end-to-end tests
│       ├── .env.example           # Environment variable template
│       ├── .prettierignore        # Files Prettier skips
│       ├── README.md              # Run, endpoints, decisions
│       ├── eslint.config.js
│       ├── vitest.config.ts
│       ├── package.json
│       ├── tsconfig.json
│       └── tsconfig.build.json    # Build config without tests
├── .editorconfig                  # Editor settings (LF, 2 spaces)
├── .gitattributes                 # Forces LF line endings
├── .github/                       # CI workflow and pull request template
│   ├── workflows/
│   │   └── ci.yml                 # CI: typecheck, lint, coverage, build, Cypress
│   └── pull_request_template.md   # Pull request template
├── .gitignore
├── .prettierignore                # Files Prettier skips
├── .prettierrc.json               # Prettier settings
├── CONTRIBUTING.md                # Git workflow, commits, pull requests
├── CONTRIBUTING.vi.md             # Same guide in Vietnamese
├── package.json                   # Workspace configuration and scripts
├── package-lock.json              # Dependency versions for both workspaces
├── README.md
└── README.vi.md
```

## Run locally on Windows

Use Node.js 24 LTS (24.22.3 or later in the 24.x series) and npm 11. In PowerShell, open the repository root, where this README and `package.json` are located.

```powershell
node --version
npm.cmd --version
npm.cmd ci
```

From the repository root, start the API in one PowerShell window.

```powershell
npm.cmd run dev:api
```

From the same directory, start the frontend in a second PowerShell window.

```powershell
npm.cmd run dev:web
```

Open [Homie](http://127.0.0.1:5173/). Vite forwards `/api/v1` and `/health` to the backend on port 3000. To run the Atlas demo, set `HOMIE_DEMO_MONGODB_URI` in the Git-ignored `apps/api/.env` and use `npm.cmd run dev:demo` for the API terminal. Set `HOMIE_DEMO_DB_NAME=homie_demo` for the separate PA5 demo database. [Demo database setup](apps/api/README.md#run-the-atlas-demo)

The default setup works without an environment file. The web and API use ports `5173` and `3000`, respectively.

## Maps

The web app draws maps with [Leaflet](https://leafletjs.com/) and react-leaflet on the public OpenStreetMap tiles; routes come from the API (see [Routing service](apps/api/README.md#routing-service-osrm)). react-leaflet 5 is published under the Hippocratic License 2.1; Leaflet is BSD-2-Clause.

The tiles are a shared free service. Follow the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/):

- Keep the "© OpenStreetMap contributors" attribution visible and linked, as the map component does.
- Browsers must send a valid Referer: do not add a `Referrer-Policy` that removes it.
- Only load what the user looks at. No bulk downloading, prefetching or offline copies, and let the browser cache the tiles.
- The service has no availability guarantee. A public deployment with real traffic needs its own or a paid tile provider.

When tiles or a route cannot be loaded, the map still shows the markers and says so.

## Check, test, and build

Run from the repository root.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

`npm.cmd test` runs the unit and API tests (Vitest) of both workspaces. For one workspace, add `--workspace @homie/api` or `--workspace @homie/web`.

### Testing agents

`tools/testing-agents/run.mjs` asks an AI agent to write Vitest tests for each file in `tools/testing-agents/components.json`, runs Vitest and `tsc`, sends failures back (up to 3 rounds) and writes `test-reports/report.md` and `report.json`. It needs the `claude` CLI (default) or `codex` CLI, installed and signed in.

```powershell
npm.cmd run test:agents -- --only concurrency          # one component
npm.cmd run test:agents -- --only concurrency --agent codex --rounds 2
```

The run stops if a selected component already has a `*.agent.test.*` file. Most listed components have one in the repository, so `npm.cmd run test:agents` without `--only` works only after you move or delete those files.

### Coverage & End-to-End (System) Tests

Each test suite and coverage report runs with a single command from the repository root:

| Command | Description | Coverage Output Directory |
|---|---|---|
| `npm.cmd run test:cov` | Unit tests with V8 coverage (`Vitest + @vitest/coverage-v8`) for API and Web | `apps/api/coverage/unit/`<br>`apps/web/coverage/unit/` |
| `npm.cmd run test:e2e` | Cypress E2E system tests (auto-starts API in memory mode and Web; image uploads are stubbed, no Cloudinary keys needed) | Terminal summary |
| `npm.cmd run test:e2e:cov` | Cypress E2E system tests with system coverage (`c8` for API, `Istanbul` for Web) | `apps/api/coverage/system/`<br>`apps/web/coverage/system/` |

Cypress tests are in `apps/web/cypress/e2e/`. `test:e2e` and `test:e2e:cov` start their own servers, so free ports `3000` and `5173` first. To use the Cypress window instead, run `npm.cmd run dev:e2e --workspace @homie/api` (image uploads stubbed) and `npm.cmd run dev:web`, then `npm.cmd run cy:open --workspace @homie/web`.

Format code with `npm.cmd run format`.

Builds go to `apps/web/dist/` and `apps/api/dist/`.

## Team 05

| Student ID | Name |
|---|---|
| 24125028 | Trương Thị Mỹ Duyên |
| 24125080 | Huỳnh Lê Bảo Thi |
| 24125085 | Lê Quốc Vĩ |
| 24125023 | Nguyễn Trọng Văn Viết |
