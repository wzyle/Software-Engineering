// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Preferences } from "@/types/preferences";
import { PrefsBlock } from "./PrefsBlock";

const store = vi.hoisted(() => ({
  prefs: null as unknown as Preferences,
  setPrefs: null as unknown as (prefs: Preferences) => void,
}));

vi.mock("@/hooks/useStores", () => ({
  usePreferences: (): readonly [Preferences, (prefs: Preferences) => void] => [
    store.prefs,
    store.setPrefs,
  ],
}));

const HINT = "Cần đặt ngân sách tối đa và điểm đến để phân tích.";

function makePrefs(budget: number | null): Preferences {
  return {
    budget,
    importance: { budget: "Vừa", commute: "Vừa", quiet: "Vừa", traffic: "Vừa" },
  };
}

function show(budget: number | null, hasDestination: boolean) {
  const setPrefs = vi.fn<(prefs: Preferences) => void>();
  const onAnalyze = vi.fn<() => void>();
  store.prefs = makePrefs(budget);
  store.setPrefs = setPrefs;
  render(<PrefsBlock hasDestination={hasDestination} onAnalyze={onAnalyze} />);
  const input = screen.getByPlaceholderText("4.000.000") as HTMLInputElement;
  const analyze = screen.getByRole("button", { name: /Phân tích/ }) as HTMLButtonElement;
  return { setPrefs, onAnalyze, input, analyze };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe("PrefsBlock - normal", () => {
  it("shows the budget with dot thousand separators", () => {
    const { input } = show(4000000, true);
    expect(input.value).toBe("4.000.000");
  });

  it("enables the analyze button when there is a budget and a destination", () => {
    const { analyze } = show(4000000, true);
    expect(analyze.disabled).toBe(false);
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it("calls onAnalyze once when the enabled analyze button is clicked", () => {
    const { analyze, onAnalyze } = show(4000000, true);
    fireEvent.click(analyze);
    expect(onAnalyze).toHaveBeenCalledTimes(1);
  });

  it("saves the typed number as the budget and marks it as edited", () => {
    const { input, setPrefs } = show(null, true);
    fireEvent.change(input, { target: { value: "5000000" } });
    expect(setPrefs).toHaveBeenCalledTimes(1);
    expect(setPrefs).toHaveBeenCalledWith({
      budget: 5000000,
      budgetEdited: true,
      importance: makePrefs(null).importance,
    });
  });

  it("shows four criteria rows with three importance choices each", () => {
    show(null, true);
    expect(screen.getAllByRole("button", { name: "Thấp" })).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: "Vừa" })).toHaveLength(4);
    expect(screen.getAllByRole("button", { name: "Cao" })).toHaveLength(4);
  });

  it("changes only the clicked criterion to the clicked importance", () => {
    const { setPrefs } = show(4000000, true);
    // Criteria order: budget, commute, quiet, traffic.
    fireEvent.click(screen.getAllByRole("button", { name: "Cao" })[2] as HTMLElement);
    expect(setPrefs).toHaveBeenCalledWith({
      budget: 4000000,
      importance: { budget: "Vừa", commute: "Vừa", quiet: "Cao", traffic: "Vừa" },
    });
  });

  it("marks the current importance of each criterion as pressed", () => {
    store.prefs = {
      budget: null,
      importance: { budget: "Thấp", commute: "Vừa", quiet: "Cao", traffic: "Vừa" },
    };
    store.setPrefs = vi.fn<(prefs: Preferences) => void>();
    render(<PrefsBlock hasDestination onAnalyze={vi.fn<() => void>()} />);
    const pressed = (name: string): boolean[] =>
      screen
        .getAllByRole("button", { name })
        .map((b: HTMLElement) => b.getAttribute("aria-pressed") === "true");
    expect(pressed("Thấp")).toEqual([true, false, false, false]);
    expect(pressed("Vừa")).toEqual([false, true, false, true]);
    expect(pressed("Cao")).toEqual([false, false, true, false]);
  });
});

describe("PrefsBlock - boundary", () => {
  it("leaves the box empty and the button disabled when the budget is null", () => {
    const { input, analyze } = show(null, true);
    expect(input.value).toBe("");
    expect(analyze.disabled).toBe(true);
  });

  it("treats a budget of zero as not set", () => {
    const { input, analyze } = show(0, true);
    expect(input.value).toBe("");
    expect(analyze.disabled).toBe(true);
  });

  it("accepts the smallest positive budget of 1", () => {
    const { input, analyze } = show(1, true);
    expect(input.value).toBe("1");
    expect(analyze.disabled).toBe(false);
  });

  it("formats a budget just below a thousand without a separator", () => {
    const { input } = show(999, true);
    expect(input.value).toBe("999");
  });

  it("formats a budget of exactly one thousand with one separator", () => {
    const { input } = show(1000, true);
    expect(input.value).toBe("1.000");
  });

  it("saves zero as the budget when the user types 0", () => {
    const { input, setPrefs } = show(null, true);
    fireEvent.change(input, { target: { value: "0" } });
    expect(setPrefs).toHaveBeenCalledWith(expect.objectContaining({ budget: 0 }));
  });

  it("saves an empty budget (null) when the user clears the box", () => {
    const { input, setPrefs } = show(4000000, true);
    fireEvent.change(input, { target: { value: "" } });
    expect(setPrefs).toHaveBeenCalledWith(
      expect.objectContaining({ budget: null, budgetEdited: true }),
    );
  });

  it("keeps a budget at 1 billion as a plain number with separators", () => {
    const { input } = show(1000000000, true);
    expect(input.value).toBe("1.000.000.000");
  });
});

describe("PrefsBlock - errors", () => {
  it("disables analyze and shows the hint when there is no destination", () => {
    const { analyze } = show(4000000, false);
    expect(analyze.disabled).toBe(true);
    expect(screen.getByText(HINT)).not.toBeNull();
  });

  it("disables analyze and shows the hint when there is no budget", () => {
    const { analyze } = show(null, true);
    expect(analyze.disabled).toBe(true);
    expect(screen.getByText(HINT)).not.toBeNull();
  });

  it("disables analyze when both budget and destination are missing", () => {
    const { analyze } = show(null, false);
    expect(analyze.disabled).toBe(true);
    expect(screen.getByText(HINT)).not.toBeNull();
  });

  it("does not call onAnalyze when the disabled button is clicked", () => {
    const { analyze, onAnalyze } = show(null, false);
    fireEvent.click(analyze);
    expect(onAnalyze).not.toHaveBeenCalled();
  });

  it("ignores letters and symbols and saves an empty budget for non-numeric text", () => {
    const { input, setPrefs } = show(null, true);
    fireEvent.change(input, { target: { value: "abc" } });
    expect(setPrefs).toHaveBeenCalledWith(expect.objectContaining({ budget: null }));
  });

  it("keeps only the digits when the text mixes numbers and symbols", () => {
    const { input, setPrefs } = show(null, true);
    fireEvent.change(input, { target: { value: "-4.5tr" } });
    expect(setPrefs).toHaveBeenCalledWith(expect.objectContaining({ budget: 45 }));
  });

  it("does not save anything when the page is only rendered", () => {
    const { setPrefs } = show(4000000, true);
    expect(setPrefs).not.toHaveBeenCalled();
  });
});
