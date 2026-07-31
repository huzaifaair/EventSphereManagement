# EventSphere API

Base URL: `/api`

Protected routes require `Authorization: Bearer <JWT>`.

## Authentication

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register organizer, exhibitor, or attendee |
| POST | `/auth/login` | Public | Authenticate and receive an eight-hour JWT |
| GET | `/auth/me` | Signed in | Restore the current account |
| POST | `/auth/forgot-password` | Public | Prepare a 30-minute reset token |
| POST | `/auth/reset-password` | Public | Replace a password using a reset token |
| GET | `/auth/users` | Organizer | List safe user records |

## Expos and attendee actions

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/events` | Public | Published expo list |
| GET | `/events/:id` | Public | Expo, schedule, booths, and approved exhibitors |
| POST | `/events` | Organizer | Create an expo |
| PUT | `/events/:id` | Organizer | Update an expo |
| DELETE | `/events/:id` | Organizer | Delete an expo |
| POST | `/events/:id/register` | Signed in | Register for an expo |
| POST | `/events/:id/sessions/:sessionId/bookmark` | Signed in | Toggle a session bookmark |
| GET | `/events/:id/my-registrations` | Signed in | Read personal registrations |

## Operations

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST/PUT/DELETE | `/sessions[/:id]` | Organizer | Manage the schedule |
| GET/POST | `/events/:eventId/booths` | Public / Organizer | Read or create booths |
| PATCH | `/booths/:id` | Organizer, exhibitor | Allocate or reserve a booth |
| POST | `/booths/:id/visit` | Signed in | Record attendee booth engagement |
| GET | `/applications` | Organizer | Review applications |
| POST | `/events/:eventId/applications` | Exhibitor | Apply for an expo |
| PATCH | `/applications/:id` | Organizer | Approve or reject an application |
| GET/PUT | `/profiles/me` | Exhibitor | Read or save company profile |
| GET | `/events/:eventId/exhibitors` | Public | Search approved exhibitors |

## Engagement and reporting

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET/POST | `/messages` | Signed in | Read or send direct messages |
| GET | `/notifications` | Signed in | Read reminders and updates |
| PATCH | `/notifications/:id/read` | Owner | Mark an update read |
| POST | `/feedback` | Signed in | Send an issue, suggestion, or rating |
| GET | `/feedback` | Organizer | Review submitted feedback |
| GET | `/events/:eventId/analytics` | Organizer | Engagement and performance metrics |
| GET | `/events/:eventId/analytics/report` | Organizer | Download analytics as CSV |
| GET | `/health` | Public | API and database health |

## Real-time events

The Socket.IO server broadcasts `event:update`, `schedule:update`, `booth:update`, and `application:update`. A signed-in client can emit `user:join` with its user ID to receive `message:new` in a private room.
