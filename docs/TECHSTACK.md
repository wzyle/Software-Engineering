# Homie — Technical guide

**English** · [Tiếng Việt](TECHSTACK.vi.md) | Product: [English](../README.md) · [Tiếng Việt](../README.vi.md)

Homie targets web and native Android clients backed by one rental system. This repository currently contains the Android starter only; the web, backend and integrations below describe the development direction. Installed Android versions are defined in `src/gradle/libs.versions.toml` and the Gradle files.

## 1. Technology stack

| Layer | Technology | Role and status |
|---|---|---|
| Android | Kotlin, Android Studio, Gradle, AndroidX, Material Components, XML layouts | Existing starter in `src/`; retain the native Kotlin foundation |
| Android state | ViewModel, Kotlin coroutines and Flow | Planned screen state, asynchronous work and lifecycle-aware observation |
| Web | Next.js, React, TypeScript | Planned responsive search, account and property-management interfaces |
| Shared backend | Next.js Route Handlers under `/api/v1` | Planned authenticated business APIs for both clients |
| Database | PostgreSQL, PostGIS through Supabase | Planned persistent room records, geographic search and transactional rental state |
| Authentication | Supabase Auth; web SSR integration; Android Auth adapter | Planned shared identity with platform-specific session handling |
| Maps | Leaflet with OpenStreetMap tiles on web; Google Maps SDK on Android | Planned display layers using the same backend coordinates and search filters |
| Files | Supabase Storage | Planned listing photos and permission-controlled contract/verification documents |
| Updates | Supabase Realtime, transactional outbox and background worker | Planned messaging, notifications, refetch triggers and hold expiry |
| AI | Server-side LLM adapter | Planned validated search-filter extraction and grounded explanations |
| Deposits | Server-side payment adapter and sandbox | Planned verified callbacks, transaction deduplication and reconciliation |
| Quality and delivery | JUnit, Espresso, Gradle; planned web/API tests and GitHub Actions | Android example tests exist; product tests and delivery pipeline remain to be built |

Kotlin and TypeScript share an API contract, rather than UI source code. Specify requests, responses and enums in OpenAPI; generate or maintain corresponding Kotlin and TypeScript models together. Authentication, payment and AI SDK/provider choices must be recorded before integration.

## 2. Architecture and request flow

```mermaid
flowchart LR
  WEB[Next.js web] --> API[Shared API /api/v1]
  ANDROID[Kotlin Android] --> API
  WEB --> AUTH[Supabase Auth]
  ANDROID --> AUTH
  API --> ACCESS[Identity and resource permissions]
  ACCESS --> SERVICE[Business services]
  SERVICE --> DB[(PostgreSQL + PostGIS)]
  SERVICE --> FILES[Storage]
  SERVICE --> AI[LLM adapter]
  SERVICE --> PAY[Payment adapter]
  DB --> OUTBOX[Transactional outbox]
  OUTBOX --> WORKER[Background worker]
  WORKER --> EVENTS[Authorized events]
  EVENTS --> WEB
  EVENTS --> ANDROID
```

This is the target architecture. A screen sends a request; the API validates input and identity, checks ownership/assignment and calls a business service. Repositories or PostgreSQL RPC functions perform database operations. Both clients use the same room state and rental rules. Room, role, payment and contract changes go through the business API.

On Android, keep screens focused on rendering state. ViewModels coordinate actions; repositories handle API and session access. Use coroutines/Flow for asynchronous state and cancellation. Cache can support reading during connection loss, but holds and payments require a confirmed server result. See the [Android architecture guide](https://developer.android.com/topic/architecture).

## 3. Authentication and access

Web uses Supabase SSR browser/server clients, session cookies and server-side identity verification. Keep CSRF/same-origin checks for cookie-authenticated writes.

Android authenticates with Supabase through a selected Kotlin integration or Auth API adapter, then sends `Authorization: Bearer <access_token>` over HTTPS. The backend verifies tokens and forwards the user's database context. Persist sessions with an encrypted storage design backed by Android Keystore; handle refresh, logout and app lifecycle changes. Configure approved App Links/deep links for email confirmation and recovery. These mechanisms are planned, not present in the starter.

Read current account status, roles, ownership and agent assignments from the database. Public signup grants only the tenant role; owner/agent permissions require approval. Apply RLS, minimal table/column grants and response-field filtering. Server derives actor IDs from verified sessions. Keep privileged keys, payment secrets and LLM credentials out of both clients.

## 4. Search, maps and AI

Use one search service for list cards, map markers and AI results. Normalize Vietnamese text and validate budget, area, amenities, public-listing eligibility and location. Query PostGIS with indexed bounding-box/radius operations; `bbox` order is west, south, east, north, while GeoJSON uses longitude, latitude. Use `ST_DWithin` on geography for radius distance in metres.

Debounce map/filter changes, cancel obsolete requests and reject late responses. Return a bounded result with `total`/`truncated`, then add cursor pagination and marker clustering as the dataset grows. Refetch after reconnect, foregrounding and relevant writes. Web and Android can render different basemaps while using identical room data. The [Google Maps Android integration](https://developers.google.com/maps/documentation/android-sdk/overview) requires its SDK configuration and application-restricted credentials. Geocoding/routing providers remain to be selected; travel times require routing data.

The LLM converts user text into structured filters, which the server validates before invoking search. Ask for missing details and obtain user agreement before relaxing constraints. Explain only returned, approved room records; never invent prices or availability. Keep LLM calls outside database transactions.

## 5. Room data and rental transactions

Separate buildings (`properties`), physical rooms (`units`) and publication cycles (`listings`). A room retains its identity across relisting, contracts and transfers. Store profiles/roles, assignments, favorites, conversations, viewings, reservations, payments, contracts, residencies, reviews and notifications as related records.

| Action | Required mechanism |
|---|---|
| Publish/edit | Property verification and moderation; detect suspected duplicates; conditional writes using `expectedVersion` and audit history |
| Schedule viewing | Check room/host time conflicts; a viewing does not lock the room; retain viewing history |
| Hold room | Transactional row lock, expiry check and one active hold per room; configurable default duration of 15 minutes |
| Confirm deposit | Verify callback, amount/currency and provider event ID; atomically update payment, deposit, hold and room |
| Handle late payment | Record `NEEDS_REVIEW` for reconciliation/refund; never reclaim a room assigned to someone else |
| Activate contract | Confirmed deposit plus owner approval; one active lease, price/deposit snapshots and residency dates |
| Transfer tenancy | Owner approval, public listing, applications, candidate selection and handover; end old tenancy and start new tenancy atomically |
| Review | Valid residency that has started; one review per author/contract; restrict author identity internally and omit it publicly |

Room flow: `AVAILABLE → HELD → RESERVED → RENTED`. Expired/cancelled holds release the room; it remains `RENTED` during transfer advertising. Use PostgreSQL transactions, row locks and constraints for critical changes. Apply `Idempotency-Key` to viewing, hold and payment creation; deduplicate callback events. Independent SDK writes are not one transaction. Network/provider calls must not hold database locks.

Deposits start in a sandbox. Real-money payments, wallets, escrow, electronic signing and complete recurring billing are outside the initial release. Payment history is read from recorded transactions, not inferred from browser redirects.

## 6. Contracts, files and synchronization

Target API success shape: `{ data, meta: { requestId, nextCursor? } }`; error shape: `{ error: { code, message, fields? }, requestId }`. Use UUIDs, integer VND within the safe JSON number range, UTC timestamps and explicit units. Display time in `Asia/Ho_Chi_Minh`. Define 400/401/403/404/409/429 responses and update both clients when contracts change.

Storage uploads validate ownership, type, size and purpose. Public listing images and private verification/contracts have different policies; private downloads use short-lived signed URLs. Persist object keys.

Write outbox events in the business transaction; a worker delivers with retries. Clients deduplicate `eventId` and refetch authorized snapshots. Realtime channels and notifications must follow participant/resource permissions. Reconnect always reloads current data. Android push is a separate integration decision; in-app notifications remain in scope.

## 7. Repository and development setup

Current structure: `src/` contains the Android Gradle project; `docs/` contains these technical guides. Proposed additions are `apps/web/` for web/API, `supabase/` for migrations/config, and a worker when background processing is introduced. Existing Android application IDs still use `com.example.truehomeagent`; branding/package migration is a separate code change.

Open `src/` in Android Studio, install the SDK/toolchain required by Gradle, sync dependencies and run on an emulator or physical device. Android configuration currently declares `minSdk 24` and `targetSdk 37`; inspect `src/app/build.gradle.kts` for build settings. From the repository root:

```sh
cd src
sh gradlew assembleDebug
sh gradlew testDebugUnitTest
sh gradlew connectedDebugAndroidTest
```

Instrumented tests require a running device/emulator. The web/API has no package manifest or npm run commands in this repository yet; add those with the implementation. For local API access, an Android emulator uses host alias `10.0.2.2`; physical devices need a reachable development host. Configure API and auth callback URLs for that environment.

Release work includes HTTPS, production SMTP, Storage policies, map credentials, sandbox/LLM configuration, signed Android builds and separate development/test/production environments. Test account isolation, simultaneous holds, duplicate/late callbacks, transfers, interrupted requests and backup restore. Hosting providers, operating budget and production deployment remain open decisions.
