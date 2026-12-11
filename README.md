# CaseFile

## Problem

Campus lost and found reports need to be connected across descriptions, photos, times, and campus locations; CaseFile models reports as lost Cases and found Evidence and compares their public signals (`backend/app/schemas/items.py`, `backend/app/domain/scoring.py`).

## Solution

CaseFile accepts reports, analyzes safe public traits, searches for likely counterparts, and guides the owner through private verification and a desk-confirmed pickup (`backend/app/agents/orchestrator.py`, `backend/app/agents/intake.py`, `backend/app/agents/detective.py`, `backend/app/services/claim_service.py`, `backend/app/agents/coordinator.py`).

## Live demo link

[CaseFile on Netlify](https://casefile-campus-detective.netlify.app/). Firebase web settings are saved in the Netlify site environment and take effect on the next deploy. Google and Phone providers are enabled and the Netlify domain is authorized; Email Link remains disabled in Firebase Authentication (`frontend/src/lib/firebase.ts`, `netlify.toml`).

## How it works

```mermaid
flowchart LR
  R[Lost or found report] --> I[Intake: traits, redaction, embedding]
  I --> V[Vector candidate retrieval]
  V --> D[Detective: time, place, attributes, image]
  D --> L[Lead above configured threshold]
  L --> Q[Owner-only verification questions]
  Q -->|pass| C[Coordinator creates pickup details]
  C --> H[Campus desk confirms handover]
```

The pipeline runs through `backend/app/agents/orchestrator.py`; scoring and time/location filters are in `backend/app/domain/scoring.py`, `backend/app/domain/time_window.py`, and `backend/app/domain/geo.py`; private verification and handover are in `backend/app/services/claim_service.py` and `backend/app/agents/coordinator.py`.

## Google technologies used

- Google ADK agents, Runner, and in-memory sessions (`backend/app/agents/adk_workflow.py`, `backend/app/agents/orchestrator.py`).
- Google Gen AI SDK for structured generation and embeddings (`backend/app/services/gemini_client.py`, `backend/app/services/embeddings.py`).
- Gemini Google Search grounding for Ask AI (`backend/app/services/assistant_client.py`).
- Cloud Firestore vector search (`backend/app/services/vector_index.py`).
- Cloud Storage for redacted image derivatives (`backend/app/services/redacted_storage.py`).
- Firebase Admin Auth and Firestore-backed notifications (`backend/app/dependencies.py`, `backend/app/services/notifier.py`).

## Features

- Lost and found reports with photo upload, category, campus zone, time, and a private ownership clue (`frontend/src/components/report-wizard.tsx`, `backend/app/api/items.py`, `backend/app/schemas/items.py`).
- Image validation for JPEG, PNG, and WebP; a 5 MiB per-image limit; resize to 1600 px; EXIF orientation correction and metadata removal (`backend/app/services/storage.py`).
- Intake extracts public traits, creates embeddings, and sends redacted derivatives to the configured image store (`backend/app/agents/intake.py`, `backend/app/services/redaction.py`, `backend/app/services/embeddings.py`).
- Detective filters by report kind, category, time, and vector candidates; it compares images for the top five and stores Leads at the configured score threshold (`backend/app/agents/detective.py`, `backend/app/domain/scoring.py`, `backend/app/services/vector_index.py`).
- Owner verification questions and private grades stay in the backend; clients receive safe claim and answer response models (`backend/app/services/claim_service.py`, `backend/app/schemas/workflow.py`).
- Pickup codes and QR data are created after verification; a desk officer confirms the handover (`backend/app/agents/coordinator.py`, `backend/app/api/handovers.py`).
- In-app notifications and a user-scoped Detective's Notebook (`backend/app/services/notifier.py`, `backend/app/services/events.py`, `frontend/src/components/detective-notebook.tsx`).
- Ask AI uses safe campus aggregates and the signed-in member's own report summaries; Gemini Search grounding returns public citations (`backend/app/services/assistant.py`, `backend/app/services/assistant_client.py`).
- The Ask AI launcher sits in the bottom-left corner (`frontend/src/app/assistant.css`).
- Google popup/redirect sign-in checks the college email domain; email-link sign-in only accepts the configured college domain and verifies the address; phone OTP uses Firebase's invisible reCAPTCHA and requires a college email link before campus access (`frontend/src/lib/firebase.ts`, `frontend/src/components/auth-dialog.tsx`, `frontend/src/app/auth/complete/page.tsx`).

## Run locally

From the repository root in PowerShell:

```powershell
py -3.12 -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -e "backend[dev]"
npm --prefix frontend ci
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

Set the environment values needed for the mode you want. Start the API in one terminal:

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8080
```

Start the web app from a second terminal at the repository root:

```powershell
npm --prefix frontend run dev
```

The web app uses `http://localhost:3000`; the API health route is `http://localhost:8080/api/v1/health` (`frontend/src/lib/public-board-data.ts`, `backend/app/main.py`).

## Environment variables

The names below come from `backend/.env.example` and `frontend/.env.example`; descriptions are supported by `backend/app/config.py`, `frontend/src/lib/firebase.ts`, and the files listed in the last column. No values are included here.

| Name | Description | Used by |
| --- | --- | --- |
| `APP_ENV` | API environment and demo-auth mode. | `backend/app/config.py` |
| `FRONTEND_ORIGIN` | Allowed browser origin for API CORS. | `backend/app/config.py`, `backend/app/main.py` |
| `COLLEGE_EMAIL_DOMAIN` | Domain required for campus identity checks. | `backend/app/config.py`, `backend/app/domain/auth.py` |
| `USE_MOCK_AI` | Select mock or live Intake and Detective integrations. | `backend/app/config.py`, `backend/app/agents/intake.py` |
| `GEMINI_MODEL` | Gemini model used for structured generation. | `backend/app/config.py`, `backend/app/services/gemini_client.py` |
| `GEMINI_API_KEY` | Gemini API credential used by the Google Gen AI client. | `backend/app/services/gemini_client.py`, `backend/app/services/embeddings.py` |
| `ASSISTANT_USE_MOCK_AI` | Use the deterministic Ask AI response instead of Gemini. | `backend/app/config.py`, `backend/app/services/assistant.py` |
| `ASSISTANT_GOOGLE_SEARCH_ENABLED` | Enable Google Search grounding for Ask AI. | `backend/app/config.py`, `backend/app/services/assistant_client.py` |
| `ASSISTANT_REQUESTS_PER_HOUR` | Per-user Ask AI request allowance. | `backend/app/config.py`, `backend/app/services/assistant.py` |
| `EMBEDDING_MODEL` | Gemini embedding model. | `backend/app/config.py`, `backend/app/services/embeddings.py` |
| `EMBEDDING_DIM` | Expected embedding vector size. | `backend/app/config.py`, `backend/app/services/embeddings.py` |
| `LEAD_THRESHOLD` | Minimum score for saving a Lead. | `backend/app/config.py`, `backend/app/agents/detective.py` |
| `STRONG_LEAD_THRESHOLD` | Score for the stronger Lead event. | `backend/app/config.py`, `backend/app/agents/detective.py` |
| `PRIVATE_BUCKET` | Reserved setting for private-image storage; no code currently reads this setting. **Planned.** | `backend/.env.example`, `backend/app/config.py` |
| `PUBLIC_BUCKET` | Bucket for redacted image derivatives. | `backend/app/config.py`, `backend/app/services/redacted_storage.py` |
| `FIREBASE_PROJECT_ID` | Firebase Admin Auth project. | `backend/app/config.py`, `backend/app/dependencies.py` |
| `GOOGLE_CLOUD_PROJECT` | Google Cloud project for Firestore vector search. | `backend/app/config.py`, `backend/app/services/vector_index.py` |
| `NEXT_PUBLIC_API_URL` | Browser-visible FastAPI base URL. | `frontend/src/lib/public-board-data.ts`, `frontend/src/components/report-wizard.tsx` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase web app configuration. | `frontend/src/lib/firebase.ts` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase Auth web domain. | `frontend/src/lib/firebase.ts` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase web app project identifier. | `frontend/src/lib/firebase.ts` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Firebase web app storage bucket value. | `frontend/src/lib/firebase.ts` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase web app messaging sender identifier. | `frontend/src/lib/firebase.ts` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase web app identifier. | `frontend/src/lib/firebase.ts` |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Optional Firebase web app measurement identifier. | `frontend/src/lib/firebase.ts` |
| `NEXT_PUBLIC_COLLEGE_EMAIL_DOMAIN` | Browser-side campus email domain. | `frontend/src/lib/firebase.ts` |
| `NEXT_PUBLIC_SEED_DATASET` | Enable the optional seeded report examples in the report form. | `frontend/src/components/report-wizard.tsx` |

## Tests

Backend domain coverage was **95%** in the recorded passing run (minimum requested: 80%; measured by `backend/tests/`). Run the backend tests and coverage from `backend/`, then the frontend tests from `frontend/`:

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest --cov=app/domain --cov-report=term
Set-Location ..\frontend
npm test -- --run
```

Vitest covers the API error parser, the college email-domain validator, a report-card render, and the web health route (`frontend/src/lib/api.test.ts`, `frontend/src/lib/firebase.test.ts`, `frontend/src/components/case-file-card.test.tsx`, `frontend/src/app/api/health/route.test.ts`).

## Screenshots

- Landing page: _screenshot placeholder_.
- Report form: _screenshot placeholder_.
- Cases and desk: _screenshot placeholder_.

## Limitations

- The report, analysis, claim, and handover repositories are in-memory; records do not survive an API process restart (`backend/app/services/repository.py`, `backend/app/services/intelligence_store.py`, `backend/app/services/workflow_store.py`). **Planned:** durable report and workflow storage.
- Original images currently stay in process memory; `PRIVATE_BUCKET` is configured as a setting but is not used by the storage implementation (`backend/app/services/storage.py`, `backend/app/config.py`). **Planned:** private object storage.
- Firebase web settings are saved in Netlify and take effect on a new build. Google and Phone are enabled, and the Netlify domain is authorized; the Email Link provider is currently disabled and needs enabling before that flow can work. Firebase currently shows a 10 SMS messages per day quota for this project (`frontend/src/lib/firebase.ts`, `frontend/src/components/auth-dialog.tsx`).
- Public items are capped at 100, but the signed-in member item list is not paginated (`backend/app/api/items.py`). **Planned:** cursor pagination for personal lists.
- Ask AI has a per-user hourly limit, but report creation and answer submission do not have the requested hourly rate limits (`backend/app/services/assistant.py`, `backend/app/api/items.py`, `backend/app/api/claims.py`). **Planned:** report and answer rate limiting.
- Oversized image requests currently return validation status 422, not HTTP 413 (`backend/app/api/items.py`, `backend/app/services/storage.py`).
- Notifications are in-app records; the code does not send email or SMS notifications (`backend/app/services/notifier.py`).
- An axe scan of `/`, `/report/lost`, `/cases/case-0042`, and `/desk` has not been recorded. **Planned:** run the route scans and resolve any serious findings.
- Frontend functions still exceed the requested 40-line ESLint limit in `frontend/src/app/auth/complete/page.tsx`, `frontend/src/app/browse/page.tsx`, `frontend/src/app/cases/[id]/page.tsx`, `frontend/src/app/cases/page.tsx`, `frontend/src/app/claims/[id]/page.tsx`, `frontend/src/app/desk/page.tsx`, `frontend/src/app/login/page.tsx`, `frontend/src/components/ask-ai-assistant.tsx`, `frontend/src/components/auth-dialog.tsx`, `frontend/src/components/auth-gate.tsx`, `frontend/src/components/case-file-card.tsx`, `frontend/src/components/detective-notebook.tsx`, `frontend/src/components/hero-scene.tsx`, `frontend/src/components/home-dashboard.tsx`, `frontend/src/components/item-artwork.tsx`, `frontend/src/components/notification-bell.tsx`, `frontend/src/components/recovery-walkthrough.tsx`, `frontend/src/components/report-wizard.tsx`, and `frontend/src/components/site-header.tsx`. These components mix stateful requests, navigation, and rendering; extracting focused hooks and presentational sections remains unfinished (`frontend/src/app/`, `frontend/src/components/`).
- Frontend files still exceed 300 lines in `frontend/src/app/browse/page.tsx`, `frontend/src/app/cases/[id]/page.tsx`, `frontend/src/components/auth-dialog.tsx`, `frontend/src/components/home-dashboard.tsx`, and `frontend/src/components/report-wizard.tsx`. They remain unextracted for the same staged refactor described above.

## Accessibility

- The report form labels its inputs, describes upload actions, and includes keyboard-operable controls (`frontend/src/components/report-wizard.tsx`).
- The Detective's Notebook uses a live region for agent updates (`frontend/src/components/detective-notebook.tsx`).
- Reduced-motion styles are present for the Ask AI panel and other animated scenes (`frontend/src/app/assistant.css`, `frontend/src/app/globals.css`).
- **Planned:** run axe on the four routes listed under Limitations, then verify contrast and keyboard-only navigation with the findings recorded here.

## Security design

- Forged or missing identity tokens: private API handlers use the Firebase token dependency (`backend/app/dependencies.py`, `backend/app/api/`).
- Cross-user item and claim access: repository and response paths scope reads to the authenticated UID and return allowlisted schemas (`backend/app/services/repository.py`, `backend/app/services/claim_service.py`, `backend/app/schemas/workflow.py`).
- Malicious or metadata-bearing images: the upload path checks MIME type and size, corrects orientation, resizes, and re-encodes images (`backend/app/services/storage.py`).
- Repeated ownership guesses: claims have a maximum attempt count and can be locked or flagged for desk review (`backend/app/services/claim_service.py`, `backend/app/config.py`).
- Browser injection, sniffing, and referrer leakage: Netlify sends CSP, `X-Content-Type-Options`, and `Referrer-Policy` headers (`netlify.toml`).

Private endpoints that require Firebase identity are `POST /api/v1/cases`, `POST /api/v1/evidence`, `GET /api/v1/me/items`, `GET /api/v1/items/{item_id}`, `GET /api/v1/items/{item_id}/leads`, `GET /api/v1/agent-events`, `POST /api/v1/assistant/ask`, `POST /api/v1/leads/{lead_id}/claims`, `POST /api/v1/claims/{claim_id}/answers`, `GET /api/v1/handovers`, `POST /api/v1/handovers/confirm`, `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{notification_id}`, `GET /api/v1/admin/stats`, `GET /api/v1/admin/flags`, and `GET /api/v1/desk/queue` (`backend/app/api/items.py`, `backend/app/api/leads.py`, `backend/app/api/events.py`, `backend/app/api/assistant.py`, `backend/app/api/claims.py`, `backend/app/api/handovers.py`, `backend/app/api/notifications.py`, `backend/app/api/admin.py`).

## Efficiency

- Firestore vector search returns at most 50 nearest candidates before other filters (`backend/app/services/vector_index.py`, `backend/app/agents/detective.py`).
- Visual comparison runs only for the top five candidates (`backend/app/agents/detective.py`).
- Uploaded images are reduced to at most 1600 px on either dimension before downstream processing (`backend/app/services/storage.py`).
- Public item listing is limited to 100 records; `/me/items` currently returns all reports owned by that user (`backend/app/api/items.py`).
- **Next:** persist reports and workflow records, add cursor pagination for the personal list, and measure query and image-processing latency before adding caches (`backend/app/services/repository.py`, `backend/app/services/workflow_store.py`).

## Problem Statement Alignment

| Requirement | Feature | File path |
| --- | --- | --- |
| Match lost and found items using images, descriptions, timestamps, and locations. | Implemented: Intake creates descriptions/embeddings and redacted photos; Detective scores time, location, attributes, and visual similarity. | `backend/app/agents/intake.py`, `backend/app/agents/detective.py`, `backend/app/domain/scoring.py` |
| Identify potential matches autonomously. | Implemented: background Intake and Detective stages create Leads over the configured threshold. | `backend/app/agents/orchestrator.py`, `backend/app/agents/detective.py` |
| Verify ownership through relevant questions. | Partial: owner-only questions and private grading work when a private clue or original image is available. | `backend/app/services/claim_service.py`, `backend/app/agents/verifier.py` |
| Notify users. | Partial: in-app notifications and notebook events exist; email/SMS delivery is not implemented. | `backend/app/services/notifier.py`, `backend/app/services/events.py` |
| Facilitate recovery through an agentic workflow. | Partial: verification, pickup QR, and desk confirmation are implemented, but report and workflow persistence is in-memory. | `backend/app/agents/orchestrator.py`, `backend/app/agents/coordinator.py`, `backend/app/services/workflow_store.py` |

## Code quality checks

Run these commands from the indicated directories. The configured functions are complex in `ClaimService.start` and `ClaimService.answer`; these authorization and verification paths were left intact under the no-behavior-change constraint.

Backend (`backend/`):

```powershell
ruff check app tests --select C90,PL,B,SIM,RUF,D,ANN,ERA,T20,ARG,RET,UP,N
mypy --strict app
radon cc app -s -n C
radon cc app -n C
python -c "from pathlib import Path; print([str(p) for p in Path('app').rglob('*.py') if len(p.read_text().splitlines()) > 300])"
python -c "import ast,pathlib; over=[]; [over.append((str(p),n.name,n.end_lineno-n.lineno+1)) for p in pathlib.Path('app').rglob('*.py') for n in ast.walk(ast.parse(p.read_text())) if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef)) and n.end_lineno-n.lineno+1>40]; print(over)"
```

Frontend (`frontend/`):

```powershell
npx eslint src --rule "complexity: [error, 10]" --rule "max-lines-per-function: [error, 40]" --rule "max-lines: [error, 300]" --rule "no-console: error" --rule "@typescript-eslint/no-explicit-any: error" --rule "@typescript-eslint/no-unused-vars: error"
npx tsc --noEmit
npx knip
npx jscpd src
npm test -- --run
```
