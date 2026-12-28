// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ViewModeSwitch, type ViewMode } from "./ViewModeSwitch";

const ALL = "Tất cả thông số";
const COMMUTE = "Tập trung di chuyển";
const AMENITIES = "Chỉ xem tiện ích";

const OPTIONS: Array<[ViewMode, string]> = [
  ["all", ALL],
  ["commute", COMMUTE],
  ["amen", AMENITIES],
];

// The callback is the only external dependency: no network, database or clock is used.
const onChange = vi.fn<(mode: ViewMode) => void>();

const option = (name: string) => screen.getByRole("radio", { name });
const checkedOptions = () =>
  screen
    .getAllByRole("radio")
    .filter((radio: HTMLElement) => radio.getAttribute("aria-checked") === "true")
    .map((radio: HTMLElement) => radio.textContent);

beforeEach(() => {
  onChange.mockReset();
});

afterEach(cleanup);

describe("ViewModeSwitch - normal", () => {
  it("shows a named group with the three view modes in order", () => {
    render(<ViewModeSwitch value="all" onChange={onChange} />);
    expect(screen.getByRole("radiogroup", { name: "Chế độ xem" })).toBeTruthy();
    const labels = screen.getAllByRole("radio").map((radio: HTMLElement) => radio.textContent);
    expect(labels).toEqual([ALL, COMMUTE, AMENITIES]);
  });

  it.each(OPTIONS)("checks only the option for %s mode", (value: ViewMode, label: string) => {
    render(<ViewModeSwitch value={value} onChange={onChange} />);
    expect(checkedOptions()).toEqual([label]);
  });

  it("reports the chosen mode when another option is clicked", () => {
    render(<ViewModeSwitch value="all" onChange={onChange} />);
    fireEvent.click(option(COMMUTE));
    expect(onChange.mock.calls).toEqual([["commute"]]);
  });

  it("moves the check mark when the parent passes a new value", () => {
    const { rerender } = render(<ViewModeSwitch value="all" onChange={onChange} />);
    rerender(<ViewModeSwitch value="amen" onChange={onChange} />);
    expect(checkedOptions()).toEqual([AMENITIES]);
  });
});

describe("ViewModeSwitch - boundary", () => {
  it("does not report a change before any click", () => {
    render(<ViewModeSwitch value="all" onChange={onChange} />);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports the first mode when moving from the last option to the first", () => {
    render(<ViewModeSwitch value="amen" onChange={onChange} />);
    fireEvent.click(option(ALL));
    expect(onChange.mock.calls).toEqual([["all"]]);
  });

  it("reports the last mode when moving from the first option to the last", () => {
    render(<ViewModeSwitch value="all" onChange={onChange} />);
    fireEvent.click(option(AMENITIES));
    expect(onChange.mock.calls).toEqual([["amen"]]);
  });

  it("reports every click once and in order", () => {
    render(<ViewModeSwitch value="all" onChange={onChange} />);
    fireEvent.click(option(COMMUTE));
    fireEvent.click(option(AMENITIES));
    fireEvent.click(option(ALL));
    expect(onChange.mock.calls).toEqual([["commute"], ["amen"], ["all"]]);
  });

  it("keeps the current option checked until the parent changes the value", () => {
    render(<ViewModeSwitch value="all" onChange={onChange} />);
    fireEvent.click(option(COMMUTE));
    expect(checkedOptions()).toEqual([ALL]);
  });
});

describe("ViewModeSwitch - errors", () => {
  it.each<[string, unknown]>([
    ["an unknown mode", "price"],
    ["an empty mode", ""],
    ["a mode in the wrong letter case", "ALL"],
    ["a missing mode", undefined],
    ["a null mode", null],
  ])("checks no option but stays usable for %s", (_case: string, value: unknown) => {
    render(<ViewModeSwitch value={value as ViewMode} onChange={onChange} />);
    expect(checkedOptions()).toEqual([]);
    fireEvent.click(option(ALL));
    expect(onChange.mock.calls).toEqual([["all"]]);
  });

  it("stays on screen and usable when the change handler throws", () => {
    const failure = new Error("handler failed");
    onChange.mockImplementationOnce(() => {
      throw failure;
    });
    // React reports handler errors on window; catch it here so it does not fail the run.
    const reported: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      event.preventDefault();
      reported.push(event.error);
    };
    window.addEventListener("error", onError);
    try {
      render(<ViewModeSwitch value="all" onChange={onChange} />);
      fireEvent.click(option(COMMUTE));
      expect(reported).toContain(failure);
      expect(checkedOptions()).toEqual([ALL]);

      fireEvent.click(option(AMENITIES));
      expect(onChange).toHaveBeenLastCalledWith("amen");
    } finally {
      window.removeEventListener("error", onError);
    }
  });
});
