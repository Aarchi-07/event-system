import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api/client";
import { MyBookingsPage } from "../pages/MyBookingsPage";
import type { BookingItem } from "../types";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      myBookings: vi.fn(),
      cancelBooking: vi.fn(),
    },
  };
});

const futureIso = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const sampleBookings: BookingItem[] = [
  {
    id: 10,
    user_id: 2,
    event_id: 1,
    tickets: 2,
    total_price: 90,
    booked_at: new Date(Date.now() - 3600 * 1000).toISOString(),
    status: "confirmed",
    event: {
      id: 1,
      event_code: "CONC-1",
      name: "Upcoming Concert",
      venue: "Tata Theatre",
      category: "concert",
      date_time: futureIso,
      ticket_price: 45,
    },
  },
  {
    id: 11,
    user_id: 2,
    event_id: 2,
    tickets: 1,
    total_price: 30,
    booked_at: new Date(Date.now() - 7200 * 1000).toISOString(),
    status: "cancelled",
    event: {
      id: 2,
      event_code: "THTR-2",
      name: "Cancelled Play",
      venue: "Prithvi Theatre",
      category: "theatre",
      date_time: futureIso,
      ticket_price: 30,
    },
  },
  {
    id: 12,
    user_id: 2,
    event_id: 3,
    tickets: 3,
    total_price: 150,
    booked_at: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    status: "confirmed",
    event: {
      id: 3,
      event_code: "CONF-0",
      name: "Past Conference",
      venue: "BIEC Hall",
      category: "conference",
      date_time: pastIso,
      ticket_price: 50,
    },
  },
];

describe("MyBookingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders Cancel Booking button only on confirmed upcoming bookings", async () => {
    vi.mocked(api.myBookings).mockResolvedValue(sampleBookings);

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <MyBookingsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("Upcoming Concert")).toBeInTheDocument();
    expect(screen.getByText("Cancelled Play")).toBeInTheDocument();
    expect(screen.getByText("Past Conference")).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole("button", { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);
    expect(screen.getByText(/event already started/i)).toBeInTheDocument();
  });

  it("cancels a confirmed future booking after inline confirmation", async () => {
    const user = userEvent.setup();
    vi.mocked(api.myBookings).mockResolvedValue([sampleBookings[0]]);
    vi.mocked(api.cancelBooking).mockResolvedValue({
      ...sampleBookings[0],
      status: "cancelled",
    });

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <MyBookingsPage />
      </MemoryRouter>
    );

    const cancelBtn = await screen.findByRole("button", { name: /cancel booking/i });
    await user.click(cancelBtn);
    await user.click(screen.getByRole("button", { name: /yes, cancel/i }));

    await waitFor(() => {
      expect(api.cancelBooking).toHaveBeenCalledWith(10);
    });
    expect(screen.queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
  });
});
