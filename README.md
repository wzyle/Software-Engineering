# Homie

**English** · [Tiếng Việt](README.vi.md)

Homie helps people find and compare rental rooms in Ho Chi Minh City. The PA4 web scaffold has a React and TypeScript frontend and an Express API on Node.js and TypeScript. The web app uses the API for room search, destination updates, details and comparison. The API reads Atlas for the PA4 demo and supports an in-memory mode for local development. [API documentation](apps/api/README.md)

Working on the code? Read [CONTRIBUTING.md](CONTRIBUTING.md) for the Git workflow, commit rules and pull request process.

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
│       │   │   └── nlp/           # Query parsers (rules, Gemini)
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
│   │   └── ci.yml                 # CI: typecheck, lint, test, build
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

Open [Homie](http://127.0.0.1:5173/). Vite forwards `/api/v1` and `/health` to the backend on port 3000. To run the Atlas demo, set `HOMIE_DEMO_MONGODB_URI` in the Git-ignored `apps/api/.env` and use `npm.cmd run dev:demo` for the API terminal. This targets `homie`. [Demo database setup](apps/api/README.md#run-the-atlas-demo)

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

### Coverage & End-to-End (System) Tests

Each test suite and coverage report runs with a single command from the repository root:

| Command | Description | Coverage Output Directory |
|---|---|---|
| `npm.cmd run test:cov` | Unit tests with V8 coverage (`Vitest + @vitest/coverage-v8`) for API and Web | `apps/api/coverage/unit/`<br>`apps/web/coverage/unit/` |
| `npm.cmd run test:e2e` | Cypress E2E system tests (auto-starts API in memory mode and Web; image uploads are stubbed, no Cloudinary keys needed) | Terminal summary |
| `npm.cmd run test:e2e:cov` | Cypress E2E system tests with system coverage (`c8` for API, `Istanbul` for Web) | `apps/api/coverage/system/`<br>`apps/web/coverage/system/` |

Format code with `npm.cmd run format`.

Builds go to `apps/web/dist/` and `apps/api/dist/`.

## Team 05

| Student ID | Name |
|---|---|
| 24125028 | Trương Thị Mỹ Duyên |
| 24125080 | Huỳnh Lê Bảo Thi |
| 24125085 | Lê Quốc Vĩ |
| 24125023 | Nguyễn Trọng Văn Viết |
