// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SearchBox } from "./SearchBox";

const LABEL = "Mô tả phòng bạn muốn tìm";

function show(value = "", variant?: "hero" | "compact") {
  const onChange = vi.fn<(value: string) => void>();
  const onSubmit = vi.fn<() => void>();
  render(<SearchBox value={value} onChange={onChange} onSubmit={onSubmit} variant={variant} />);
  return { onChange, onSubmit, box: screen.getByLabelText(LABEL) };
}

afterEach(() => {
  cleanup();
});

describe("SearchBox - normal", () => {
  it("shows the current value in the text field", () => {
    const { box } = show("phòng gần Bách Khoa");
    expect((box as HTMLTextAreaElement).value).toBe("phòng gần Bách Khoa");
  });

  it("reports the new text when the user types", () => {
    const { box, onChange } = show("");
    fireEvent.change(box, { target: { value: "phòng có máy lạnh" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("phòng có máy lạnh");
  });

  it("submits when the user clicks the search button", () => {
    const { onSubmit } = show("abc");
    fireEvent.click(screen.getByRole("button", { name: "Tìm phòng" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("submits once when the user presses Enter in the field", () => {
    const { box, onSubmit } = show("abc");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("shows an example placeholder", () => {
    const { box } = show();
    expect(box.getAttribute("placeholder")).toMatch(/^Ví dụ: /);
  });

  it("renders the hero variant with a submit button", () => {
    show("", "hero");
    expect(screen.getByRole("button", { name: "Tìm phòng" }).getAttribute("type")).toBe("submit");
  });
});

describe("SearchBox - boundary", () => {
  it("shows an empty field for an empty value", () => {
    const { box } = show("");
    expect((box as HTMLTextAreaElement).value).toBe("");
  });

  it("does not submit on Shift+Enter, so the user can add a new line", () => {
    const { box, onSubmit } = show("abc");
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("stops the browser default for Enter without Shift", () => {
    const { box } = show("abc");
    // fireEvent returns false when preventDefault was called.
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(false);
  });

  it("keeps the browser default for Shift+Enter", () => {
    const { box } = show("abc");
    expect(fireEvent.keyDown(box, { key: "Enter", shiftKey: true })).toBe(true);
  });

  it("passes a very long text through unchanged", () => {
    const long = "a".repeat(5000);
    const { box, onChange } = show("");
    fireEvent.change(box, { target: { value: long } });
    expect(onChange).toHaveBeenCalledWith(long);
  });

  it("reports an empty string when the user clears the field", () => {
    const { box, onChange } = show("abc");
    fireEvent.change(box, { target: { value: "" } });
    expect(onChange).toHaveBeenCalledWith("");
  });
});

describe("SearchBox - errors", () => {
  it("does not submit when the user presses a key other than Enter", () => {
    const { box, onSubmit } = show("abc");
    fireEvent.keyDown(box, { key: "a" });
    fireEvent.keyDown(box, { key: "Escape" });
    fireEvent.keyDown(box, { key: "Tab" });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("does not submit when Enter confirms an IME composition", () => {
    const { box, onSubmit } = show("abc");
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("does not call onChange when only a key is pressed", () => {
    const { box, onChange } = show("abc");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not reload the page on form submit", () => {
    const { onSubmit } = show("abc");
    const form = screen.getByRole("button", { name: "Tìm phòng" }).closest("form");
    expect(form).not.toBeNull();
    // fireEvent returns false when preventDefault was called.
    expect(fireEvent.submit(form as HTMLFormElement)).toBe(false);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
