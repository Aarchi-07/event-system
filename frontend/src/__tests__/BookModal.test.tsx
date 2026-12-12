import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api/client";
import { BookModal } from "../components/BookModal";
import type { EventItem } from "../types";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      bookTickets: vi.fn(),
    },
  };
});

const event: EventItem = {
  id: 7,
  event_code: "SPRT-7",
  name: "Twilight Cup",
  venue: "National Stadium",
  category: "sports",
  date_time: new Date(Date.now() + 86400 * 1000).toISOString(),
  ticket_price: 65,
  seats_available: 3,
};

describe("BookModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates total price live, clamps to seats_available, and submits booking", async () => {
    const user = userEvent.setup();
    const onBooked = vi.fn();
    vi.mocked(api.bookTickets).mockResolvedValue({
      id: 99,
      user_id: 2,
      event_id: 7,
      tickets: 3,
      total_price: 195,
      booked_at: new Date().toISOString(),
      status: "confirmed",
      event,
    });

    render(<BookModal event={event} onClose={vi.fn()} onBooked={onBooked} />);

    expect(screen.getByText("$65.00")).toBeInTheDocument();

    const plusBtn = screen.getByRole("button", { name: /increase tickets/i });
    await user.click(plusBtn);
    expect(screen.getByText("$130.00")).toBeInTheDocument();

    await user.click(plusBtn);
    expect(screen.getByText("$195.00")).toBeInTheDocument();
    expect(plusBtn).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /confirm 3 tickets/i }));

    await waitFor(() => {
      expect(api.bookTickets).toHaveBeenCalledWith(7, 3);
      expect(onBooked).toHaveBeenCalledTimes(1);
    });
  });
});
