# EventSphere API Test Report

Test date: 30 July 2026  
Environment: Node.js API + MongoDB 8.0 at `127.0.0.1`  
Database: isolated `eventsphere_contract_test` database, removed automatically after the run  
Command: `npm run test:api:mongo`

## Result

**36 of 36 API contracts passed against real MongoDB.**

| # | API contract | Result |
|---:|---|---|
| 1 | `GET /api/health` | PASS |
| 2 | `POST /api/auth/register` | PASS |
| 3 | `POST /api/auth/login` | PASS |
| 4 | `GET /api/auth/me` | PASS |
| 5 | `POST /api/auth/forgot-password` | PASS |
| 6 | `POST /api/auth/reset-password` | PASS |
| 7 | `GET /api/auth/users` | PASS |
| 8 | `GET /api/events` | PASS |
| 9 | `GET /api/events/:id` | PASS |
| 10 | `POST /api/events` | PASS |
| 11 | `PUT /api/events/:id` | PASS |
| 12 | `POST /api/events/:id/register` | PASS |
| 13 | `POST /api/sessions` | PASS |
| 14 | `PUT /api/sessions/:id` | PASS |
| 15 | `DELETE /api/sessions/:id` | PASS |
| 16 | `POST /api/events/:id/sessions/:sessionId/bookmark` | PASS |
| 17 | `GET /api/events/:id/my-registrations` | PASS |
| 18 | `GET /api/events/:eventId/booths` | PASS |
| 19 | `POST /api/events/:eventId/booths` | PASS |
| 20 | `PATCH /api/booths/:id` | PASS |
| 21 | `POST /api/booths/:id/visit` | PASS |
| 22 | `GET /api/applications` | PASS |
| 23 | `GET /api/profiles/me` | PASS |
| 24 | `PUT /api/profiles/me` | PASS |
| 25 | `POST /api/events/:eventId/applications` | PASS |
| 26 | `PATCH /api/applications/:id` | PASS |
| 27 | `GET /api/events/:eventId/exhibitors` | PASS |
| 28 | `POST /api/messages` | PASS |
| 29 | `GET /api/messages` | PASS |
| 30 | `GET /api/notifications` | PASS |
| 31 | `PATCH /api/notifications/:id/read` | PASS |
| 32 | `POST /api/feedback` | PASS |
| 33 | `GET /api/feedback` | PASS |
| 34 | `GET /api/events/:eventId/analytics` | PASS |
| 35 | `GET /api/events/:eventId/analytics/report` | PASS |
| 36 | `DELETE /api/events/:id` | PASS |

## Additional verification

| Check | Result |
|---|---|
| Backend automated tests | 44/44 PASS |
| Frontend automated tests | 6/6 PASS |
| Backend statement coverage | 83.79% |
| Backend line coverage | 89.70% |
| Chromium + real MongoDB E2E journeys | 3/3 PASS |
| Production frontend build | PASS |
| 200 concurrent API requests | 200/200 PASS |
| Concurrent-request p95 | 576 ms |
| Browser console warnings/errors | 0 |
| Mobile horizontal overflow at 375 px | 0 px |

## Security assertions covered

- Public users cannot reveal draft expos with `includeDrafts=true`.
- Organizer-only routes reject attendee and exhibitor tokens.
- Exhibitors cannot reserve a booth for another user.
- Exhibitors cannot overwrite another profile's owner ID.
- Message, notification, application, feedback, and analytics permissions are checked.
- Passwords are hashed, JWT authentication is required, auth routes are rate-limited, and security headers are enabled.
