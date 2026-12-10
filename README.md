# Healthcare Dashboard

A patient management dashboard for a medical practice. React and TypeScript in the browser, FastAPI
and PostgreSQL behind it, and the whole stack comes up with one `docker compose up`.

- Frontend: React 19, TypeScript, Vite, Tailwind CSS v4, Radix UI primitives, TanStack Query, React
  Router, React Hook Form with Zod, Zustand
- Backend: FastAPI, SQLAlchemy 2 (async) with asyncpg, Alembic, Pydantic v2
- Database: PostgreSQL 17
- Tooling: Ruff, ESLint, Prettier, pytest, Vitest with Testing Library, GitHub Actions

## Quick start

```bash
cp .env.example .env
docker compose up --build
```

| | |
| --- | --- |
| Frontend | <http://localhost:8080> |
| API | <http://localhost:8000> |
| Interactive API docs | <http://localhost:8000/docs> |
| Health check | <http://localhost:8000/health> |

On first boot the API waits for PostgreSQL, applies the Alembic migrations and seeds 24 patients
with profiles and clinical notes. Seeding skips itself whenever the `patients` table already has
rows, so restarting never duplicates data.

To start over: `docker compose down -v`.

### Hot reloading

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

The frontend then runs the Vite dev server with HMR on <http://localhost:5173>, the backend runs
`uvicorn --reload`, and both mount their source directories. The two modes build into separately
tagged images (`…:prod` and `…:dev`), so switching between them never leaves one mode running the
other's build. Stop the overlay with the same `-f` flags you started it with.

### Running without Docker

PostgreSQL has to be reachable; `docker compose up db` is enough.

```bash
# Backend at http://localhost:8000
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
export DATABASE_URL="postgresql+asyncpg://healthcare:healthcare@localhost:55432/healthcare"
uvicorn app.main:app --reload
```

```bash
# Frontend at http://localhost:5173
cd frontend
npm install
npm run dev
```

Use Python 3.12 or 3.13. On 3.14 the `pydantic-core` build fails because its PyO3 version does not
know the new ABI yet, and there is no wheel to fall back on.

## Architecture and decisions

### Why these libraries

TanStack Query holds anything that came from the API. Patient data is server state, not client
state, and treating it that way gets caching, request deduplication, cancellation and background
refetching without writing any of it. `placeholderData: keepPreviousData` keeps the current page on
screen while the next one loads, so paging and searching never flash an empty table.

Zustand holds UI state and nothing else. Theme, sidebar and density are the only state that is
genuinely client-side, and keeping them out of the query cache means neither store has to pretend to
do both jobs.

The list view keeps its state in the URL. Search, filters, sort and page all live in the query
string, so a filtered view can be pasted to a colleague and the back button restores it. React Query
keys its cache off the same object.

Tailwind v4 with Radix primitives. Semantic tokens (`--color-ink`, `--color-status-critical` and the
rest) are redefined once for dark mode and every component follows along. Radix supplies the dialog
and label behaviour that is tedious to get right for keyboards and screen readers, without dragging
in a component library's styling opinions.

React Hook Form with Zod. Uncontrolled inputs mean typing in the patient form does not re-render the
form, and a single Zod schema holds the client-side rules that mirror the server's.

SQLAlchemy async with asyncpg. The API spends nearly all of its time waiting on the database, so an
async driver keeps the event loop free while requests overlap.

Alembic from the first commit. A migration is something another developer, or production, can
replay. `create_all` is not.

### Backend layout

```
backend/app
├── api/routes/     # HTTP layer: validation, status codes, response models
├── api/middleware  # Request logging with a correlation id
├── core/           # Settings, logging, error handling
├── db/             # Engine, session, declarative base, seeding
├── models/         # SQLAlchemy ORM models
├── schemas/        # Pydantic request/response models
└── services/       # Query construction and business logic
```

Routes stay thin: they parse the request and call a service. The list query lives in
`services/patients.py`, which means it can be tested without going through HTTP, and there is one
definition of how patients get sorted.

### Error handling

Every non-2xx response uses one envelope, so the frontend parses one failure shape:

```json
{
  "error": "validation_error",
  "message": "The submitted data is invalid. Please correct the highlighted fields.",
  "details": [{ "field": "date_of_birth", "message": "Date of birth cannot be in the future" }]
}
```

| Status | When |
| --- | --- |
| `400` / `422` | Malformed or invalid payload, bad query parameters, bad UUID |
| `404` | Unknown patient or note, including a note that belongs to another patient |
| `409` | Database integrity conflict |
| `503` | Database unreachable, or an upstream dependency failed |
| `500` | Anything unhandled. Logged with a stack trace, never leaked to the client |

On the client, `ApiError.fieldErrors` is keyed by field name, so `PatientForm` drops server-side
validation straight onto the matching inputs. `NetworkError` is raised separately for offline, CORS
and timeout failures, which lets the UI say "connection problem" instead of guessing.

### Performance

- `PatientTable` windows the list with TanStack Virtual past 30 rows, so a page size of 200 renders
  about a dozen DOM rows. Below that threshold the plain list is cheaper than the virtualiser.
- Each page is a `lazy()` chunk, and `react`, `query` and `forms` are separate vendor chunks so a
  page change does not bust the vendor cache. Initial JS is about 82 kB gzipped.
- `PatientRow` is memoised, so sorting the table or hovering one row does not re-render every other
  row's subtree.
- Search does not block typing. The input updates on every keystroke while the request waits 300 ms
  for a pause, and requests already in flight are cancelled through the query's `AbortSignal`.
- Indexes cover `status`, `last_visit_at` and `(last_name, first_name)`. Age filters are translated
  into a `date_of_birth` range so the index still applies, rather than an age being computed per row.

### Patient summary

`GET /patients/{id}/summary` builds a narrative from the profile and the notes: who the patient is,
what is on their chart, when they were last seen, and what the most recent entries say. It is
assembled in plain Python, so it makes no outbound request and no patient data leaves the machine.

I did write this against an LLM first and took it back out. A clinical summary that quietly varies
between two identical requests is hard to test and harder to defend, and routing names, dates of
birth and note text to a third party is not something a demo should do by default. The deterministic
version is the one the tests assert on, line by line.

## API

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/health` | `{"status": "ok"}` |
| `GET` | `/health/ready` | Also verifies the database connection |
| `GET` | `/patients` | List with pagination, search, filtering and sorting |
| `GET` | `/patients/stats` | Aggregate counts for the dashboard cards and chart |
| `GET` | `/patients/{id}` | Single patient |
| `POST` | `/patients` | Create a patient, returns `201` |
| `PUT` | `/patients/{id}` | Update; only the fields present in the body are applied |
| `DELETE` | `/patients/{id}` | Delete a patient and their notes, returns `204` |
| `GET` | `/patients/{id}/notes` | Notes, newest first |
| `POST` | `/patients/{id}/notes` | Add a note, `recorded_at` may be backdated, returns `201` |
| `DELETE` | `/patients/{id}/notes/{note_id}` | Delete a note, returns `204` |
| `GET` | `/patients/{id}/summary` | Generated summary |

### `GET /patients` query parameters

| Parameter | Type | Notes |
| --- | --- | --- |
| `page` | int ≥ 1 | Default `1` |
| `page_size` | int 1–200 | Default `20` |
| `search` | string | Matches first name, last name or email; every whitespace-separated token must match |
| `status` | enum, repeatable | `active`, `inactive`, `critical`, `discharged` |
| `blood_type` | enum, repeatable | `A+` … `O-`, `unknown` |
| `condition` / `allergy` | string | Substring match within the stored list |
| `min_age` / `max_age` | int 0–130 | Inclusive |
| `visited_after` / `visited_before` | ISO 8601 | Filters on `last_visit_at` |
| `sort_by` | enum | `name` (default), `age`, `last_visit`, `status`, `created_at` |
| `sort_order` | enum | `asc` (default), `desc` |

```bash
curl 'http://localhost:8000/patients?search=okafor&status=active&sort_by=last_visit&sort_order=desc'
```

Responses are wrapped in a pagination envelope:

```json
{
  "items": [],
  "total": 24,
  "page": 1,
  "page_size": 20,
  "total_pages": 2,
  "has_next": true,
  "has_previous": false
}
```

## Frontend routes

| Path | View |
| --- | --- |
| `/` | Dashboard: stat tiles, status donut chart, most recent visits |
| `/patients` | Patient list with search, filters, sorting and pagination |
| `/patients/new` | Create a patient |
| `/patients/:id` | Patient detail: summary, profile, clinical notes |
| `/patients/:id/edit` | Edit a patient |
| `*` | 404 page |

The layout holds together down to 360 px: the sidebar turns into a slide-over drawer and the table
rows collapse into self-labelling cards.

## Environment variables

See [`.env.example`](.env.example). Every value has a working default, so the stack starts even
without a `.env` file.

| Variable | Default | Purpose |
| --- | --- | --- |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `healthcare` | Database credentials |
| `DATABASE_URL` | `postgresql+asyncpg://…@db:5432/healthcare` | Async SQLAlchemy URL |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:8080` | Comma-separated allowed origins |
| `AUTO_MIGRATE` | `true` | Run `alembic upgrade head` on startup |
| `AUTO_SEED` | `true` | Seed sample patients when the table is empty |
| `LOG_LEVEL` | `INFO` | Root log level |
| `VITE_API_BASE_URL` | `http://localhost:8000` | API URL baked into the frontend bundle |

Host ports can be remapped with `API_HOST_PORT`, `WEB_HOST_PORT`, `POSTGRES_HOST_PORT` and
`VITE_HOST_PORT`.

## Tests and checks

```bash
# Backend, 39 tests, no services required (runs against SQLite)
cd backend && pytest -q
ruff check . && ruff format --check .

# Frontend, 25 tests
cd frontend && npm test
npm run lint && npm run typecheck && npm run build
```

The backend suite covers CRUD, the pagination envelope, search tokenisation, every filter, both sort
directions, cascade deletion, the error envelope for 404 and 422, and the template summary. It runs
against a temporary SQLite file, which is possible only because the models avoid PostgreSQL-only
types, and it means the suite needs nothing running. `PRAGMA foreign_keys=ON` is set so
`ON DELETE CASCADE` behaves the way it does in PostgreSQL.

Two of those tests guard things that are easy to regress. One builds 120 patients and walks
every page, checking that pagination, search, the filters and both sort directions still agree
with each other at that size. The other asserts that a database error is logged by type,
SQLSTATE, constraint and parameterised statement, and never with the values bound to it, since
those values are patient data.

The frontend suite covers the patient table (rows, sort affordances, empty and loading states) and
the patient form (client-side validation, payload normalisation, server-side error mapping, network
failure, edit pre-fill).

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs all of the above, plus both Docker image
builds and a compose smoke test that boots the stack and asserts the seeded data is served.

### Packaging

```bash
./scripts/package-submission.sh "Healthcare Dashboard"
```

The archive holds the files git tracks and nothing else, so no `.env`, no `.git`, no
virtualenv, no `node_modules` and no macOS resource forks end up in it.

### Database migrations

```bash
cd backend
alembic upgrade head                                  # apply
alembic revision --autogenerate -m "add allergies"    # create
alembic downgrade -1                                  # roll back
```

## Stretch goals implemented

The performance items are list virtualisation, route-level code splitting with manual vendor chunks,
memoised rows, and a debounced search that cancels its own in-flight requests.

On the backend there are sorting and filtering query parameters, request logging middleware that
echoes a correlation id as `X-Request-ID`, and Alembic migrations.

For UI and UX there is light, dark and system theming with no flash on load, multi-field filters,
and an SVG donut chart of patients by status that pulls in no charting dependency.

For testing and quality, 64 tests in all, plus lint, format and type checks, GitHub Actions CI, and
hot reloading in Docker for both services.

## Trade-offs, and what I would do next

- There is no authentication. Every route would sit behind a dependency that resolves the current
  user, and clinical records would need per-role access rules and an audit trail on top of that.
- Pagination is offset-based, which is fine at this size. A cursor is the right answer once the
  register runs to tens of thousands of rows and deep pages start to drag.
- `conditions` and `allergies` are JSONB arrays matched as text. That is portable and fine for this
  dataset, and wrong at scale: they would become their own tables, or get a GIN index with
  `pg_trgm`.
- The summary is rebuilt on every request. That costs nothing while it is a few string operations,
  but it would need caching against a hash of the notes the moment generation gets expensive.
- There are no end-to-end tests. If I could add one test tomorrow it would be a Playwright run that
  finds a patient, adds a note and watches the summary change.
