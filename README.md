# Stagepass: Event Ticket Booking System

Full-stack Event Ticket Booking System built for the Incubyte TDD Kata with FastAPI, SQLAlchemy, file-backed SQLite, and React + TypeScript + Tailwind CSS.

## How It Is Structured

I split the backend into four layers so routing, business logic, and database queries stay small and easy to test independently:

```text
api/ (FastAPI routes) -> services/ (domain rules & transactions) -> repositories/ (SQL queries) -> models/ (ORM tables)
```

A few implementation details that mattered most while building this:

- **Preventing overselling under concurrency:** Booking does not read `seats_available` in Python and write back `seats_available - tickets`. Instead, `BookingRepository.decrement_seats_if_bookable` runs a single conditional `UPDATE events SET seats_available = seats_available - :tickets WHERE id = :event_id AND seats_available >= :tickets AND date_time > :now RETURNING ticket_price` inside the same transaction as the `bookings` insert. If two requests race for the last seats, only one succeeds.
- **Locking in `total_price`:** The unit price returned by that `UPDATE` is multiplied by `tickets` using `Decimal` arithmetic (`quantize(Decimal("0.01"))`) and persisted directly on `bookings.total_price`. Editing an event's price later never rewrites what past attendees paid.
- **Preventing double seat restoration on cancel:** `POST /api/bookings/{id}/cancel` checks ownership and start time, then updates `bookings` with `WHERE id = :id AND user_id = :user_id AND status = 'confirmed'`. Seats are incremented back on `events` only when that conditional update modifies a row, so duplicate or concurrent cancel calls get `409 Conflict` and never inflate inventory.
- **Strict integer inputs:** Request models for booking tickets and adding seats use Pydantic `StrictInt` (`>= 1`). Floats (`1.5`, `2.0`), booleans (`true`), strings (`"2"`), `0`, and negative numbers are rejected with `422` before touching the database.
- **SQLite UTC timestamps:** SQLite drops timezone offsets on stored `DATETIME` columns. A small `UTCDateTime` SQLAlchemy `TypeDecorator` normalizes timestamps to UTC on write and re-attaches `timezone.utc` on read so date comparisons never hit naive-vs-aware errors.
- **Real file database everywhere:** Runtime connects to `backend/data/events.db` (overridable via `DATABASE_URL`) with WAL mode and `foreign_keys=ON`. Each pytest case creates its own temporary SQLite file via `tmp_path` rather than `:memory:`.

## Repository Layout

```text
event-ticket-booking/
├── .github/workflows/ci.yml      # Pytest + Vitest + production build on push/PR
├── backend/
│   ├── requirements.txt
│   ├── pytest.ini
│   ├── seed.py                   # Idempotent demo accounts + 6 sample events
│   ├── app/
│   │   ├── main.py               # App entrypoint, CORS, domain error handler
│   │   ├── core/                 # config, database, security, dependencies, exceptions
│   │   ├── models/               # User, Event, Booking
│   │   ├── schemas/              # Pydantic v2 input/output models
│   │   ├── repositories/         # Queries and atomic conditional updates
│   │   ├── services/             # Business rules and transaction boundaries
│   │   └── api/                  # Auth, Events, and Bookings routers
│   └── tests/                    # Per-slice pytest suites + concurrency tests
├── frontend/
│   ├── package.json
│   └── src/
│       ├── api/client.ts
│       ├── context/AuthContext.tsx
│       ├── components/           # Navbar, SearchFilters, EventCard, BookModal, EventFormModal
│       ├── pages/                # Login, Register, Events, MyBookings, Admin
│       └── __tests__/            # Vitest + React Testing Library tests
├── docs/
│   ├── test-report.md
│   └── screenshots/
└── prompts/                      # Raw exported AI session log (local paths redacted)
```

## Running Locally

### Backend

```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.\.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

If Windows Smart App Control blocks SQLAlchemy's optional compiled Cython speedup wheel (`_immutabledict_cy`), install SQLAlchemy in pure-Python mode:

```powershell
$env:DISABLE_SQLALCHEMY_CEXT = "1"
pip install --no-binary sqlalchemy --force-reinstall --no-deps sqlalchemy
```

Seed the local SQLite database (idempotent, safe to run repeatedly) and start FastAPI:

```bash
python seed.py
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Set `VITE_API_URL` if the backend runs on a different host or port.

### Tests

```bash
# Backend (32 tests, 96% coverage)
cd backend
pytest -v --cov=app --cov-report=term-missing

# Frontend (10 tests)
cd frontend
npm test -- --run
```

Full captured test outputs and a business-rule mapping are in [docs/test-report.md](docs/test-report.md).

## Seeded Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@eventbook.demo` | `Admin@123` |
| Regular User | `user@eventbook.demo` | `User@123` |

`seed.py` creates 6 events across `concert`, `conference`, `sports`, and `theatre` (4 upcoming bookable, 1 sold out with `0` seats, and 1 past event) plus sample confirmed and cancelled bookings for the demo attendee.

## API Reference

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Registers `user` (default) or `admin`; returns `409` on duplicate email |
| `POST` | `/api/auth/login` | Public | Verifies credentials and returns bearer JWT |
| `GET` | `/api/auth/me` | Authenticated | Returns current user summary |
| `POST` | `/api/events` | Admin | Creates an event; returns `409` on duplicate `event_code` |
| `GET` | `/api/events` | Authenticated | Lists upcoming events sorted by `date_time` (`?include_past=true` optional) |
| `GET` | `/api/events/search` | Authenticated | Filters by `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price` |
| `PUT` | `/api/events/{id}` | Admin | Updates event details while enforcing unique `event_code` |
| `DELETE` | `/api/events/{id}` | Admin | Deletes an event (`204 No Content`) |
| `POST` | `/api/events/{id}/book` | Authenticated | Atomically deducts seats and stores booking with snapshotted `total_price` |
| `POST` | `/api/events/{id}/add-seats` | Admin | Atomically increments `seats_available` (`seats >= 1`) |
| `GET` | `/api/bookings/me` | Authenticated | Lists logged-in user's bookings with embedded event info |
| `POST` | `/api/bookings/{id}/cancel` | Owner only | Idempotently cancels confirmed future booking and restores seats |

## Screenshots

### Events Dashboard & Filters
![Events Dashboard](docs/screenshots/dashboard.png)

### My Bookings & Cancellation Controls
![My Bookings](docs/screenshots/bookings.png)

### Admin Event Console
![Admin Event Console](docs/screenshots/admin.png)

### Test Suite & Coverage
![Automated Tests](docs/screenshots/tests.png)

## Trade-offs & What I'd Improve Next

- **Database & migrations:** SQLite with WAL mode works reliably for a single-node local or small deployment, and `create_db_engine` already supports switching to PostgreSQL via `DATABASE_URL`. For multi-instance production, I would move to PostgreSQL with Alembic migrations.
- **Auth lifecycle:** Current JWTs are stateless bearer tokens with configurable expiry (`JWT_EXPIRE_MINUTES`). Adding short-lived access tokens with HttpOnly refresh cookies and rate limiting on `/api/auth/login` would harden production auth.
- **Booking UX at scale:** Adding pagination to `/api/events` and optional temporary seat holds (e.g. a 5-minute reservation before payment confirmation) would be the next natural step if payment processing were introduced.

## My AI Usage

### Tool Used
- **Google Antigravity** (Gemini) throughout development, testing, and documentation.

### How I Used It
- I drove the build in small Red-Green-Refactor slices rather than asking for the whole app in one shot. For each feature (auth, events CRUD, search, atomic booking + add-seats, my bookings + cancellation), I had failing pytest cases written and run first, then implemented the repository, service, and router layers until green.
- I used the assistant for FastAPI/SQLAlchemy boilerplate, Pydantic v2 validation rules, React + Tailwind component layout, and Vitest unit tests.
- I also used a small headless Chrome script to exercise the running seeded app end to end and capture screenshots.

### What I Reviewed, Debugged, and Refactored
- **Windows environment issue:** Windows Application Control blocked SQLAlchemy's compiled Cython speedup DLL during setup. Instead of touching OS security settings, we verified that pure-Python SQLAlchemy (`DISABLE_SQLALCHEMY_CEXT=1 --no-binary sqlalchemy`) worked cleanly and documented that step in the README.
- **Catching test bugs early:** Running the RED tests before implementation surfaced a Python import-shadowing mistake in `conftest.py` (`import app.models` overriding `app`) and `email-validator` rejecting `.local` test emails. Fixing both upfront kept test feedback trustworthy.
- **SQLite concurrency behavior:** Under multi-threaded booking and cancellation tests, an open read transaction left over from `get_current_user` can cause SQLite `DEFERRED -> WRITE` lock contention. Explicitly closing the read transaction before running the atomic conditional `UPDATE` (with WAL mode and `busy_timeout`) resolved that cleanly.
- **Refactoring & cleanup:** After all endpoints were green, I reviewed the codebase for duplication and pulled six repeated validators out of `EventCreate` and `EventUpdate` into a shared `_EventFieldValidators` base class, extracted the booking rejection helper in `BookingService`, added Vitest coverage for `SearchFilters` and `AdminPage`, and cleaned raw ANSI escape codes out of the captured test output screenshot.
- **Commit hygiene:** Running the pre-submission check caught that Git's default commit cleanup collapsed the two required empty lines before `Co-authored-by:` into one, so I corrected the commit messages on the local branch and switched to `--cleanup=verbatim` for subsequent commits.

### Reflection
Pairing AI generation with strict test-first slices kept development fast while preventing silent regressions. The assistant saved a lot of time on schemas, CRUD wiring, and responsive Tailwind markup, but the important engineering details (strict input typing so booleans/floats do not coerce to ints, SQLite timezone and transaction semantics, avoiding duplicate validators, and verifying the real app in a browser) still required deliberate review and targeted tests.

The raw unedited session log (with only local machine paths redacted) is saved in [`prompts/`](prompts/).
