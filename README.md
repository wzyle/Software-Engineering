# Homie

**English** · [Tiếng Việt](README.vi.md)

Homie helps people find and compare rental rooms in Ho Chi Minh City. The PA4 web scaffold has a React and TypeScript frontend and an Express API on Node.js and TypeScript. The web app is a UI-only port of the Homie design (home, search results, room details, compare) running on mock data behind service interfaces. The API implements search, destination, room details and compare (see [apps/api/README.md](apps/api/README.md)); connecting the web app to it is planned for a later step.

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
│   │       │   └── map/           # Illustrative SVG map and map dialogs
│   │       ├── components/        # Shared components
│   │       │   ├── ui/            # Button, Chip, Dialog, Toast, ...
│   │       │   ├── layout/        # Header, footer, breadcrumbs, app layout
│   │       │   ├── rooms/         # Room card and prompts
│   │       │   └── destination/   # Destination chip, dialog and notice
│   │       ├── services/          # API client and mock services behind interfaces
│   │       ├── data/              # Mock HCMC rooms, places and map geometry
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

Open [http://localhost:5173](http://localhost:5173) to see the Homie home page. The web app does not call the API yet; the Vite development proxy still forwards `/health`. You can open [http://localhost:3000/health](http://localhost:3000/health) directly and expect HTTP 200 with `{"status":"ok"}`.

The default setup works without an environment file. The web and API use ports `5173` and `3000`, respectively.

## Check and build

Run from the repository root.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Format code with `npm.cmd run format`.

Builds go to `apps/web/dist/` and `apps/api/dist/`.

## Team 05

| Student ID | Name |
|---|---|
| 24125028 | Trương Thị Mỹ Duyên |
| 24125080 | Huỳnh Lê Bảo Thi |
| 24125085 | Lê Quốc Vĩ |
| 24125023 | Nguyễn Trọng Văn Viết |
