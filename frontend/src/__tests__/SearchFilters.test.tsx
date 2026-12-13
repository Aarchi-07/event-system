import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SearchFilters } from "../components/SearchFilters";
import type { EventSearchParams } from "../types";

const emptyFilters: EventSearchParams = {
  name: "",
  venue: "",
  category: "",
  date_from: "",
  date_to: "",
  min_price: "",
  max_price: "",
  include_past: false,
};

describe("SearchFilters", () => {
  it("hides Clear filters when empty and shows it once any filter is active", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onReset = vi.fn();

    const { rerender } = render(
      <SearchFilters filters={emptyFilters} onChange={onChange} onReset={onReset} />
    );

    expect(screen.queryByRole("button", { name: /clear filters/i })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/category/i), "concert");
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ category: "concert" }));

    rerender(
      <SearchFilters
        filters={{ ...emptyFilters, category: "concert" }}
        onChange={onChange}
        onReset={onReset}
      />
    );

    const clearBtn = screen.getByRole("button", { name: /clear filters/i });
    await user.click(clearBtn);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("toggles include_past via Show past events checkbox", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<SearchFilters filters={emptyFilters} onChange={onChange} onReset={vi.fn()} />);

    await user.click(screen.getByLabelText(/show past events/i));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ include_past: true }));
  });
});
