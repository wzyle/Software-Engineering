# @homie/api

Backend of Homie (Express 5, TypeScript strict, ESM): room search, destinations, room details, comparison, nearby places, accounts, saved rooms, listing reports, and listing management with photo upload. [API contract v0.5](../../docs/API-CONTRACT-v0.5.md) · [Project README](../../README.md)

Base path `/api/v1`. Requests and responses use JSON. Image uploads use multipart. Money is VND per month, time is minutes, distance is km. Ids are ObjectIds in MongoDB and 24-character hex strings in the API. Dates are ISO 8601.

## Run

Use Node.js 24.22.3 or newer within major version 24, with npm 11. Run these commands from the repository root.

```powershell
npm.cmd ci
npm.cmd run dev:api        # tsx watch, http://127.0.0.1:3000
npm.cmd test               # vitest + supertest (whole repo); or: npm.cmd test --workspace @homie/api
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build          # emits apps/api/dist, tests excluded (tsconfig.build.json)
npm.cmd run start --workspace @homie/api   # run the build
npm.cmd run seed --workspace @homie/api    # restore the seed data for the configured database
```

The API works with **no MongoDB, no Gemini key and no Mapbox token**: `DATA_SOURCE=memory` (the default) starts from the seed data in memory. Copy `.env.example` to `.env` to change settings; the dev, start and seed scripts load it if it exists.

## PA5 accounts and nearby places (HM-47)

[Contract v0.5](../../docs/API-CONTRACT-v0.5.md) covers registration, email and password login, logout and password changes. The web keeps the opaque Bearer token in session storage for up to 24 hours. Reloading the same tab restores the session. Password changes revoke all sessions. A guest saving a room can authenticate in place and resume the save. Room seekers can open their saved rooms from the main navigation.

The existing Atlas cluster uses `homie` for development (`DATA_SOURCE=mongo`, `MONGODB_URI`, `MONGODB_DB_NAME=homie`), `homie_test` for tests (`MONGODB_TEST_URI`) and `homie_demo` for demos. Keep all URIs in the ignored API environment. The existing startup path initializes indexes on `users`, `sessions` and `savedRooms` as well as the PA4 collections. A memory fallback loses accounts when the API restarts. Check `/health` before using persistent data.

`GET /api/v1/rooms/:roomId/nearby` returns `{radiusMeters,items}`. Each item includes an OSM id, name, category (`supermarket`, `gym`, `food` or `bus_stop`) and straight-line distance in meters. The API returns up to three named places per category within 1 km (bus stops: within 300 m, unnamed ones are called "Trạm xe buýt"; the room page shows them as a "near bus stop" tag), caches successful results for one hour and returns `503 NEARBY_UNAVAILABLE` on service failure. Set `OVERPASS_URL` to an Overpass interpreter URL or `off` to disable external calls. The default public endpoint retries once via https://maps.vk.com/osm/tools/overpass/api/interpreter when the first lookup fails or returns incomplete data. Both receive the query bounds. With failover, the primary gets 5 s and the backup gets the remainder of a 13.5 s budget including queue time. A single endpoint keeps its 9.5 s timeout. Set `OVERPASS_FALLBACK_URL=off` to prevent that retry or supply another interpreter URL. Custom primary endpoints have no fallback unless explicitly configured. Check API logs for "Overpass lookup failed" (backup flag and sanitized reason) or "Nearby places disabled by OVERPASS_URL". The web loads these results separately from the room. A `RENTED` room answers 410 and an unknown or `REMOVED` one 404.

## Run the Atlas demo

Set `HOMIE_DEMO_MONGODB_URI` (Atlas user `homie_demo`, `mongodb+srv://`) in the Git-ignored `apps/api/.env`. From the repository root, run the API and web in separate terminals.

```powershell
npm.cmd run dev:demo
npm.cmd run dev:web
```

For PA5, set `HOMIE_DEMO_DB_NAME=homie_demo` explicitly. Leaving it empty selects the legacy `homie` database. **Check which data you are on:** [/health](http://127.0.0.1:3000/health) returns `dataSource`. If the connection string is missing or Atlas cannot be reached, the API logs `MONGODB IS NOT IN USE` with the reason and serves the in-memory sample data.

Open [Homie](http://127.0.0.1:5173/). The Vite dev server proxies `/api/v1` to the API on port 3000.

For production builds, route `/api/v1` to the API at the same origin, or set the public `VITE_API_ORIGIN` at web build time and configure API CORS. Include the web build's `/demo-rooms/` assets. The API reads `packages/geo-data/catalog.json` at start, so deploy it with the same folder layout.

## Gemini

With `GEMINI_API_KEY` set, Gemini reads search sentences and writes the comparison explanation; without it, or when a call fails or the quota is used up, the rule-based parser answers and the explanation is `null`. With `LOG_LEVEL=debug`, each parsed query logs `parser` (`gemini` or `rules`) and `ms`.

```powershell
npm.cmd run gemini:models --workspace @homie/api   # models your key can use, with a JSON check
npm.cmd run check:queries --workspace @homie/api   # the agreed sentences through Gemini
```

## Environment variables

UC2.14 uses `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` on the API server. Use the upload and listing requests in [API contract v0.5](../../docs/API-CONTRACT-v0.5.md). Uploads require a listing-provider session. Pending upload references expire after 24 hours. MongoDB must support transactions so publishing a room and attaching its uploads can succeed together.

| Variable                         | Default                                       | Meaning                                                                                                                                                                                  |
| -------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                           | `3000`                                        | Listening port                                                                                                                                                                           |
| `HOST`                           | `127.0.0.1`                                   | Listening address                                                                                                                                                                        |
| `DATA_SOURCE`                    | `memory`                                      | `memory` or `mongo`                                                                                                                                                                      |
| `MONGODB_URI`                    | –                                             | Needed for `DATA_SOURCE=mongo` and `npm run seed`                                                                                                                                        |
| `HOMIE_DEMO_MONGODB_URI`         | –                                             | Atlas connection string of `homie_demo` for `dev:demo`                                                                                                                                   |
| `HOMIE_DEMO_DB_NAME`             | `homie`                                       | `homie`, `homie_demo` or `homie_demo_preview`                                                                                                                                            |
| `HOMIE_DEMO_PREVIEW_MONGODB_URI` | –                                             | For the preview database (falls back to `MONGODB_URI`)                                                                                                                                   |
| `MONGODB_TEST_URI`               | –                                             | For `test:mongo`, which always uses `homie_test` (falls back to `MONGODB_URI`)                                                                                                           |
| `MONGODB_DB_NAME`                | `homie`                                       | Database name used on the MongoDB server                                                                                                                                                 |
| `CORS_ORIGIN`                    | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins                                                                                                                                                          |
| `LOG_LEVEL`                      | `info`                                        | pino level (`silent` to mute)                                                                                                                                                            |
| `GEMINI_API_KEY`                 | –                                             | Enables Gemini for query parsing and the compare explanation                                                                                                                             |
| `GEMINI_MODEL`                   | `gemini-3.5-flash-lite`                       | Gemini model name                                                                                                                                                                        |
| `GEMINI_TIMEOUT_MS`              | `12000`                                       | Timeout of a Gemini call (one retry after a server error or dropped connection)                                                                                                          |
| `MAPBOX_TOKEN`                   | –                                             | Enables Mapbox geocoding in `/places/suggest`                                                                                                                                            |
| `NOMINATIM_URL`                  | `https://nominatim.openstreetmap.org`         | Place search for `external=true`; `off` uses the catalogue only. Follow its [usage policy](https://operations.osmfoundation.org/policies/nominatim/): 1 request/s, no search-as-you-type |
| `ROUTING_URL`                    | –                                             | Base URL of an OSRM server. With an empty value, cache misses use estimated times.                                                                                                       |
| `EXTERNAL_TIMEOUT_MS`            | `4000`                                        | Timeout of every external call                                                                                                                                                           |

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
│   ├── nlp/             # query parser interface, rule-based and Gemini parsers
│   ├── auth/            # /auth/*
│   ├── saved-rooms/     # /me/saved-rooms
│   ├── reports/         # POST /rooms/:id/reports
│   ├── listings/        # /listings, /me/listings/:id, /uploads
│   └── scraper/         # Phongtro123 scraper (npm run scrape)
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
| `query`        | Natural-language text, parsed into price bounds, districts, amenities, room type, minimum area and catalogue places               |
| `priceRange`   | `{ min, max }` in VND, both optional and inclusive. `budget` wins over `max`                                                      |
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
- Order: without analysis by price ascending; with analysis by `evaluation.total` descending. Ties by price, then room id. Rooms with a `trustScore` below 60 (lowered by reports) go after the others.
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

### Route to one destination: `GET /api/v1/rooms/:roomId/route?lat=&lng=&mode=`

For drawing the way on a map. `mode` is `motorbike`, `walking` or `metro`; all three parameters are required.

```bash
curl "http://127.0.0.1:3000/api/v1/rooms/<roomId>/route?lat=10.7721&lng=106.6604&mode=motorbike"
```

Returns `{ distanceKm, minutes, source, geometry }`, with `geometry` as a list of `[lat, lng]` pairs. `minutes` follows the commute speeds (not the duration OSRM reports). When routing is not configured or fails, the answer is still 200: `source` is `"estimate"`, `geometry` is the straight line between the two points and `distanceKm` is 1.35 times that line. Nothing is cached. 400 for a bad query, 404 for an unknown or `REMOVED` room, 410 for a `RENTED` room, 422 for a destination outside Ho Chi Minh City.

With `mode=metro` the answer is always an estimate and also has `legs`: walk, train, walk, each `{ type, from: { name, lat, lng }, to, minutes, geometry }` (`to.name` of the last leg is `null`). `minutes` equals the Metro minutes of the commute for the same room and destination, and the legs add up to it; the train leg includes the 5 minute wait. A walk is drawn along the foot route only when that route is at most 2.5 times the straight line, otherwise as a straight line. A pair without a Metro trip answers 422 `METRO_NOT_AVAILABLE`.

### Accounts (`/api/v1/auth`)

Protected endpoints take `Authorization: Bearer <accessToken>`. A missing or expired token answers 401 `UNAUTHENTICATED`, the wrong role 403 `FORBIDDEN`.

| Endpoint               | Body and answer                                                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/register`  | `{ fullName, email, password, passwordConfirmation, role }`. 201 session `{ accessToken, expiresAt, user }`. 409 `EMAIL_IN_USE`                |
| `POST /auth/login`     | `{ email, password }`. 200 session. 401 `INVALID_CREDENTIALS`                                                                                  |
| `POST /auth/logout`    | 204                                                                                                                                            |
| `PATCH /auth/password` | `{ currentPassword, newPassword, passwordConfirmation }`. New: 8+ characters with a letter and a digit, not the old one. 204, all sessions end |

### Saved rooms (`ROOM_SEEKER`, Bearer)

| Endpoint                         | Answer                                                                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `GET /me/saved-rooms`            | 200 `{ items: [{ roomId, title, status, savedAt, price, district, area, thumbnail }] }`, newest first, rented and removed too |
| `PUT /me/saved-rooms/:roomId`    | 204. 410 `ROOM_RENTED`, 404 for an unknown or removed room                                                                    |
| `DELETE /me/saved-rooms/:roomId` | 204, also when it was not saved                                                                                               |

### Report a listing (`ROOM_SEEKER`, Bearer)

`POST /rooms/:roomId/reports` with `{ reason }` (1 to 500 characters after trimming). 201 `{ reportId }`; the room loses 1 trust point. 409 `DUPLICATE_REPORT` (one report per user and room), 429 `REPORT_LIMIT` (5 reports per user in 24 hours), 410 rented, 404 unknown or removed.

### Listings and photo upload (`LISTING_PROVIDER`, Bearer)

| Endpoint                   | Body and answer                                                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /uploads`            | `multipart/form-data` with one `file` (JPEG, PNG or WebP, at most 5 MiB). 201 `{ url, publicId }`. 413 or 415 for a bad file                  |
| `POST /listings`           | `ListingInput` with at least one uploaded image. 201 `{ room }`. 422 `LOCATION_UNRESOLVED` when the address cannot be placed and no pin given |
| `GET /me/listings`         | 200 `{ items: [{ id, title, address, price, status }] }`, own listings except removed ones                                                    |
| `DELETE /listings/:roomId` | 204 (status becomes `REMOVED`; repeating it is fine). 404 for another owner's or an unknown room                                              |
| `GET /me/listings/:roomId` | 200 `{ room, images: [{ url, publicId }] }`, the data of the edit form                                                                        |
| `PATCH /listings/:roomId`  | Any part of `ListingInput`, or `status` `AVAILABLE`/`RENTED`. 200 `{ room }`                                                                  |

On `PATCH`, `fees` is merged key by key (`null` means unknown), and `location: null` removes the pin and places the room from its address again. `host`, `images`, `amenities` and `rules` replace the stored value. Another owner's room, a removed or an unknown one answers 404. Fields and limits: [Contract v0.5](../../docs/API-CONTRACT-v0.5.md).

### Errors

Body `{ "error": { "code", "message" } }`.

| Status | Code                   | When                                                                                                                                                           |
| ------ | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`     | Invalid JSON or body; `query`, `budget` and `filters` all missing; destination without `name`, `lat` or `lng`; bad `importance`; missing `q`; bad compare body |
| 404    | `NOT_FOUND`            | Unknown route, search or room; `REMOVED` room                                                                                                                  |
| 410    | `ROOM_RENTED`          | Details of a `RENTED` room                                                                                                                                     |
| 422    | `UNPROCESSABLE_ENTITY` | More than 3 destinations; destination outside Ho Chi Minh City; fewer than 2 or more than 4, repeated, or not-in-search room ids in a comparison               |
| 422    | `QUERY_NOT_UNDERSTOOD` | No price, no filter and no known place in the request or the text                                                                                              |
| 500    | `INTERNAL_ERROR`       | Unexpected error (no details are returned)                                                                                                                     |
| 503    | `NEARBY_UNAVAILABLE`   | The nearby places service failed or is `off`                                                                                                                   |

Account, saved room, report and upload codes are listed with their endpoints above.

`GET /health` returns `{ "status": "ok" }`.

## Commute and cache

Each commute has `motorbike { minutes, km, source, fromCache }`, `walking { minutes, source, fromCache }`, `bus { minutes, route, source }` and `metro { available, minutes, station, source }`. `source` is `"routing"` only when the routing service answered or its answer was read from the cache. Order of lookup: **commuteCache** (`fromCache: true`), then the **routing service** (when `ROUTING_URL` is set), then the **estimate**.

| Value     | Routed                                                             | Estimate (routing not available)                     |
| --------- | ------------------------------------------------------------------ | ---------------------------------------------------- |
| Motorbike | road distance at 24 km/h, at least 3 minutes (not OSRM's car time) | 1.35 x straight line, same speed and minimum         |
| Walking   | foot distance at 4.8 km/h, at least 3 minutes                      | 1.35 x straight line at 4.8 km/h, at least 3 minutes |
| Bus       | never                                                              | 1.35 x straight line at 15 km/h + 8 minutes          |
| Metro     | never as a whole (see below)                                       | walk + 5 minutes of waiting + ride                   |

**Metro** is offered when one of the 14 Line 1 stations of `packages/geo-data/catalog.json` is within 1.3 km (straight line) of the room and another one of the destination. The two walks are **always estimated** (1.35 x straight line at 4.8 km/h, no minimum), so the commute and the route endpoint give the same minutes. The ride adds the straight hops between neighbouring stations in line order at 40 km/h, plus 0.5 minute per station passed through (about 34 minutes end to end). These numbers are assumptions, not the operator's timetable; they are in `METRO_ASSUMPTIONS` in `src/modules/commute/metro.ts`. Metro and bus always have `source: "estimate"`, and are recalculated on every new calculation. `GET` of a saved search returns the snapshot unchanged.

**Cache.** A pair is saved (upsert by `roomId` + `destinationKey`, no expiry) only when both its motorbike and its walking distance were routed. Estimates and route shapes are never saved. Entries saved by an earlier version took walking from the road distance; clear them with `--clear-commute-cache` (see below).

## Routing service (OSRM)

Without `ROUTING_URL` no routing request is made and every time is an estimate. To use routed times, set in `apps/api/.env`:

| Variable                  | Meaning                                                                      |
| ------------------------- | ---------------------------------------------------------------------------- |
| `ROUTING_URL`             | OSRM server for road routes                                                  |
| `ROUTING_FOOT_URL`        | OSRM server with the foot profile; empty means `ROUTING_URL`                 |
| `ROUTING_MIN_INTERVAL_MS` | Smallest gap between requests, default 1000. Use 0 only with your own server |

The path is always `/route/v1/driving/` or `/table/v1/driving/`: the base URL selects the profile. If `ROUTING_FOOT_URL` is empty and `ROUTING_URL` is a car server, "walking" follows car roads although it is labelled as routed, so set both.

**Public service of FOSSGIS** (routing.openstreetmap.de). `https://routing.openstreetmap.de/routed-car` (road) and `https://routing.openstreetmap.de/routed-foot` (foot) answered both `route` and `table` requests on 29/11/2026. The excerpt of its [usage policy](https://routing.openstreetmap.de/about.html) says: at most **one request per second**, no scraping and no heavy usage, a valid User-Agent (and Referer where it applies), attribution with a ["fix the map" link](https://www.openstreetmap.org/fixthemap). It promises no availability. The full policy (in German, on fossgis.de) could not be read automatically; read it before relying on the service. The demo server `router.project-osrm.org` has no separate foot profile documented here; its [wiki page](https://github.com/Project-OSRM/osrm-backend/wiki/Api-usage-policy) forbids excessive use. Foot routes can detour widely where the map data lacks a crossing: from Ga Đại học Quốc gia to UIT (0.5 km apart) the foot service answered 9.2 km.

**How Homie stays within it.** One search sends at most **two `table` requests**: one for the road, one for walking. A request holds at most 100 coordinates, so with many rooms only the 97 to 99 uncached rooms nearest to a destination are routed (a table of 100 coordinates has not been tried on the public service); the others show labelled estimates until a later search routes them. Requests go one at a time, `ROUTING_MIN_INTERVAL_MS` apart. A table has a 12 second timeout and waits at most 12 seconds for its turn; a route uses `EXTERNAL_TIMEOUT_MS` and waits at most 10 seconds. A failed, refused (429) or late request gives estimates; the search itself never fails. A first routed search of 3 rooms took about 11 seconds. This suits a demo, not real traffic.

## Seed data

Memory mode, `npm run seed` and the first start on an empty demo database all use the same seed (`createSeedData`): **114 rooms** and one cached route (room 1 to ĐH Bách Khoa). The rooms are the 12 prototype rooms and the 100 rooms of the expanded catalog (112 available), plus one rented and one removed room (for the 410 and 404 answers). Ids are fixed. On `homie`, MongoDB startup loads this seed when the rooms collection is empty. Startup on `homie_test` creates the collections and indexes, and the HM-29 fixtures (not this seed) are loaded through the seed command.

`npm run seed` on a demo database **replaces** the seeded rooms by id, so manual edits to them are lost. To only add missing rooms, use `--demo-expanded` below.

In Atlas, open **Data Explorer → homie-pa4 → homie → rooms → Documents** to browse the demo rooms. Use `{ "images.0": { "$exists": true } }` to find rooms with images. Each of the 12 available demo rooms has its own illustrative photograph. The seed maps room IDs to URLs via `src/data/seed/demo-room-photos.json`. The web app serves the JPEGs from `apps/web/public/demo-rooms`.

### Add the expanded demo catalog

The expanded catalog adds 100 available listings across seven areas and four rental types. Each expanded listing has its own AI-generated illustrative photo served from `apps/web/public/demo-rooms/expanded`. The listings use synthetic addresses and contact details. `--demo-expanded` is for a database that already has rooms: it inserts only the missing ids of the 114 and reports the number inserted. It does not write to `searches` or `commuteCache`. HM-29 fixtures are separate.

For preview, set `HOMIE_DEMO_PREVIEW_MONGODB_URI` or `MONGODB_URI` to an account with access to `homie_demo_preview`. The shared target uses `HOMIE_DEMO_MONGODB_URI`. Put the connection strings in the ignored `apps/api/.env`. Both targets must be given explicitly. From the repository root:

```powershell
npm.cmd run seed --workspace @homie/api -- --demo-expanded --target=homie_demo_preview --dry-run
npm.cmd run seed --workspace @homie/api -- --demo-expanded --target=homie_demo_preview
npm.cmd run seed --workspace @homie/api -- --demo-expanded --target=homie_demo_preview
npm.cmd run seed --workspace @homie/api -- --demo-expanded --target=homie --dry-run
npm.cmd run seed --workspace @homie/api -- --demo-expanded --target=homie
```

The second preview write should insert zero listings. After updating the shared catalog, start `npm.cmd run dev:demo` and submit a new search. An existing `searchId` still opens its previously saved list. In Data Explorer, filter by `{ "source.name": "Dữ liệu demo Homie" }` to see the 100 added listings.

The Quận 10 listings at exactly 3,000,000 and 5,000,000 VND have IDs `65f0d1000000000000000025` and `65f0d1000000000000000026`, respectively.

### Stored price ranges

`searches.parsed.priceRange` holds the range extracted from text and `searches.priceRange` holds the applied range. Both use `{ min, max, minInclusive, maxInclusive }`, with integer VND per month and null for a missing bound. A legacy document without a range is read using its `budget` as an inclusive maximum. An explicitly null range is unbounded. The existing API contract still exposes the same fields until the search service adopts the stored range.

### Configure and reset `homie_test`

The seed command uses `MONGODB_URI` and `MONGODB_DB_NAME`. To reset the test database, set `MONGODB_DB_NAME=homie_test` and an Atlas connection string that can write it (percent-encode the password). Keep the full URI in `apps/api/.env`.

```powershell
npm.cmd run seed --workspace @homie/api
npm.cmd run seed --workspace @homie/api -- --profile=budget-boundary
npm.cmd run seed --workspace @homie/api -- --profile=near-match-boundary
```

Routed times saved in a demo database can be cleared (demo databases only):

```powershell
npm.cmd run seed --workspace @homie/api -- --clear-commute-cache --target=homie_demo_preview --dry-run
npm.cmd run seed --workspace @homie/api -- --clear-commute-cache --target=homie_demo_preview
```

| Profile               | Fixture numbers | Expected result at VND 4,000,000                                                                                                                                                         |
| --------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `baseline` (default)  | 1–8             | Budget alone returns five rooms. With air conditioning, analysis, and destination A, rooms 1–4 take 12/13/14/15 minutes and room 6 is VND 400,000 over budget with `closerByMinutes: 8`. |
| `budget-boundary`     | 20–22           | Without analysis, only rooms 20 and 21 are within budget.                                                                                                                                |
| `near-match-boundary` | 30–34           | With analysis and destination A, only room 32 qualifies as a near match, exactly at both thresholds.                                                                                     |

Fixture IDs use `65f1f1f1` followed by thirteen zeros and the three-digit hexadecimal room number. Destination A is ĐH Bách Khoa (268 Lý Thường Kiệt, Quận 10, lat 10.7721, lng 106.6604, priority 3). Destination B is Landmark 81 (208 Nguyễn Hữu Cảnh, Bình Thạnh, lat 10.7951, lng 106.7218, priority 1). The baseline seeds the cache for room 3 at destination B. Destination A uses estimated times after reset. The in-memory contract tests retain their 12/14/16/18-minute rooms. [Database Plan v0.3](https://docs.google.com/document/d/1bd7MwTlNAkYmiORhtroMIAa4mkGfqnswvNSlKWq35MU/edit)

Run the seed command again to restore edited and deleted rooms by fixed ID. Switching profiles removes rooms from the other HM-29 profiles and resets cache entries for HM-29 room IDs. Saved searches are retained. After CR10–CR13, reset baseline and create a fresh `searchId`. Run one profile or test suite at a time against the shared test database. The seed command stops before writing if `homie_test` contains a room outside the HM-29 IDs, and explicit fixture profiles require `homie_test`.

### Run MongoDB-backed tests

```powershell
npm.cmd run test:mongo --workspace @homie/api
```

The suite uses Express and the MongoDB repositories. It checks repeated seed, profile switching, reset, SR08, CR05, CR10–CR13, the boundary fixtures, search persistence, and cache hit/miss/failure in a dedicated case. It removes the searches it creates and restores baseline when finished. [PA4 Test Cases](https://docs.google.com/spreadsheets/d/1-Xm4UauUmZD2SP_uBrhIaQslfdgDf5_FvKnjDMOXNPM/edit)

`test:mongo` reads `MONGODB_TEST_URI` (or `MONGODB_URI`) and always uses `homie_test`. The demo smoke test uses the same target as `dev:demo`; it starts like the demo, exercises search, reload, destination update, details and compare, and removes the search it creates. Both name the missing variable when they cannot run.

```powershell
npm.cmd run test:mongo:demo --workspace @homie/api
```

## MongoDB collections and indexes

Mongoose targets `MONGODB_DB_NAME`. Photo uploads are tracked in `uploads` (unused ones expire after 24 hours). Accounts use `users` and `sessions`; saved rooms use `savedRooms`; reports use `listingReports` and `reportLocks` (one document per reporting user, written inside the report transaction). PA4 uses `rooms` (GeoJSON point `[lng, lat]`), `searches` (request and saved results with commutes and evaluation), and `commuteCache`. The indexes are `rooms.location` (2dsphere), `rooms.status + price`, and the unique `commuteCache.roomId + destinationKey` pair.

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
