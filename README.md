# CaseFile: The Lost & Found Detective

An AI-assisted campus lost-and-found platform. Members file Cases and Evidence, agents identify Leads, and verified owners collect returned items through a secure desk handover.

## Architecture

```mermaid
flowchart LR
  Member --> Web[Next.js web]
  Desk[Desk Officer] --> Web
  Web --> API[FastAPI API]
  API --> Firestore[(Cloud Firestore)]
  API --> Storage[Private and redacted image buckets]
  API --> Agents[Google ADK agents]
  Agents --> Gemini[Gemini]
```

## Agent workflow

```mermaid
flowchart LR
  Report --> Intake --> Detective --> Lead
  Lead --> Interrogation[Verifier Agent]
  Interrogation -->|passed| Coordinator --> Handover[Case Closed]
```

## Features

Phases 1-5 deliver the campus dashboard, lost and found reporting, case board, private ownership Interrogations, desk-confirmed handover, notifications, and staff desk view. The public campus board supports search, type/category/zone filters, desk-held filtering, and newest/oldest sorting. It displays only a safe recognition summary; descriptions, owner identities, private clues, answers, and pickup codes stay out of public results. Campus totals and recent files refresh from the API, with clearly marked sample records for an empty local demo. The dashboard includes owner, finder, and desk demo personas in development mock mode. The global Ask AI assistant grounds answers in current public web information and safe live CaseFile aggregates, with source links. The dashboard uses layered paper, a physical folder stack, pointer-responsive 3D tilt, orbital depth, and reduced-motion support.

## Website routes

- `/` - dashboard, recovery counters, recent files, and Detective's Notebook
- `/browse` - public campus Case/Evidence board with search, filters, and sorting
- `/report/lost` and `/report/found` - three-step mobile-friendly report forms
- `/cases` and `/cases/[id]` - case board and Lead details
- `/claims/[id]` - private ownership questions and one-time pickup QR after verification
- `/desk` - staff queue, flagged claims, recovery stats, and pickup-code confirmation
- Floating Ask AI assistant - current CaseFile aggregates, public web grounding, and linked sources

The public board API exposes `GET /api/v1/public/items` and `GET /api/v1/public/stats`. The item response is an allowlisted summary that excludes free-text descriptions, reporter identity, private clues, and detailed attributes. Demo personas are development-only and require backend mock mode; production requests must use verified Firebase sign-in.

## Tech stack

- Next.js App Router, TypeScript, Tailwind CSS, Firebase JS SDK
- FastAPI, Python 3.12, Google ADK, Gemini, Firebase Admin, Cloud Firestore and Storage
- Docker and Cloud Run (`asia-south1`)

## Local setup

Requirements: Python 3.12, Node.js 22, and npm.

In PowerShell from the repository root:

```powershell
py -3.12 -m venv backend/.venv
& backend/.venv/Scripts/Activate.ps1
python -m pip install -e "backend[dev]"
npm --prefix frontend install
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

Start the API in one terminal (`Set-Location backend` first):

```powershell
python -m uvicorn app.main:app --reload --port 8080
```

Start the web app in another terminal from the repository root:

```powershell
npm --prefix frontend run dev
```

Health endpoints: `http://localhost:8080/api/v1/health` and `http://localhost:3000/api/health`.

Run the backend and frontend checks from the repository root:

```powershell
Set-Location backend; python -m pytest
Set-Location ../frontend; npm test -- --run
```

## Environment variables

See [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example). Secrets must be supplied through environment variables or Secret Manager.

Ask AI uses `GEMINI_MODEL`, `ASSISTANT_USE_MOCK_AI`, and `ASSISTANT_GOOGLE_SEARCH_ENABLED` on the FastAPI service. Set `ASSISTANT_USE_MOCK_AI=false` and provide `GEMINI_API_KEY` through Secret Manager to enable Gemini with live Google Search grounding; the rest of the CaseFile agents can remain in mock mode. The API refreshes the safe CaseFile snapshot for each question; it includes campus totals and only the signed-in member's own report summaries. Private clues, claim grades, pickup codes, and other members' report details are excluded. The in-memory report store resets with the API process, so live CaseFile answers reflect only records held by that running service. Ask AI is read-only and cannot change reports or workflow status.

Google Search grounding is billed per search query. Google currently includes 5,000 search requests per month across Gemini 3+ models, then charges $14 per 1,000 queries; one question can trigger multiple queries. See [Google Search grounding pricing](https://ai.google.dev/gemini-api/docs/google-search#pricing) and control use with `ASSISTANT_REQUESTS_PER_HOUR`.

## Deployment

### Netlify frontend

The Next.js app lives in `frontend`; the root `netlify.toml` sets that directory as the build base. Netlify's Next.js adapter handles server rendering and routes. `frontend/next.config.ts` keeps standalone output for the existing Cloud Run container and disables it on Netlify.

Before a live workflow deployment, add these site environment variables in Netlify site configuration:

- `NEXT_PUBLIC_API_URL`: the public FastAPI URL ending in `/api/v1`
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_COLLEGE_EMAIL_DOMAIN=smru.in`

Set `FRONTEND_ORIGIN` on the API service to the deployed Netlify origin. These values are environment-specific; do not commit them. Without a live API and Firebase configuration, the UI can build, but report, claim, notification, and desk actions cannot complete.

Firebase Authentication must have Google, Phone, and Email link (passwordless) providers enabled, and the production Netlify domain added to Firebase's authorized domains. The verified college domain is `smru.in` and is enforced in both the browser and API. Google sign-in uses a hosted-domain hint; the API validates the verified email domain on every request. Email sign-in sends a one-time secure link which verifies the address and signs the member in. Phone registration sends an SMS OTP to verify control of the mobile number, then requires the same-device `@smru.in` email link to prove campus membership before the account can access private files. The backend continues to reject phone-only accounts.

For local development, run `Copy-Item frontend/.env.example frontend/.env.local`, then edit `frontend/.env.local` and fill in the Firebase web app config. In Firebase Authentication, enable Google, Phone, and Email link providers, and allow the SMS regions you intend to serve. Real phone SMS requires an authorized hosted domain; use Firebase's fictional test numbers during localhost development. Phone registration tells users that standard carrier rates may apply and that Firebase processes the number for abuse prevention.

From the repository root, sign in, connect this folder to the Netlify site, then deploy a preview or production build:

```powershell
npx netlify-cli@latest login
npx netlify-cli@latest init
npx netlify-cli@latest deploy --build
npx netlify-cli@latest deploy --build --prod
```

Keep the Cloud Run API and web containers as separate services if you also want the current Google Cloud hosting path. Configure Google Cloud secrets and service identities there before deploying the API.

## Matching score

The target score is `0.40 semantic + 0.15 visual + 0.20 attributes + 0.15 location + 0.10 time`. When visual comparison is unavailable, the remaining weights are re-normalized. Thresholds live in backend configuration.

## Privacy

Original images and private verification details remain backend-only. Only redacted image derivatives are intended for public display. Firestore client rules deny writes and restrict notification and agent event reads to their owner.

In local mock mode, the API keeps reports and normalized private images in memory for that process. Cloud Firestore and Cloud Storage adapters are implemented in later phases; restart the API to clear demo data.

## Future scope

Persistent cloud storage and deployment of the authenticated API remain necessary for a production-ready campus workflow.
