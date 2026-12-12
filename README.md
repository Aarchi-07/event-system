# Stagepass — Event Ticket Booking System

A full-stack Event Ticket Booking System built for the Incubyte TDD Kata using **FastAPI**, **SQLAlchemy**, **SQLite** (file-backed), and **React + TypeScript + Tailwind CSS**.

## Overview & Design Decisions

The backend is split into explicit layers so HTTP concerns, business rules, and persistence stay decoupled:

```text
api (routers) -> services (domain rules & transactions) -> repositories (SQL queries) -> models (ORM tables)
```

Key design choices:
- **Atomic seat deduction:** Booking runs a conditional `UPDATE events SET seats_available = seats_available - :tickets WHERE id = :event_id AND seats_available >= :tickets AND date_time > :now RETURNING ticket_price` followed by inserting the booking record in the same transaction. Concurrent requests cannot oversell or leave seats negative.
- **Price snapshot at booking time:** `bookings.total_price` is calculated from the returned unit `ticket_price * tickets` using `Decimal` arithmetic and stored directly on the booking. If an admin later edits the event's ticket price, existing bookings keep the price paid when booked.
- **Idempotent cancellation:** `POST /api/bookings/{id}/cancel` verifies ownership and event start time, then runs `UPDATE bookings SET status = 'cancelled' WHERE id = :id AND user_id = :user_id AND status = 'confirmed'`. Seats are restored only when that update affects a row, preventing double-restoration under duplicate or concurrent cancel requests.
- **Strict integer validation:** Ticket and seat payloads use Pydantic's `StrictInt` so values like `0`, `-1`, `1.5`, `2.0`, `true`, or `"2"` are rejected with `422` without touching inventory.
- **Timezone safety on SQLite:** A custom `UTCDateTime` SQLAlchemy column type normalizes all timestamps to UTC on write and re-attaches `timezone.utc` on read, avoiding naive-vs-aware comparison bugs.
- **File-based SQLite with WAL mode:** Runtime connects to `backend/data/events.db` (configurable via `DATABASE_URL`). Each pytest test gets its own temporary SQLite file via `tmp_path` rather than `:memory:`.

## Project Structure

```text
event-ticket-booking/
├── .github/workflows/ci.yml      # Pytest + Vitest + Vite build CI
├── backend/
│   ├── requirements.txt
│   ├── pytest.ini
│   ├── seed.py                   # Idempotent demo data (accounts + 6 sample events)
│   ├── app/
│   │   ├── main.py               # FastAPI app, CORS, domain error handler
│   │   ├── core/                 # config, database, security, dependencies, exceptions
│   │   ├── models/               # User, Event, Booking ORM models
│   │   ├── schemas/              # Pydantic v2 request/response schemas
│   │   ├── repositories/         # SQLAlchemy queries & conditional atomic updates
│   │   ├── services/             # Business rules & transaction orchestration
│   │   └── api/                  # Auth, Events, and Bookings routers
│   └── tests/                    # Isolated pytest suites per feature slice
├── frontend/
│   ├── package.json
│   └── src/
│       ├── api/client.ts         # Typed fetch client with JWT & error parsing
│       ├── context/AuthContext.tsx
│       ├── components/           # Navbar, SearchFilters, EventCard, BookModal, EventFormModal
│       ├── pages/                # Login, Register, Events, MyBookings, Admin
│       └── __tests__/            # Vitest + React Testing Library UI state tests
├── docs/
│   ├── test-report.md
│   └── screenshots/
└── prompts/                      # Raw exported AI session history (local paths redacted)
```

## Local Setup

### 1. Backend (FastAPI + SQLite)

```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.\.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

> **Note for Windows Smart App Control users:** If Windows blocks SQLAlchemy's optional compiled Cython wheel (`_immutabledict_cy`), install SQLAlchemy in official pure-Python mode:
> ```powershell
> $env:DISABLE_SQLALCHEMY_CEXT = "1"
> pip install --no-binary sqlalchemy --force-reinstall --no-deps sqlalchemy
> ```

Seed demo data (safe to run more than once) and start the API server:

```bash
python seed.py
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite + Tailwind)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. By default the frontend points to `http://localhost:8000`; override it with `VITE_API_URL` if needed.

### 3. Running Tests

```bash
# Backend (32 tests, 96% coverage)
cd backend
pytest -v --cov=app --cov-report=term-missing

# Frontend (6 tests)
cd frontend
npm test -- --run
```

Full recorded outputs and the business-rule test matrix are available in [docs/test-report.md](docs/test-report.md).

## Demo Accounts (from `backend/seed.py`)

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@eventbook.demo` | `Admin@123` |
| Regular User | `user@eventbook.demo` | `User@123` |

Seeding creates 6 events across `concert`, `conference`, `sports`, and `theatre` — including 1 sold-out event (`0` seats) and 1 past event — plus sample confirmed and cancelled bookings for the demo attendee.

## API Endpoints

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register user (`user` default or `admin`); `409` on duplicate email |
| `POST` | `/api/auth/login` | Public | Authenticate credentials and return bearer JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |
| `POST` | `/api/events` | Admin | Create an event; `409` on duplicate `event_code` |
| `GET` | `/api/events` | Authenticated | List upcoming events ordered by `date_time` (`?include_past=true` optional) |
| `GET` | `/api/events/search` | Authenticated | Filter by `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, `max_price` |
| `PUT` | `/api/events/{id}` | Admin | Update event fields while enforcing unique `event_code` |
| `DELETE` | `/api/events/{id}` | Admin | Delete an event |
| `POST` | `/api/events/{id}/book` | Authenticated | Atomically deduct seats and create booking with snapshotted `total_price` |
| `POST` | `/api/events/{id}/add-seats` | Admin | Atomically add seats (`seats >= 1`) |
| `GET` | `/api/bookings/me` | Authenticated | List logged-in user's bookings with embedded event details |
| `POST` | `/api/bookings/{id}/cancel` | Owner only | Idempotently cancel a confirmed future booking and restore seats |

## Screenshots

### Events Dashboard & Search Filters
Shows live filtering alongside active `Book Tickets` cards and disabled `Sold Out` / `Event Started` states:

![Events Dashboard](docs/screenshots/dashboard.png)

### My Bookings & Cancellation Controls
Displays snapshotted ticket totals, status badges, and the `Cancel Booking` button only on confirmed upcoming reservations:

![My Bookings](docs/screenshots/bookings.png)

### Admin Event Console
Inventory summary cards, event CRUD controls, and inline `Add Seats` replenishment:

![Admin Event Console](docs/screenshots/admin.png)

### Automated Test Suite & Coverage
![Automated Tests](docs/screenshots/tests.png)

## My AI Usage

### Tools Used
- **Google Antigravity** (powered by Gemini) for interactive test-first coding, debugging environment issues, and frontend scaffolding.

### How I Used AI
- I kept the work split into small Red-Green-Refactor slices rather than generating the app in one shot: writing failing pytest cases first for each slice (auth, events CRUD, search, booking + add-seats, bookings + cancellation), verifying the failures, and only then implementing the repository, service, and router code.
- I used the assistant to structure the layered FastAPI folder layout, write Pydantic v2 strict validators, and scaffold the React + Tailwind components and Vitest test suite.
- For documentation and verification, I used a headless Chrome script to exercise the seeded local app end to end and capture real UI screenshots.

### What I Reviewed, Adjusted, and Verified Manually
- **SQLAlchemy on Windows Application Control:** During local setup, Windows Application Control blocked SQLAlchemy's optional compiled Cython DLL. Rather than weakening any system policy, we switched to SQLAlchemy's documented pure-Python install (`DISABLE_SQLALCHEMY_CEXT=1 --no-binary sqlalchemy`) and verified all imports and tests cleanly.
- **Test isolation & fixture bugs caught in RED runs:** Running tests before implementation immediately surfaced two real fixture issues — Python import shadowing of `app` in `conftest.py` and `email-validator` rejecting reserved `.local` domains — both fixed before implementing the endpoints.
- **SQLite concurrency edge cases:** Under multi-threaded booking and cancel tests, an active read transaction from the auth lookup can trigger SQLite lock-upgrade contention when followed by an `UPDATE`. Ending the read transaction before issuing the atomic conditional `UPDATE ... RETURNING` (with WAL mode and `busy_timeout`) eliminated lock errors while guaranteeing zero overselling and single-time seat restoration.
- **Visual & output review:** Reviewed all four captured screenshots directly; spotted raw ANSI color escape codes in the Vitest terminal capture and cleaned them up before committing.

### Reflection
Using AI inside a strict TDD loop kept speed high without letting requirements drift. The biggest productivity gain was around repetitive wiring (schemas, CRUD boilerplate, Tailwind layout), while the parts that mattered most — transaction boundaries, strict input types (`StrictInt` vs Pydantic coercion of booleans/floats), timezone normalization on SQLite, and checking live browser behavior — still depended on writing targeted tests and inspecting actual runtime behavior.

Raw, unedited session logs (with only local file paths redacted) are included in [`prompts/`](prompts/).
