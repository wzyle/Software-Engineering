# Homie

**English** · [Tiếng Việt](README.vi.md)

Homie helps people find and compare rental rooms in Ho Chi Minh City. The PA4 web scaffold has a React and TypeScript frontend and an Express API on Node.js and TypeScript. The current page checks the API connection. MongoDB Atlas integration and the two PA4 demo flows are planned for a later step.

## Repository structure

```text
.
├── apps/
│   ├── web/                  # React frontend
│   │   ├── index.html
│   │   ├── src/
│   │   │   ├── main.tsx      # Page and API connection check
│   │   │   └── styles.css
│   │   ├── vite.config.ts   # Development server and /health proxy
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── api/                  # Express backend
│       ├── src/
│       │   └── server.ts     # GET /health
│       ├── package.json
│       └── tsconfig.json
├── .gitignore
├── package.json             # Workspace configuration and scripts
├── package-lock.json        # Dependency versions for both workspaces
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

Open [http://localhost:5173](http://localhost:5173). The page should show **Homie PA4** and **Đã kết nối với API.** The browser calls `/health` through the Vite development proxy. You can also open [http://localhost:3000/health](http://localhost:3000/health) directly and expect HTTP 200 with `{"status":"ok"}`.

The default setup works without an environment file. If the page cannot connect, check that the API terminal is running and reload the page. The web and API use ports `5173` and `3000`, respectively.

## Check and build

Run from the repository root.

```powershell
npm.cmd run typecheck
npm.cmd run build
```

Builds go to `apps/web/dist/` and `apps/api/dist/`.

## Team 05

| Student ID | Name |
|---|---|
| 24125028 | Trương Thị Mỹ Duyên |
| 24125080 | Huỳnh Lê Bảo Thi |
| 24125085 | Lê Quốc Vĩ |
| 24125023 | Nguyễn Trọng Văn Viết |
