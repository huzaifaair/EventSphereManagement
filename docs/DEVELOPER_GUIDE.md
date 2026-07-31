# EventSphere Developer Guide

## Architecture

The repository is an npm workspace:

- `client`: React 19 single-page application built by Vite
- `server`: Node.js/Express 5 REST API with Socket.IO
- `server/src/db`: a Mongoose MongoDB adapter and deterministic memory adapter
- `tests/e2e`: Playwright tests that start both services and record videos

Routes depend on a small store contract (`create`, `find`, `findOne`, `findById`, `updateById`, and `deleteById`). Production selects `MongoStore`; local demos and tests can select `MemoryStore`.

## Security controls

- BCrypt cost factor 12 for password storage
- Eight-hour signed JWT sessions
- Route-level role authorization
- Helmet security headers, JSON size limits, CORS allow-list, and auth rate limiting
- Generic forgot-password response to prevent account enumeration
- Hashed reset tokens with 30-minute expiration
- Public-user serialization removes password and reset fields
- Consent is required during registration

Before production, store secrets in the hosting platform, enforce HTTPS, add refresh-token rotation if long-lived sessions are needed, and connect forgot-password to an email provider.

## Data collections

`users`, `events`, `sessions`, `booths`, `applications`, `registrations`, `profiles`, `messages`, `feedback`, and `notifications`.

Flexible schemas keep the academic project easy to evolve, while indexed identity and relationship fields support common lookups. For a high-volume deployment, tighten every schema, add compound indexes for registrations/applications, and move analytics to aggregation pipelines.

## Testing strategy

- Unit: token lifetime and registration validation
- API integration: real Express routing, role checks, event creation, registration, bookmarking, application approval, and analytics against an isolated memory store
- Frontend unit: API serialization, authorization headers, and error propagation
- End-to-end: attendee discovery/login/bookmark and organizer login/application approval in Chromium

## Reliability and operations

Deploy multiple stateless API instances behind a load balancer, use a shared Socket.IO adapter, enable MongoDB automated backups, centralize logs, define uptime/error alerts, and serve the built client through a CDN. Run `npm run test:all` in continuous integration before deployment.
