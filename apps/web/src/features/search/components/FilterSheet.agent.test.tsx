// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SearchFiltersApi } from "../hooks/useSearchFilters";
import { FilterSheet } from "./FilterSheet";

interface FilterSetStubProps {
  hasDestination: boolean;
  onAnalyze: () => void;
}

vi.mock("./FilterSet", () => ({
  FilterSet: (props: FilterSetStubProps) => (
    <div data-testid="filter-set" data-has-destination={String(props.hasDestination)}>
      <button type="button" onClick={props.onAnalyze}>
        stub-analyze
      </button>
    </div>
  ),
}));

function show(resultCount = 12, hasDestination = true) {
  const clear = vi.fn<() => void>();
  const onAnalyze = vi.fn<() => void>();
  const onClose = vi.fn<() => void>();
  const api = { clear } as unknown as SearchFiltersApi;
  render(
    <FilterSheet
      api={api}
      hasDestination={hasDestination}
      resultCount={resultCount}
      onAnalyze={onAnalyze}
      onClose={onClose}
    />,
  );
  return { clear, onAnalyze, onClose };
}

afterEach(() => {
  cleanup();
});

describe("FilterSheet - normal", () => {
  it("renders a modal dialog titled 'Bộ lọc'", () => {
    show();
    const dialog = screen.getByRole("dialog", { name: "Bộ lọc" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
  });

  it("shows the filter set inside the sheet", () => {
    show();
    expect(screen.getByTestId("filter-set")).not.toBeNull();
  });

  it("passes hasDestination down to the filter set", () => {
    show(5, true);
    expect(screen.getByTestId("filter-set").getAttribute("data-has-destination")).toBe("true");
  });

  it("forwards the analyze action from the filter set", () => {
    const { onAnalyze } = show();
    fireEvent.click(screen.getByText("stub-analyze"));
    expect(onAnalyze).toHaveBeenCalledTimes(1);
  });

  it("shows the result count on the confirm button", () => {
    show(12);
    expect(screen.getByRole("button", { name: "Xem 12 phòng" })).not.toBeNull();
  });

  it("closes when the confirm button is clicked", () => {
    const { onClose } = show();
    fireEvent.click(screen.getByRole("button", { name: /Xem/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("clears the filters when 'Xóa bộ lọc' is clicked without closing", () => {
    const { clear, onClose } = show();
    fireEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    expect(clear).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes when the close icon button is clicked", () => {
    const { onClose } = show();
    fireEvent.click(screen.getByRole("button", { name: "Đóng bộ lọc" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when Escape is pressed", () => {
    const { onClose } = show();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when the dark overlay behind the sheet is clicked", () => {
    const { onClose } = show();
    const overlay = screen.getByRole("dialog").parentElement as HTMLElement;
    fireEvent.click(overlay);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("FilterSheet - boundary", () => {
  it("shows 'Xem 0 phòng' when there are no results", () => {
    show(0);
    expect(screen.getByRole("button", { name: "Xem 0 phòng" })).not.toBeNull();
  });

  it("shows 'Xem 1 phòng' for a single result", () => {
    show(1);
    expect(screen.getByRole("button", { name: "Xem 1 phòng" })).not.toBeNull();
  });

  it("shows a large result count without truncating it", () => {
    show(100000);
    expect(screen.getByRole("button", { name: "Xem 100000 phòng" })).not.toBeNull();
  });

  it("passes hasDestination=false down to the filter set", () => {
    show(5, false);
    expect(screen.getByTestId("filter-set").getAttribute("data-has-destination")).toBe("false");
  });

  it("calls onClose once for each of two Escape presses", () => {
    const { onClose } = show();
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("FilterSheet - errors", () => {
  it("does not close when a key other than Escape is pressed", () => {
    const { onClose } = show();
    fireEvent.keyDown(document, { key: "Enter" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not close when the click lands inside the sheet", () => {
    const { onClose } = show();
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not close when the sheet title is clicked", () => {
    const { onClose } = show();
    fireEvent.click(screen.getByText("Bộ lọc"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stops listening for Escape after the sheet is unmounted", () => {
    const { onClose } = show();
    cleanup();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not call onAnalyze when the sheet is only opened", () => {
    const { onAnalyze } = show();
    expect(onAnalyze).not.toHaveBeenCalled();
  });
});
