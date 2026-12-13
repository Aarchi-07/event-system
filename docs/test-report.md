# Automated Test Report

All backend and frontend tests pass locally against isolated file-based SQLite test databases (one temporary `.db` file per test via `tmp_path`, never `:memory:`).

## Summary

| Suite | Runner | Tests | Result | Coverage |
| --- | --- | --- | --- | --- |
| Backend API & Business Rules | `pytest` | 32 | 32 passed | **96%** (`app/`) |
| Frontend UI & State Rules | `vitest` + Testing Library | 10 | 10 passed | Core views & modals verified |
| **Total** | | **42** | **42 passed** | |

## Business Rule Verification Matrix

| Business Rule | Automated Test(s) |
| --- | --- |
| Unique `event_code` on create & update | `test_create_event_rejects_duplicate_event_code`, `test_admin_can_update_event_and_duplicate_code_is_rejected` |
| Strict integer `tickets >= 1`, `<= seats_available` (rejects `0`, negatives, floats, booleans, strings; preserves seats) | `test_book_rejects_invalid_ticket_counts_and_preserves_seats` |
| Past events cannot be booked; seats unchanged | `test_book_rejects_past_event_and_leaves_seats_unchanged` |
| Atomic seat deduction + `total_price` snapshot preserved after later price edit | `test_book_tickets_decrements_seats_and_snapshots_total_price`, `test_concurrent_bookings_cannot_oversell` |
| Owner-only cancellation, before event start, single-time idempotent seat restoration | `test_owner_can_cancel_future_booking_and_restore_seats`, `test_only_booking_owner_can_cancel`, `test_cannot_cancel_booking_after_event_started`, `test_cannot_cancel_twice_and_concurrent_cancels_restore_seats_once` |
| Admin-only seat replenishment validation | `test_admin_add_seats_enforces_role_validation_and_updates_inventory` |
| UI disabled `Sold Out` / `Event Started`, search filters, conditional `Cancel Booking`, and admin actions | `EventCard.test.tsx`, `SearchFilters.test.tsx`, `BookModal.test.tsx`, `MyBookingsPage.test.tsx`, `AdminPage.test.tsx` |

## Backend Output (`pytest -v --cov=app --cov-report=term-missing`)

```text
============================= test session starts =============================
platform win32 -- Python 3.14.7, pytest-9.2.0, pluggy-1.7.0 -- <PROJECT_ROOT>/backend/.venv/Scripts/python.exe
cachedir: .pytest_cache
rootdir: <PROJECT_ROOT>/backend
configfile: pytest.ini
testpaths: tests
plugins: anyio-4.16.0, cov-7.1.0
collecting ... collected 32 items

tests/test_auth.py::test_register_creates_regular_user_and_returns_token PASSED [  3%]
tests/test_auth.py::test_register_allows_admin_role PASSED               [  6%]
tests/test_auth.py::test_register_rejects_duplicate_email_case_insensitively PASSED [  9%]
tests/test_auth.py::test_register_rejects_invalid_payloads PASSED        [ 12%]
tests/test_auth.py::test_login_returns_jwt_for_valid_credentials PASSED  [ 15%]
tests/test_auth.py::test_login_rejects_wrong_password_and_unknown_email PASSED [ 18%]
tests/test_auth.py::test_me_endpoint_and_health_check PASSED             [ 21%]
tests/test_bookings.py::test_book_tickets_decrements_seats_and_snapshots_total_price PASSED [ 25%]
tests/test_bookings.py::test_book_rejects_invalid_ticket_counts_and_preserves_seats PASSED [ 28%]
tests/test_bookings.py::test_book_rejects_past_event_and_leaves_seats_unchanged PASSED [ 31%]
tests/test_bookings.py::test_book_auth_and_missing_event_handling PASSED [ 34%]
tests/test_bookings.py::test_concurrent_bookings_cannot_oversell PASSED  [ 37%]
tests/test_bookings.py::test_admin_add_seats_enforces_role_validation_and_updates_inventory PASSED [ 40%]
tests/test_cancellations.py::test_my_bookings_returns_only_current_users_records_with_event_details PASSED [ 43%]
tests/test_cancellations.py::test_owner_can_cancel_future_booking_and_restore_seats PASSED [ 46%]
tests/test_cancellations.py::test_only_booking_owner_can_cancel PASSED   [ 50%]
tests/test_cancellations.py::test_cannot_cancel_booking_after_event_started PASSED [ 53%]
tests/test_cancellations.py::test_cannot_cancel_twice_and_concurrent_cancels_restore_seats_once PASSED [ 56%]
tests/test_cancellations.py::test_cancel_requires_auth_and_returns_404_for_missing_booking PASSED [ 59%]
tests/test_events.py::test_events_endpoints_require_authentication PASSED [ 62%]
tests/test_events.py::test_non_admin_cannot_create_update_or_delete_events PASSED [ 65%]
tests/test_events.py::test_admin_can_create_event_and_trims_event_code PASSED [ 68%]
tests/test_events.py::test_create_event_rejects_duplicate_event_code PASSED [ 71%]
tests/test_events.py::test_list_events_returns_only_upcoming_events_sorted_ascending PASSED [ 75%]
tests/test_events.py::test_admin_can_update_event_and_duplicate_code_is_rejected PASSED [ 78%]
tests/test_events.py::test_admin_can_delete_event PASSED                 [ 81%]
tests/test_events.py::test_create_event_rejects_invalid_price_and_seats PASSED [ 84%]
tests/test_search.py::test_search_requires_auth PASSED                   [ 87%]
tests/test_search.py::test_search_by_name_venue_and_category_case_insensitive PASSED [ 90%]
tests/test_search.py::test_search_by_date_range_and_price_range PASSED   [ 93%]
tests/test_search.py::test_search_combines_multiple_filters_and_optional_past PASSED [ 96%]
tests/test_search.py::test_search_supports_date_only_strings_and_rejects_malformed_dates PASSED [100%]

=============================== tests coverage ================================
_______________ coverage: platform win32, python 3.14.7-final-0 _______________

Name                               Stmts   Miss  Cover   Missing
----------------------------------------------------------------
app/__init__.py                        0      0   100%
app/api/__init__.py                    0      0   100%
app/api/auth.py                       17      0   100%
app/api/bookings.py                   21      0   100%
app/api/events.py                     25      0   100%
app/core/__init__.py                   0      0   100%
app/core/config.py                    11      0   100%
app/core/database.py                  50      8    84%   28, 30, 35, 38, 73-77
app/core/dependencies.py              24      2    92%   24, 28
app/core/exceptions.py                17      1    94%   10
app/core/security.py                  20      0   100%
app/main.py                           25      0   100%
app/models/__init__.py                 4      0   100%
app/models/booking.py                 17      0   100%
app/models/event.py                   18      0   100%
app/models/user.py                    13      0   100%
app/repositories/__init__.py           0      0   100%
app/repositories/booking_repo.py      30      0   100%
app/repositories/event_repo.py        55      0   100%
app/repositories/user_repo.py         17      0   100%
app/schemas/__init__.py                0      0   100%
app/schemas/auth.py                   27      0   100%
app/schemas/booking.py                18      0   100%
app/schemas/event.py                  57      1    98%   16
app/services/__init__.py               0      0   100%
app/services/auth_service.py          28      3    89%   28-30
app/services/booking_service.py       67      0   100%
app/services/event_service.py         69      9    87%   26-27, 29, 44-46, 100-102
----------------------------------------------------------------
TOTAL                                630     24    96%
======================= 32 passed, 1 warning in 14.22s ========================
```

## Frontend Output (`npm test -- --run`)

```text
> event-ticket-booking-frontend@1.0.0 test
> vitest --run

 RUN  v2.1.9 <PROJECT_ROOT>/frontend

 ✓ src/__tests__/EventCard.test.tsx (3 tests) 147ms
 ✓ src/__tests__/SearchFilters.test.tsx (2 tests) 214ms
 ✓ src/__tests__/BookModal.test.tsx (1 test) 232ms
 ✓ src/__tests__/MyBookingsPage.test.tsx (2 tests) 249ms
 ✓ src/__tests__/AdminPage.test.tsx (2 tests) 491ms

 Test Files  5 passed (5)
      Tests  10 passed (10)
   Duration  1.52s
```
