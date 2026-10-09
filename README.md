# Homie

**Find a room. Compare the details. Manage your rental in one place.**

**English** · [Tiếng Việt](README.vi.md) | Technical guide: [English](docs/TECHSTACK.md) · [Tiếng Việt](docs/TECHSTACK.vi.md)

Homie is a room-rental platform for **web and Android**, bringing tenants, property owners and authorized agents into one rental workflow. It combines map-based discovery, clear pricing and rental records around a persistent identity for each physical room.

The initial market is Ho Chi Minh City, with Vietnamese product interfaces and prices in VND. The capabilities below describe the product scope; implementation details are recorded separately in the [technical guide](docs/TECHSTACK.md).

## Discover and compare

- Search by location, map area or radius, budget, floor area, amenities and availability, with consistent map and list results.
- View room photos, location, availability, rent, deposits and additional fees. Usage-based estimates show their assumptions.
- Save favorites and compare up to three rooms.
- Describe your needs to an AI assistant that turns them into search filters, asks for missing details and explains matches from approved listings.

## Connect and rent

- Message the owner or an authorized agent, schedule a viewing, confirm or cancel it, and keep viewing history.
- Hold an available room for a limited time, with protection against simultaneous reservations.
- Follow the deposit process, rental contract, attached documents, payment history and residency dates. Deposit integration starts in a payment sandbox.
- Receive in-app notifications and refreshed room information across sessions and devices.

## Manage properties and trust

- Create an account, verify email, recover access and manage a personal profile. One account can have multiple approved roles.
- Owners manage buildings, rooms, photos, pricing and availability; agents access only assigned rooms.
- Keep buildings, physical rooms and listings separate, so relisting preserves room identity and rental history.
- Administrators verify properties, review listings, investigate suspected duplicates and handle reports with an audit trail.
- Residents with eligible rental records can publish reviews anonymously; author identity remains restricted internally.
- Transfer a tenancy through owner approval, a public transfer listing, applications, candidate selection and a recorded handover.

**Rental journey:** room creation → verification → discovery → contact → viewing → hold → deposit → contract and residency → review or tenancy transfer.

## Platforms and technology

| Layer | Technology direction |
|---|---|
| Web | Next.js, React and TypeScript |
| Android | Kotlin, Android Studio and Gradle |
| Shared backend | Next.js APIs, Supabase Auth, PostgreSQL and PostGIS |
| Maps | Leaflet and OpenStreetMap tiles on web; Google Maps SDK on Android |
| Files and updates | Supabase Storage and authorized Realtime events |
| AI and payments | Server-side adapters for an LLM provider and a payment gateway |

Web and Android share accounts, room data and business rules through the same backend. Android, Storage, Realtime, AI and payment integrations are planned; provider choices and operating mechanisms are detailed in the [technical guide](docs/TECHSTACK.md).

## Development status

This repository currently contains a Kotlin Android starter under `src/`, with an Activity, XML layouts and Gradle configuration. The web application, shared backend and product integrations are planned for integration into this repository. The feature list describes the intended product scope.

## Documentation

[Technical guide — English](docs/TECHSTACK.md) · [Tiếng Việt](docs/TECHSTACK.vi.md): stack, architecture, API contracts, Android integration, rental transactions and development setup.

## Team

| Student ID | Name |
|---|---|
| 24125028 | Trương Thị Mỹ Duyên |
| 24125080 | Huỳnh Lê Bảo Thi |
| 24125085 | Lê Quốc Vĩ |
| 24125023 | Nguyễn Trọng Văn Viết |
