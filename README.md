# EventSphere Management

EventSphere is a complete MERN event and expo management platform for organizers, exhibitors, and attendees. It provides role-based workspaces, event operations, booth and schedule management, attendee engagement, analytics, real-time updates, professional loading states, and automated testing.

The project is organized as an npm workspace containing a React frontend and a Node.js/Express backend.

## Table of contents

- [Main features](#main-features)
- [Roles and workflows](#roles-and-workflows)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Clone and install](#clone-and-install)
- [Environment configuration](#environment-configuration)
- [MongoDB setup](#mongodb-setup)
- [Run the application](#run-the-application)
- [Ports and URLs](#ports-and-urls)
- [Demo accounts](#demo-accounts)
- [Testing](#testing)
- [API overview](#api-overview)
- [Real-time events](#real-time-events)
- [Project structure](#project-structure)
- [Security](#security)
- [Troubleshooting](#troubleshooting)
- [GitHub checklist](#github-checklist)
- [Production deployment notes](#production-deployment-notes)
- [Additional documentation](#additional-documentation)

## Main features

- Responsive React interface for desktop, tablet, and mobile
- Registration and login for organizers, exhibitors, and attendees
- Consent capture and role-based authorization
- Forgot-password and reset-password workflow
- Organizer event creation, editing, publishing, cancellation, and deletion
- Session and schedule management
- Booth creation, reservation, allocation, and traffic tracking
- Exhibitor applications with organizer approval or rejection
- Exhibitor company profiles, products, contact details, and staff
- Public exhibitor discovery and search
- Attendee event registration and personal session bookmarks
- Notifications, reminders, feedback, and direct messaging
- Organizer analytics and downloadable CSV reports
- Socket.IO updates for events, schedules, booths, applications, and messages
- Global route loaders, API activity indicator, skeleton screens, and action loaders
- MongoDB persistence with an optional in-memory development adapter
- Backend, frontend, API contract, load, and browser end-to-end tests

## Roles and workflows

### Organizer

Organizers can:

- Create and manage expos
- Publish, cancel, update, and delete events
- Create and manage sessions
- Create booths and allocate them to exhibitors
- Approve or reject exhibitor applications
- Review attendee feedback
- View registrations, booth activity, ratings, and session analytics
- Download event analytics as a CSV report
- Communicate with platform users

### Exhibitor

Exhibitors can:

- Create and update a company profile
- Add products, category, contact information, logo URL, and staff
- Browse published events
- Submit an application to an event
- Monitor application status
- Reserve available booths
- Manage assigned booth information
- Send and receive messages

### Attendee

Attendees can:

- Browse published expos
- View event details, schedules, booths, and exhibitors
- Register for events
- Bookmark or remove sessions
- Search the exhibitor directory
- Record booth engagement
- Receive reminders and notifications
- Send meeting requests, messages, ratings, and feedback

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 7, JavaScript, custom SPA router, Lucide React |
| Backend | Node.js, Express 5, REST API, Socket.IO |
| Database | MongoDB 8, Mongoose 8, optional in-memory adapter |
| Authentication | JSON Web Tokens and BCrypt |
| Validation | Zod |
| Security | Helmet, CORS allow-list, Express rate limiting, JSON body limits |
| Logging and performance | Morgan and compression |
| Testing | Vitest, Supertest, Testing Library, Playwright |
| Tooling | npm workspaces, concurrently, cross-env |

## Architecture

```text
Browser
   |
   | HTTP / JSON and Socket.IO
   v
React + Vite client (port 5173)
   |
   | /api requests with optional Bearer JWT
   v
Express + Socket.IO server (port 5000)
   |
   | Mongoose
   v
MongoDB (port 27017)
```

The backend uses a small store contract so it can switch between:

- `MongoStore` for persistent development and production-style testing
- `MemoryStore` for a quick database-free local demo and isolated unit tests

The main MongoDB collections are:

`users`, `events`, `sessions`, `booths`, `applications`, `registrations`, `profiles`, `messages`, `feedback`, and `notifications`.

## Prerequisites

Install the following before setting up the project:

- Git
- Node.js `20.19+` or `22.12+`
- npm `10+`
- MongoDB Community Server for persistent local data

MongoDB is optional if you only want to run the temporary in-memory mode.

Check the installed versions:

```bash
git --version
node --version
npm --version
```

## Clone and install

Clone the repository and enter the project directory:

```bash
git clone <repository-url>
cd <repository-folder>
```

Install the root, client, and server dependencies with one command:

```bash
npm install
```

The root `package.json` uses npm workspaces, so do not run separate installs inside `client/` and `server/` unless you have a specific reason.

Create the local environment file.

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Windows Command Prompt:

```bat
copy .env.example .env
```

macOS or Linux:

```bash
cp .env.example .env
```

Open `.env` and replace `JWT_SECRET` with a long random value before sharing or deploying the application.

## Environment configuration

The normal root `.env` configuration is:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace-with-a-long-random-local-secret
MONGO_URI=mongodb://127.0.0.1:27017/eventsphere
USE_MEMORY_DB=false
SEED_DATA=true
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

### Environment variables

| Variable | Default or example | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | Express API and Socket.IO port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed frontend origin |
| `JWT_SECRET` | No production default | Secret used to sign authentication tokens |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/eventsphere` | MongoDB connection and database |
| `USE_MEMORY_DB` | `false` | Use the temporary memory adapter when set to `true` |
| `SEED_DATA` | `true` | Add demo users and a sample event on startup |
| `VITE_API_URL` | `http://localhost:5000/api` | Frontend API base URL |
| `VITE_SOCKET_URL` | `http://localhost:5000` | Frontend Socket.IO server URL |

The server loads environment variables from `server/.env` and then the project-level `.env`. Existing process or CI variables take priority.

The frontend already defaults to `http://localhost:5000/api`. If a different backend URL is required, create `client/.env` and add:

```env
VITE_API_URL=http://localhost:5000/api
```

Never commit a real `.env` file, database password, JWT secret, or cloud connection string.

## MongoDB setup

Choose one of the following development modes.

### Option A: installed MongoDB service

This is the recommended setup for a fresh GitHub clone.

1. Install MongoDB Community Server.
2. Start the MongoDB service.
3. Confirm that MongoDB is listening on `127.0.0.1:27017`.
4. Keep this value in `.env`:

```env
MONGO_URI=mongodb://127.0.0.1:27017/eventsphere
USE_MEMORY_DB=false
```

When `npm run dev` detects MongoDB already running on port `27017`, it uses that instance.

To inspect the database in MongoDB Compass, connect with:

```text
mongodb://127.0.0.1:27017
```

Then open the `eventsphere` database.

### Option B: project-local portable MongoDB

The startup script can run a portable MongoDB binary from:

```text
tools/mongodb/MongoDB/Server/8.0/bin/
```

The `tools/mongodb/` directory is intentionally ignored by Git because database binaries are large and platform-specific. A normal GitHub clone will therefore not contain this binary. Use an installed MongoDB service or memory mode unless you manually place the correct binary in this path.

Portable MongoDB data and logs are stored in:

```text
.mongodb-data/
.mongodb-logs/mongod.log
```

These folders are also ignored by Git.

### Option C: database-free memory mode

Run:

```bash
npm run dev:memory
```

This starts only the API and frontend. Data is reset every time the API process stops.

### Verify MongoDB

With MongoDB and the API running, open a second terminal:

```bash
npm run mongo:check
```

The command prints the active database name, host, port, and collection counts without printing the database URI.

## Run the application

### Persistent MongoDB development

From the project root:

```bash
npm run dev
```

This starts three processes together:

1. MongoDB helper on port `27017`
2. Express API on port `5000`
3. React/Vite frontend on port `5173`

Wait for output similar to:

```text
MongoDB is already available on mongodb://127.0.0.1:27017
EventSphere API ready on http://localhost:5000 using mongodb
Local: http://localhost:5173/
```

Open:

```text
http://localhost:5173/
```

### Memory development

```bash
npm run dev:memory
```

### API and MongoDB only

```bash
npm run dev:api:mongo
```

### Production frontend build

```bash
npm run build
```

The compiled frontend is written to `client/dist/`.

### Start the backend without watch mode

```bash
npm start
```

### Stop development servers

Return to the terminal running the project and press:

```text
Ctrl + C
```

Do not open another `npm run dev` terminal while the first one is still running. Duplicate processes cause port conflicts and can make Vite switch from port `5173` to `5174`.

## Ports and URLs

| Service | Normal development | Automated E2E |
| --- | ---: | ---: |
| MongoDB | `27017` | `27017` |
| Express API | `5000` | `5001` |
| React frontend | `5173` | Preview on `4173` |

Useful local URLs:

| URL | Purpose |
| --- | --- |
| `http://localhost:5173/` | React frontend |
| `http://localhost:5173/register` | Create an account |
| `http://localhost:5173/login` | Sign in |
| `http://localhost:5000/` | API status information |
| `http://localhost:5000/api` | API information and main route groups |
| `http://localhost:5000/api/health` | API and database health |
| `http://localhost:5000/api/events` | Published events JSON |

Port `5000` is the backend JSON API, not the frontend website.

## Demo accounts

When `SEED_DATA=true`, the application creates the following accounts:

| Role | Email | Password |
| --- | --- | --- |
| Organizer | `organizer@eventsphere.dev` | `Password123!` |
| Exhibitor | `exhibitor@eventsphere.dev` | `Password123!` |
| Attendee | `attendee@eventsphere.dev` | `Password123!` |

Seed data also includes:

- FutureTech Expo 2026
- Two event sessions
- Available and reserved booths
- Nova Robotics exhibitor profile
- Pending exhibitor application
- Attendee registration, bookmark, notification, and feedback

Registration passwords must contain:

- At least 8 characters
- At least one uppercase letter
- At least one number
- Matching password confirmation
- Accepted account-data consent

## Testing

Tests should be run from the project root.

### Complete unit and integration suite

```bash
npm test
```

Runs the backend and frontend Vitest suites.

### API contract tests

Memory adapter:

```bash
npm run test:api
```

Isolated real MongoDB database:

```bash
npm run test:api:mongo
```

The MongoDB contract suite uses `eventsphere_contract_test` and removes its test data after completion.

### Browser end-to-end tests

Install the Playwright Chromium browser once after cloning:

```bash
npx playwright install chromium
```

Then run:

```bash
npm run test:e2e
```

The E2E suite:

- Builds the React frontend
- Starts the API on port `5001`
- Uses the isolated `eventsphere_e2e` MongoDB database
- Starts the frontend preview on port `4173`
- Tests attendee authentication and bookmarking
- Tests organizer application approval
- Tests registration validation, signup, logout, and login
- Records browser video
- Retains trace and screenshots when a test fails

Open the HTML report after a run:

```bash
npx playwright show-report
```

### Load smoke test

Start the normal API first, then run:

```bash
npm run test:load
```

By default this sends 200 concurrent requests to `/api/events`.

Optional PowerShell example:

```powershell
$env:LOAD_TEST_REQUESTS="500"
npm run test:load
Remove-Item Env:LOAD_TEST_REQUESTS
```

### Everything

```bash
npm run test:all
```

This runs backend tests, frontend tests, the production frontend build, and Playwright E2E journeys.

### Current verified result

The latest local verification is documented in [`docs/API_TEST_REPORT.md`](docs/API_TEST_REPORT.md):

- 36/36 real-MongoDB API contracts passed
- 44/44 backend automated tests passed
- 6/6 frontend automated tests passed
- 3/3 Chromium E2E journeys passed
- 200/200 concurrent API requests passed
- Production frontend build passed

## API overview

The API base URL is:

```text
http://localhost:5000/api
```

Protected routes require:

```http
Authorization: Bearer <JWT>
```

Main route groups:

| Group | Example routes |
| --- | --- |
| Authentication | `/api/auth/register`, `/api/auth/login`, `/api/auth/me` |
| Password recovery | `/api/auth/forgot-password`, `/api/auth/reset-password` |
| Events | `/api/events`, `/api/events/:id` |
| Registrations | `/api/events/:id/register`, `/api/events/:id/my-registrations` |
| Sessions | `/api/sessions`, `/api/sessions/:id` |
| Bookmarks | `/api/events/:id/sessions/:sessionId/bookmark` |
| Booths | `/api/events/:eventId/booths`, `/api/booths/:id` |
| Applications | `/api/applications`, `/api/events/:eventId/applications` |
| Exhibitor profiles | `/api/profiles/me`, `/api/events/:eventId/exhibitors` |
| Messaging | `/api/messages` |
| Notifications | `/api/notifications` |
| Feedback | `/api/feedback` |
| Analytics | `/api/events/:eventId/analytics` |
| CSV report | `/api/events/:eventId/analytics/report` |
| Health | `/api/health` |

See [`docs/API.md`](docs/API.md) for methods, permissions, and endpoint descriptions.

## Real-time events

Socket.IO broadcasts:

| Event | Purpose |
| --- | --- |
| `event:update` | Refresh event information |
| `schedule:update` | Refresh sessions and schedules |
| `booth:update` | Refresh booth allocation and traffic |
| `application:update` | Refresh exhibitor application state |
| `message:new` | Deliver a private user message |

An authenticated client emits `user:join` with its user ID to join its private message room.

## Project structure

```text
EventSphere-Managment/
|-- client/
|   |-- src/
|   |   |-- components/       Shared UI, layout, and loaders
|   |   |-- context/          Authentication context
|   |   |-- hooks/            Socket.IO real-time hook
|   |   |-- lib/              API client, loading helpers, custom router
|   |   |-- pages/            Home, authentication, dashboard, event details
|   |   |-- App.jsx           Route-to-page composition
|   |   `-- styles.css        Responsive application styles
|   |-- package.json
|   `-- vite.config.js
|-- server/
|   |-- src/
|   |   |-- db/               MongoDB and memory stores, seed data
|   |   |-- middleware/       Authentication and authorization
|   |   |-- models/           MongoDB schemas
|   |   |-- routes/           REST API route groups
|   |   |-- app.js            Express application
|   |   |-- config.js         Environment configuration
|   |   `-- index.js          HTTP and Socket.IO server
|   |-- test/                 Backend and API tests
|   `-- package.json
|-- tests/
|   `-- e2e/                  Playwright browser journeys
|-- scripts/
|   |-- start-local-mongo.mjs MongoDB startup helper
|   |-- check-mongo.mjs       MongoDB connection verification
|   `-- load-smoke.mjs        Concurrent request smoke test
|-- docs/                     API, user, developer, test, and compliance docs
|-- .env.example              Safe environment template
|-- .gitignore
|-- package.json              Root workspace scripts
|-- package-lock.json
|-- playwright.config.js
`-- README.md
```

## Security

Implemented application-level controls include:

- BCrypt password hashing with cost factor 12
- Eight-hour signed JWT authentication
- Organizer, exhibitor, attendee, and owner-level authorization checks
- Password reset tokens stored as hashes with 30-minute expiration
- Generic forgot-password responses to reduce account enumeration
- Helmet security headers
- CORS origin allow-list
- Authentication route rate limiting
- One-megabyte JSON body limit
- Password and reset fields removed from public user responses
- Explicit consent required during registration

Before production, use HTTPS, a managed secret store, secure cookies or a hardened token strategy, a transactional email provider, database backups, centralized logs, and independent security testing.

## Troubleshooting

### The frontend shows a white screen

1. Confirm that the terminal says Vite is running on port `5173`.
2. Open `http://localhost:5173/`, not port `5000`.
3. Hard refresh with `Ctrl + Shift + R`.
4. Open the browser console and check for a runtime error.
5. Confirm that `http://localhost:5000/api/health` returns JSON.

### `EADDRINUSE` on port 5000

Another API process is already running. Stop the old `npm run dev` terminal with `Ctrl + C`.

Windows PowerShell inspection:

```powershell
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in 27017,5000,5001,5173,5174,4173 } |
  Select-Object LocalPort,OwningProcess
```

Stop only the process you have identified:

```powershell
Stop-Process -Id <PID>
```

### Vite starts on port 5174

Port `5173` is occupied by an older frontend process. Stop the old process and restart the project so the frontend uses the documented port `5173`.

### MongoDB connection fails

- Confirm the MongoDB service is running.
- Confirm `.env` uses `mongodb://127.0.0.1:27017/eventsphere`.
- Run `npm run mongo:check`.
- Inspect `.mongodb-logs/mongod.log` when using the portable binary.
- Use `npm run dev:memory` if MongoDB is not required.

### `mongod` binary not found

The portable MongoDB binary is not stored in Git. Install MongoDB Community Server and start its service, or use:

```bash
npm run dev:memory
```

### PowerShell says `npm.ps1` cannot be loaded

Use Command Prompt, or run the Windows executable explicitly:

```powershell
npm.cmd install
npm.cmd run dev
```

### Sign-up validation fails

Check that:

- Full name is at least two characters
- Email format is valid
- Password is at least eight characters
- Password contains an uppercase letter and a number
- Password confirmation matches
- Consent is checked
- The email address is not already registered

### API says `Route not found`

Use a documented API URL. The frontend is on port `5173`; API endpoints start with `/api` on port `5000`.

## GitHub checklist

Before pushing:

1. Keep `.env` out of Git.
2. Do not commit `node_modules/`.
3. Do not commit `.mongodb-data/` or `.mongodb-logs/`.
4. Do not commit Playwright reports, test results, coverage, or temporary logs.
5. Do not commit `tools/mongodb/` binaries.
6. Keep `package-lock.json` committed for repeatable installs.
7. Make sure `.env.example` contains placeholders rather than production secrets.
8. Run the verification commands:

```bash
npm install
npm test
npm run build
npm run test:e2e
```

1. Review tracked files before committing:

```bash
git status
git diff
```

A new developer should only need the tracked source files, Node.js, npm, and either MongoDB or the memory-mode command.

## Production deployment notes

For a production deployment:

- Build the frontend with `npm run build`
- Serve `client/dist/` through a static host or CDN
- Deploy the Express API to a Node.js hosting platform
- Set `NODE_ENV=production`
- Set a production `CLIENT_URL`
- Use a managed MongoDB replica set
- Use a long random `JWT_SECRET` stored by the hosting platform
- Enforce HTTPS
- Connect password reset to an email provider
- Add automated database backups and restore testing
- Add centralized logging, health monitoring, and alerts
- Use a shared Socket.IO adapter when running multiple API instances
- Configure the host or reverse proxy to support WebSocket connections

Local tests cannot certify production uptime, TLS, backup recovery, legal compliance, or multi-region scaling. Those checks must be completed in the deployed environment.

## Additional documentation

| Document | Description |
| --- | --- |
| [`docs/API.md`](docs/API.md) | API routes, permissions, and real-time events |
| [`docs/API_TEST_REPORT.md`](docs/API_TEST_REPORT.md) | Per-route MongoDB test results and quality evidence |
| [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md) | Role-specific usage instructions |
| [`docs/DEVELOPER_GUIDE.md`](docs/DEVELOPER_GUIDE.md) | Architecture, security, testing, and operations |
| [`docs/WINDOWS_TESTING_GUIDE.md`](docs/WINDOWS_TESTING_GUIDE.md) | Exact Windows commands, ports, accounts, and loader checks |
| [`docs/REQUIREMENTS_COMPLIANCE.md`](docs/REQUIREMENTS_COMPLIANCE.md) | Project-brief requirements and implementation status |
