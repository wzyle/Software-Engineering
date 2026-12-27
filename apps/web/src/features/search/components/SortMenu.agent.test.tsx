// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SortKey } from "@/types/search";
import { SortMenu } from "./SortMenu";

const LABELS: Record<SortKey, string> = {
  match: "Phù hợp nhất",
  price: "Giá thấp đến cao",
  near: "Gần nhất",
};

function show(value: SortKey) {
  const onChange = vi.fn<(key: SortKey) => void>();
  render(<SortMenu value={value} onChange={onChange} />);
  const trigger = screen.getByRole("button", { expanded: false });
  return { onChange, trigger };
}

afterEach(() => {
  cleanup();
});

describe("SortMenu - normal", () => {
  it("shows the label of the selected sort on the button", () => {
    const { trigger } = show("price");
    expect(trigger.textContent).toContain(LABELS.price);
  });

  it("starts closed with no option list", () => {
    show("match");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("opens the list of three options when the button is clicked", () => {
    const { trigger } = show("match");
    fireEvent.click(trigger);
    expect(screen.getByRole("listbox")).not.toBeNull();
    expect(screen.getAllByRole("option")).toHaveLength(3);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("marks only the current value as selected", () => {
    const { trigger } = show("near");
    fireEvent.click(trigger);
    const selected = screen
      .getAllByRole("option")
      .filter((o: HTMLElement) => o.getAttribute("aria-selected") === "true");
    expect(selected).toHaveLength(1);
    expect(selected[0]?.textContent).toContain(LABELS.near);
  });

  it("reports the chosen key and closes the list when an option is clicked", () => {
    const { trigger, onChange } = show("match");
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("option", { name: LABELS.price }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("price");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes the list when the user presses Escape", () => {
    const { trigger } = show("match");
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes the list when the user clicks outside", () => {
    const { trigger } = show("match");
    fireEvent.click(trigger);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("SortMenu - boundary", () => {
  it("shows the first option's label when the value is the first key", () => {
    const { trigger } = show("match");
    expect(trigger.textContent).toContain(LABELS.match);
  });

  it("shows the last option's label when the value is the last key", () => {
    const { trigger } = show("near");
    expect(trigger.textContent).toContain(LABELS.near);
  });

  it("lists the options in the documented order", () => {
    const { trigger } = show("match");
    fireEvent.click(trigger);
    const texts = screen.getAllByRole("option").map((o: HTMLElement) => o.textContent ?? "");
    expect(texts[0]).toContain(LABELS.match);
    expect(texts[1]).toContain(LABELS.price);
    expect(texts[2]).toContain(LABELS.near);
  });

  it("still reports a key when the already-selected option is clicked", () => {
    const { trigger, onChange } = show("price");
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("option", { name: LABELS.price }));
    expect(onChange).toHaveBeenCalledWith("price");
  });

  it("closes again when the button is clicked a second time", () => {
    const { trigger } = show("match");
    fireEvent.click(trigger);
    fireEvent.click(trigger);
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("SortMenu - errors", () => {
  it("falls back to the default label when the value is not a known key", () => {
    const { trigger } = show("bogus" as SortKey);
    expect(trigger.textContent).toContain(LABELS.match);
  });

  it("does not select any option for an unknown key", () => {
    const { trigger } = show("bogus" as SortKey);
    fireEvent.click(trigger);
    const selected = screen
      .getAllByRole("option")
      .filter((o: HTMLElement) => o.getAttribute("aria-selected") === "true");
    expect(selected).toHaveLength(0);
  });

  it("does not call onChange when the list is only opened and closed", () => {
    const { trigger, onChange } = show("match");
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not close the list when the user clicks inside it", () => {
    const { trigger } = show("match");
    fireEvent.click(trigger);
    fireEvent.mouseDown(screen.getByRole("listbox"));
    expect(screen.getByRole("listbox")).not.toBeNull();
  });

  it("does not close the list for keys other than Escape", () => {
    const { trigger } = show("match");
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Enter" });
    expect(screen.getByRole("listbox")).not.toBeNull();
  });
});
