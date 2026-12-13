import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api/client";
import { AdminPage } from "../pages/AdminPage";
import type { EventItem } from "../types";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      listEvents: vi.fn(),
      addSeats: vi.fn(),
      deleteEvent: vi.fn(),
    },
  };
});

const soldOutEvent: EventItem = {
  id: 5,
  event_code: "CONC-5",
  name: "Symphony Under the Stars",
  venue: "Nehru Arena",
  category: "concert",
  date_time: new Date(Date.now() + 10 * 86400 * 1000).toISOString(),
  ticket_price: 85,
  seats_available: 0,
};

describe("AdminPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("adds seats inline and updates available count", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listEvents).mockResolvedValue([soldOutEvent]);
    vi.mocked(api.addSeats).mockResolvedValue({ ...soldOutEvent, seats_available: 40 });

    render(<AdminPage />);

    expect(await screen.findByText("Symphony Under the Stars")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /add seats/i }));
    const input = screen.getByLabelText(/seats to add/i);
    await user.clear(input);
    await user.type(input, "40");
    await user.click(screen.getByRole("button", { name: /^add$/i }));

    await waitFor(() => {
      expect(api.addSeats).toHaveBeenCalledWith(5, 40);
    });
    expect(screen.getByText(/now 40 available/i)).toBeInTheDocument();
  });

  it("requires confirmation before deleting an event", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listEvents).mockResolvedValue([soldOutEvent]);
    vi.mocked(api.deleteEvent).mockResolvedValue(undefined);

    render(<AdminPage />);

    expect(await screen.findByText("Symphony Under the Stars")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^delete$/i }));
    expect(api.deleteEvent).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /confirm delete/i }));
    await waitFor(() => {
      expect(api.deleteEvent).toHaveBeenCalledWith(5);
    });
    expect(screen.queryByText("Symphony Under the Stars")).not.toBeInTheDocument();
  });
});
