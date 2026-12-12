import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EventCard } from "../components/EventCard";
import type { EventItem } from "../types";

const baseEvent: EventItem = {
  id: 1,
  event_code: "CONC-101",
  name: "Acoustic Monsoon Sessions",
  venue: "NCPA Tata Theatre, Mumbai",
  category: "concert",
  date_time: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  ticket_price: 45,
  seats_available: 20,
};

describe("EventCard", () => {
  it("enables Book Tickets for upcoming event with open seats", async () => {
    const user = userEvent.setup();
    const onBook = vi.fn();
    render(<EventCard event={baseEvent} onBookClick={onBook} />);

    const button = screen.getByRole("button", { name: /book tickets/i });
    expect(button).toBeEnabled();

    await user.click(button);
    expect(onBook).toHaveBeenCalledWith(baseEvent);
  });

  it("disables booking button with Sold Out label when seats_available is 0", () => {
    render(
      <EventCard
        event={{ ...baseEvent, seats_available: 0 }}
        onBookClick={vi.fn()}
      />
    );

    const button = screen.getByRole("button", { name: /sold out/i });
    expect(button).toBeDisabled();
  });

  it("disables booking button with Event Started label when date_time is in the past", () => {
    const pastIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    render(
      <EventCard
        event={{ ...baseEvent, date_time: pastIso, seats_available: 15 }}
        onBookClick={vi.fn()}
      />
    );

    const button = screen.getByRole("button", { name: /event started/i });
    expect(button).toBeDisabled();
  });
});
