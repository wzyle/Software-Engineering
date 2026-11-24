# @homie/api

Backend of Homie (Express 5, TypeScript strict, ESM). It implements the four use cases of the two demo flows: **search rooms**, **set destination**, **view room details**, **compare rooms**. The contract is `API-CONTRACT.md` (Google Doc "[Homie - PA4] - API Contract"). Base path: `/api/v1`. Errors always have the body `{ "error": { "code", "message" } }`.

## Run

Use Node.js 24 and npm 11. From the repository root:

```powershell
npm.cmd ci
npm.cmd run dev:api        # tsx watch, http://127.0.0.1:3000
npm.cmd test               # vitest + supertest (whole repo); or: npm.cmd test --workspace @homie/api
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build          # emits apps/api/dist, tests excluded (tsconfig.build.json)
npm.cmd run start --workspace @homie/api   # run the build
```

The API works with **no MongoDB, no Gemini key and no Mapbox token**: `DATA_SOURCE=memory` (the default) serves the 12 sample rooms from memory. Copy `.env.example` to `.env` to change settings; the dev and start scripts load it if it exists.

## Environment variables

| Variable              | Default                                       | Meaning                                                      |
| --------------------- | --------------------------------------------- | ------------------------------------------------------------ |
| `PORT`                | `3000`                                        | Listening port                                               |
| `HOST`                | `127.0.0.1`                                   | Listening address                                            |
| `DATA_SOURCE`         | `memory`                                      | `memory` or `mongo`                                          |
| `MONGODB_URI`         | –                                             | Required when `DATA_SOURCE=mongo`                            |
| `MONGODB_DB_NAME`     | `homie`                                       | Database name used on the MongoDB server                     |
| `CORS_ORIGIN`         | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins                              |
| `LOG_LEVEL`           | `info`                                        | pino level (`silent` to mute)                                |
| `GEMINI_API_KEY`      | –                                             | Enables Gemini for query parsing and the compare explanation |
| `GEMINI_MODEL`        | `gemini-2.0-flash`                            | Gemini model name                                            |
| `MAPBOX_TOKEN`        | –                                             | Enables Mapbox geocoding in `/places/suggest`                |
| `ROUTING_URL`         | –                                             | Base URL of an OSRM server; empty means estimates only       |
| `EXTERNAL_TIMEOUT_MS` | `4000`                                        | Timeout of every external call                               |

Invalid values stop the server at start with a readable message. Every external service has a fallback: when Gemini, Mapbox or OSRM fail or time out, the call is logged (never with keys or URLs) and the built-in behaviour answers, so these failures never produce a 500.

## Structure

```text
src/
├── app.ts               # createApp(deps): Express app without listen (tests use it)
├── server.ts            # bootstrap: config, data layer, listen, graceful shutdown
├── container.ts         # composition root: wires repositories, clients and services
├── config/              # env.ts: zod-validated environment
├── common/              # errors, error handler, validation, logger, http, text helpers
├── domain/              # Room, Search, Commute, Evaluation types
├── modules/
│   ├── searches/        # POST/GET /searches, PUT /searches/:id/destinations
│   ├── places/          # GET /places/suggest
│   ├── rooms/           # GET /rooms/:id, POST /rooms/compare, compare explanation
│   ├── scoring/         # pure: evaluate, near match, labels, reasons
│   ├── commute/         # pure estimator + service (routing client + cache)
│   └── nlp/             # query parser interface, rule-based and Gemini parsers
├── infrastructure/
│   ├── repositories/    # interfaces, memory/ and mongo/ implementations
│   ├── clients/         # Gemini, routing (OSRM), geocoding (Mapbox / static list)
│   └── db/              # mongoose schemas, indexes, connection and seeding
├── data/seed/           # 12 sample rooms, places and metro stations
└── test-utils/          # test app wired with in-memory repositories
```

Dependencies point one way: routes → controllers → services → repositories and clients. Controllers only validate input and shape responses; the logic lives in services and in the pure `scoring` and `commute` modules.

## Endpoints

Examples use `curl`. On Windows PowerShell use `curl.exe` and send the JSON from a UTF-8 file (`--data-binary @body.json`) so Vietnamese text is not re-encoded.

### 1. Search rooms: `POST /api/v1/searches` (201)

```bash
curl -X POST http://127.0.0.1:3000/api/v1/searches -H "Content-Type: application/json" -d '{
  "query": "Phòng dưới 4 triệu gần ĐH Bách Khoa, có máy lạnh",
  "budget": 4000000,
  "importance": { "budget": "medium", "commute": "medium", "quiet": "medium", "traffic": "medium" },
  "destinations": [{ "name": "ĐH Bách Khoa", "address": "268 Lý Thường Kiệt, Quận 10", "lat": 10.7721, "lng": 106.6604, "priority": 3 }]
}'
```

Returns `{ searchId, parsed, destinations, results: [{ room, commutes, evaluation }], nearMatches: [{ room, commutes, evaluation, overBudget, closerByMinutes }] }`. `GET /api/v1/searches/:searchId` returns the same body. Without destinations there are no commutes and the commute criterion is skipped.

### 2. Set destination

```bash
curl "http://127.0.0.1:3000/api/v1/places/suggest?q=kinh"

curl -X PUT http://127.0.0.1:3000/api/v1/searches/<searchId>/destinations -H "Content-Type: application/json" -d '{
  "destinations": [{ "name": "ĐH Kinh tế TP.HCM", "address": "59C Nguyễn Đình Chiểu, Quận 3", "lat": 10.7835, "lng": 106.695, "priority": 3 }]
}'
```

The list replaces the old one (max 3, all inside Ho Chi Minh City, empty list removes all) and the response is the recalculated search body.

### 3. View room details: `GET /api/v1/rooms/:roomId?searchId=...`

```bash
curl "http://127.0.0.1:3000/api/v1/rooms/4?searchId=<searchId>"
```

`commutes` and `evaluation` are present only with a `searchId`. A room that does not exist or is `REMOVED` returns 404.

### 4. Compare rooms: `POST /api/v1/rooms/compare`

```bash
curl -X POST http://127.0.0.1:3000/api/v1/rooms/compare -H "Content-Type: application/json" \
  -d '{ "roomIds": ["4", "1", "10"], "searchId": "<searchId>" }'
```

Returns `{ rooms: [{ room, commutes, evaluation }], summary: { bestOverall, bestPrice, bestCommute, explanation } }`.

### Errors

| Status                     | When                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 400 `VALIDATION_ERROR`     | Invalid JSON or body, missing `name`/`lat`/`lng`, bad `importance`, missing `q`                                                  |
| 404 `NOT_FOUND`            | Unknown route, `searchId` or room; `REMOVED` room                                                                                |
| 422 `UNPROCESSABLE_ENTITY` | More than 3 destinations, destination outside Ho Chi Minh City, fewer than 2 or more than 4 (or duplicate) rooms in a comparison |

`GET /health` returns `{ "status": "ok" }`.

## Decisions on gaps in the contract

- **Budget.** The `budget` field of the request is authoritative. `parsed.budget` is what the query text said and is informational. Results are available rooms with price up to the budget; rooms up to 15% above it can only appear in `nearMatches` (max 3, see `near()` in `scoring.js`).
- **Query filters.** Districts (any of), amenities (all of) and room type from the parsed query are hard filters.
- **Several destinations.** The commute score uses the average motorbike minutes weighted by priority. The reason text says "trung bình" for more than one destination.
- **Metro.** When `metro.available` is false, `minutes` and `station` are `null`. The prototype also treats "same nearest station at both ends" as unavailable.
- **Limits.** More than 3 destinations and destinations outside Ho Chi Minh City are 422 on `POST /searches` as well as on `PUT`.
- **Routing.** With `ROUTING_URL` set, the motorbike leg uses the routed road distance at 24 km/h and `source: "routing"`; walking, bus and metro stay estimates. Only routed answers are cached in `commuteCache` (with an extra `motorbikeKm` field).
- **Compare.** `bestCommute` is `null` when the search has no destination. `searchId` is required. Unknown `searchId` is 404 on details and compare.
- **Ranking ties.** Equal totals are ordered by price, then by room id, so memory and Mongo give the same order.

## MongoDB

`DATA_SOURCE=mongo` connects with mongoose, creates the contract indexes (`rooms.location` 2dsphere, `rooms.status + price`, `commuteCache.roomId + destinationKey` unique) and seeds the 12 sample rooms when the `rooms` collection is empty. Mappers and index definitions are unit-tested; queries against a real MongoDB or Atlas cluster are not covered by the automated tests.
