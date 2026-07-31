# EventSphere Windows Run and Testing Guide

## Ports

| Service | Normal development | Automated E2E |
|---|---:|---:|
| MongoDB | `27017` | `27017` |
| Express API | `5000` | `5001` |
| React/Vite frontend | `5173` | Preview on `4173` |

## Start the project

Open one PowerShell or Command Prompt:

```powershell
cd "C:\Users\newst\OneDrive\Desktop\EventSphere Managment"
npm install
npm run dev
```

Wait for these messages:

```text
MongoDB 8.0 ready on mongodb://127.0.0.1:27017
EventSphere API ready on http://localhost:5000 using mongodb
Local: http://localhost:5173/
```

Open the application at:

```text
http://localhost:5173
```

Do not use port `5000` as the frontend. It is the JSON API.

Useful API URLs:

```text
http://localhost:5000/
http://localhost:5000/api
http://localhost:5000/api/health
http://localhost:5000/api/events
```

## Create an account

Open `http://localhost:5173/register`.

Password rules:

- At least 8 characters
- At least one uppercase letter
- At least one number
- Confirmation must match
- Consent must be checked

Example format: `Huzaifa123!`

After successful registration the app signs the user in and opens the correct
role dashboard automatically.

## Demo logins

All demo accounts use password `Password123!`.

| Role | Email |
|---|---|
| Organizer | `organizer@eventsphere.dev` |
| Exhibitor | `exhibitor@eventsphere.dev` |
| Attendee | `attendee@eventsphere.dev` |

## Loader checks

1. Open the home page and hard refresh: the expo-card skeleton remains visible
   for a short minimum duration.
2. Sign in or create an account: the button shows its inline loader.
3. After authentication: the branded global route loader appears.
4. Dashboard data displays role-specific skeleton cards before the metrics.
5. Open an expo: the full event-detail skeleton appears.
6. Bookmark, save, submit, or send data: the relevant button shows an action
   loader or busy state.
7. Every API request also displays the thin global synchronization bar at the
   top of the window.

## Automated tests

Run these in a second terminal:

```powershell
npm test
npm run test:api:mongo
npm run test:e2e
npm run test:load
npm run build
```

The E2E suite uses API port `5001` and preview port `4173`, so it does not
conflict with the normal development API on `5000` or frontend on `5173`.

## Stop the project

Return to the terminal running `npm run dev` and press:

```text
Ctrl + C
```

Press it once more only if Windows asks to terminate the batch job.

If a previous terminal was closed without stopping the project, inspect the
expected ports:

```powershell
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in 27017,5000,5001,5173,4173 } |
  Select-Object LocalPort,OwningProcess
```

