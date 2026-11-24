# @homie/api

Backend of Homie (Express 5, TypeScript strict, ESM). It implements API Contract v0.2 for the four use cases of the two demo flows: **search rooms**, **set destination**, **view room details**, **compare rooms**. The contract is the Google Doc "[Homie - PA4] - API Contract"; a plain-text copy was used for the implementation.

Base path `/api/v1`. JSON only. Money is VND per month, time is minutes, distance is km. Ids are ObjectIds in MongoDB and 24-character hex strings in the API. Dates are ISO 8601.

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
npm.cmd run seed --workspace @homie/api    # MongoDB only: restore the sample data (see Seed data)
```

The API works with **no MongoDB, no Gemini key and no Mapbox token**: `DATA_SOURCE=memory` (the default) starts from the seed data in memory. Copy `.env.example` to `.env` to change settings; the dev, start and seed scripts load it if it exists.

## Environment variables

| Variable              | Default                                       | Meaning                                                              |
| --------------------- | --------------------------------------------- | -------------------------------------------------------------------- |
| `PORT`                | `3000`                                        | Listening port                                                       |
| `HOST`                | `127.0.0.1`                                   | Listening address                                                    |
| `DATA_SOURCE`         | `memory`                                      | `memory` or `mongo`                                                  |
| `MONGODB_URI`         | –                                             | Required when `DATA_SOURCE=mongo` (and for `npm run seed`)           |
| `MONGODB_DB_NAME`     | `homie`                                       | Database name used on the MongoDB server                             |
| `CORS_ORIGIN`         | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins                                      |
| `LOG_LEVEL`           | `info`                                        | pino level (`silent` to mute)                                        |
| `GEMINI_API_KEY`      | –                                             | Enables Gemini for query parsing and the compare explanation         |
| `GEMINI_MODEL`        | `gemini-2.0-flash`                            | Gemini model name                                                    |
| `MAPBOX_TOKEN`        | –                                             | Enables Mapbox geocoding in `/places/suggest`                        |
| `ROUTING_URL`         | –                                             | Base URL of an OSRM server; empty means every commute is an estimate |
| `EXTERNAL_TIMEOUT_MS` | `4000`                                        | Timeout of every external call                                       |

Invalid values stop the server at start with a readable message. Every external service has a fallback: when Gemini, Mapbox or OSRM fail or time out, the call is logged (never with keys or URLs) and the built-in behaviour answers, so these failures never produce a 500.

## Structure

```text
src/
├── app.ts               # createApp(deps): Express app without listen (tests use it)
├── server.ts            # bootstrap: config, data layer, listen, graceful shutdown
├── container.ts         # composition root: wires repositories, clients and services
├── config/              # env.ts: zod-validated environment
├── common/              # errors, error handler, validation, logger, http, text helpers
├── domain/              # Room, Search (saved snapshot), Commute, Evaluation types
├── modules/
│   ├── searches/        # POST/GET /searches, PUT /searches/:id/destinations, search engine
│   ├── places/          # GET /places/suggest
│   ├── rooms/           # GET /rooms/:id, POST /rooms/compare, compare explanation
│   ├── scoring/         # pure: evaluate, near match, labels, reasons
│   ├── commute/         # pure estimator + service (cache, routing client, estimate)
│   └── nlp/             # query parser interface, rule-based and Gemini parsers
├── infrastructure/
│   ├── repositories/    # interfaces, memory/ and mongo/ implementations
│   ├── clients/         # Gemini, routing (OSRM), geocoding (Mapbox / static list)
│   └── db/              # mongoose schemas, indexes, connection and seeding
├── data/seed/           # seed rooms (fixed ObjectIds), cached route, places, metro stations
├── scripts/             # seed.ts: the seed command
└── test-utils/          # test app, fixtures for the contract rules
```

Dependencies point one way: routes → controllers → services → repositories and clients. Controllers only validate input and shape responses; the logic lives in services and in the pure `scoring` and `commute` modules.

## Endpoints

Examples use `curl`. On Windows PowerShell use `curl.exe` and send the JSON from a UTF-8 file (`--data-binary @body.json`) so Vietnamese text is not re-encoded.

### 1. Search rooms: `POST /api/v1/searches` (201)

All fields are optional, but at least one of `query`, `budget` and `filters` is required.

| Field          | Meaning                                                                                                                           |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `query`        | Natural-language text, parsed into budget, districts, amenities and room type (Gemini, rule-based fallback)                       |
| `budget`       | Maximum monthly rent. Wins over a budget in the text. Without any budget there is no price limit                                  |
| `filters`      | `{ districts, minArea, amenities, roomType }`. Each field set here replaces the parsed one. The UI's smart tags go in `amenities` |
| `importance`   | `{ budget, commute, quiet, traffic }`, each `low`, `medium` or `high`. Default `medium` for all four                              |
| `destinations` | Up to 3 places `{ name, address, lat, lng, priority 1-3 }` inside Ho Chi Minh City                                                |
| `analyze`      | Default `false`. `true` scores and ranks the rooms; it needs a budget and at least one destination                                |

```bash
curl -X POST http://127.0.0.1:3000/api/v1/searches -H "Content-Type: application/json" -d '{
  "query": "Phòng dưới 4 triệu gần ĐH Bách Khoa, có máy lạnh",
  "destinations": [{ "name": "ĐH Bách Khoa", "address": "268 Lý Thường Kiệt, Quận 10", "lat": 10.7721, "lng": 106.6604, "priority": 3 }],
  "analyze": true
}'
```

Response `{ searchId, parsed, destinations, analyzed, results: [{ room, commutes, evaluation }], nearMatches: [{ room, commutes, evaluation, overBudget, closerByMinutes }] }`.

- Only `AVAILABLE` rooms that match the budget and the filters are kept.
- Order: without analysis by price ascending; with analysis by `evaluation.total` descending. Ties by price, then room id.
- `evaluation` is `null` when `analyze` is false, when no budget is known, or when there is no destination. `commutes` is `[]` without a destination.
- `nearMatches` is `[]` unless the search is analyzed and has comparable rooms (within budget and matching the same filters). A near match costs more than the budget and at most 115% of it, and its motorbike time is at most 70% of the average of the comparable rooms (priority-weighted with several destinations). `closerByMinutes` is that average minus the room's minutes, rounded. At most 3, largest `closerByMinutes` first.
- `GET /api/v1/searches/:searchId` returns the **saved snapshot** (same order, commutes and scores) without recalculating and without calling routing.

### 2. Set destination

```bash
curl "http://127.0.0.1:3000/api/v1/places/suggest?q=kinh"

curl -X PUT http://127.0.0.1:3000/api/v1/searches/<searchId>/destinations -H "Content-Type: application/json" -d '{
  "destinations": [{ "name": "ĐH Kinh tế TP.HCM", "address": "59C Nguyễn Đình Chiểu, Quận 3", "lat": 10.7835, "lng": 106.695, "priority": 3 }]
}'
```

The list replaces the old one (max 3, empty list allowed) and the new snapshot is saved in the same update. If the search is analyzed, commutes, evaluation and near matches are recalculated. If not, only the commutes are recalculated and the saved rooms keep their order. An empty list clears commutes, evaluation and near matches. A routing failure falls back to estimates.

### 3. View room details: `GET /api/v1/rooms/:roomId?searchId=...`

```bash
curl "http://127.0.0.1:3000/api/v1/rooms/<roomId>?searchId=<searchId>"
```

Returns `{ room, commutes?, evaluation? }`. `room` has the summary fields (`id, title, address, district, price, area, amenities, images` as URL strings sorted by order, `lat, lng, status`) plus `dimensions, roomType, fees, depositMonths, pros, cons, host, source, updatedAt`. Fees: electricity per kWh, water per person per month, internet per room per month, parking per month; `0` is free and `null` is unknown. The internal `trustScore` is never returned.

With `searchId`, `commutes` and `evaluation` come from the saved snapshot. A room that is not in the saved results is calculated with the search destinations. `evaluation` is `null` when the search was not analyzed.

### 4. Compare rooms: `POST /api/v1/rooms/compare`

```bash
curl -X POST http://127.0.0.1:3000/api/v1/rooms/compare -H "Content-Type: application/json" \
  -d '{ "roomIds": ["<roomId>", "<roomId>"], "searchId": "<searchId>" }'
```

Each id must be in the results or near matches of the search. The live room status decides: `AVAILABLE` rooms go to `rooms` (request order, the same room object as in details, with the saved commutes and evaluation); the others go to `unavailableRooms: [{ roomId, reason }]` with `RENTED`, `REMOVED` or `NOT_FOUND`. `summary` is `null` when fewer than 2 rooms are available, otherwise `{ bestOverall, bestPrice, bestCommute, explanation }`. A value that cannot be determined is `null`: `bestOverall` without evaluations, `bestCommute` without a destination, `explanation` without evaluations or without Gemini. Ties go to the room that comes first in `roomIds`.

### Errors

Body `{ "error": { "code", "message" } }`.

| Status | Code                   | When                                                                                                                                                           |
| ------ | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`     | Invalid JSON or body; `query`, `budget` and `filters` all missing; destination without `name`, `lat` or `lng`; bad `importance`; missing `q`; bad compare body |
| 404    | `NOT_FOUND`            | Unknown route, search or room; `REMOVED` room                                                                                                                  |
| 410    | `ROOM_RENTED`          | Details of a `RENTED` room                                                                                                                                     |
| 422    | `UNPROCESSABLE_ENTITY` | More than 3 destinations; destination outside Ho Chi Minh City; fewer than 2 or more than 4, repeated, or not-in-search room ids in a comparison               |
| 422    | `QUERY_NOT_UNDERSTOOD` | No budget, no filter and nothing usable in the text                                                                                                            |
| 500    | `INTERNAL_ERROR`       | Unexpected error (no details are returned)                                                                                                                     |

`GET /health` returns `{ "status": "ok" }`.

## Commute and cache

Each commute has `motorbike { minutes, km, source, fromCache }`, `walking { minutes, source, fromCache }`, `bus { minutes, route, source }` and `metro { available, minutes, station, source }`. Order of lookup: **commuteCache** (`fromCache: true`), then the **routing service** (OSRM, when `ROUTING_URL` is set), then the **estimate** from the straight-line distance (road factor 1.35, motorbike 24 km/h, walking 4.8 km/h, bus 15 km/h + 8 min, metro only when a station is within 1.3 km of both ends). Bus and metro are always estimates; metro `minutes` and `station` are `null` when it is not available.

Only routed answers are saved (upsert by `roomId` + `destinationKey`, no expiry). Estimates are never saved. `source` is `"routing"` only when the routing service answered or its answer was read from the cache.

## Seed data

`createSeedData()` (`src/data/seed`) has fixed ObjectIds: the 12 rooms of the UI prototype (`AVAILABLE`), one `RENTED` and one `REMOVED` room (to try 410 and 404), and one cached route (room 1 to ĐH Bách Khoa); every other room and destination pair is calculated on demand. The memory mode starts from it. `npm run seed` writes it to MongoDB with upserts by fixed id, so running it again restores the same records and never duplicates them. A server started with `DATA_SOURCE=mongo` seeds an empty `rooms` collection by itself. Test fixtures for the contract rules (four in-budget rooms with an air conditioner at 12, 14, 16 and 18 minutes, one without, a 4,400,000 room at 6 minutes, a rented and a removed room, two destinations and a cached and an uncached pair) are in `src/test-utils/fixtures.ts`.

## MongoDB

`DATA_SOURCE=mongo` connects with mongoose to `MONGODB_DB_NAME`. Collections used: `rooms` (location as a GeoJSON point `[lng, lat]`, `trustScore` kept but never returned), `searches` (the request plus the saved snapshot: `analyzed`, `filters`, `results`, `nearMatches` with commutes and evaluation, `createdAt`, `updatedAt`) and `commuteCache`. Indexes: `rooms.location` 2dsphere, `rooms.status + price`, `commuteCache.roomId + destinationKey` unique. Mappers and index definitions are unit-tested; queries against a real MongoDB or Atlas cluster are not covered by the automated tests.

## Decisions on gaps in the contract

- **Empty filter values.** In `filters`, an empty list, a missing value or a blank string means "not set", so the parsed value is used. An empty `filters` object counts as missing for the 400 rule.
- **`analyzed`.** The response and the saved search keep the value of the request. A search with `analyze: true` but no budget or destination is saved as analyzed with `evaluation: null`; adding a destination later (PUT) then produces the evaluation.
- **Response fields.** The response has `searchId, parsed, destinations, analyzed, results, nearMatches`. The effective filters are saved but not returned.
- **No price limit.** A search without any budget keeps every room that matches the filters.
- **Routed times.** With routing, the motorbike and walking minutes come from the routed road distance at 24 km/h and 4.8 km/h.
- **GET snapshot.** Room data (title, status...) is read live, order, commutes and evaluations are the saved ones. A room that no longer exists is left out of the list.
- **Same-station metro.** Metro is unavailable when the room and the destination share the nearest station, as in the prototype.
- **Compare order of checks.** Body (400), number and repeated ids (422), search (404), ids not in the search (422).
- **Several destinations.** The commute score uses the motorbike minutes averaged by priority; the reason says "trung bình" for more than one destination.
- **Destination priority.** `priority` is optional on every destination (`POST /searches` and `PUT /searches/:id/destinations`). A missing priority becomes `1` before anything else happens, so the response, the saved snapshot and the weighted average all use `1`. A value that is not an integer from 1 to 3 is a 400.
- **Kept on purpose.** The near-match rule (15% over budget and 70% of the average time), the speeds and formulas of the estimator from `geo-data.js`, and no separate `tags` field.
