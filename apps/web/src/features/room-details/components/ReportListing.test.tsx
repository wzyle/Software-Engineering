import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SavedRoomsProvider } from "@/app/providers/SavedRoomsProvider";
import { ToastProvider } from "@/app/providers/ToastProvider";
import { ReportListing } from "./ReportListing";

/** GET answers an empty saved list, POST answers `status`. */
function api(status: number) {
  const mock = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === "POST"
      ? new Response(JSON.stringify({ reportId: "r1" }), { status })
      : new Response(JSON.stringify({ items: [] })),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

const tree = (token: string | null, onClose = () => {}) => (
  <ToastProvider>
    <SavedRoomsProvider token={token}>
      <ReportListing roomId="a" onClose={onClose} />
    </SavedRoomsProvider>
  </ToastProvider>
);

const send = () => fireEvent.click(screen.getByRole("button", { name: "Gửi báo cáo" }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("UC2.15 report listing", () => {
  it("asks a guest to log in, then shows the form", () => {
    api(201);
    const view = render(tree(null));
    expect(screen.getByText("Đăng nhập để báo cáo")).toBeDefined();
    view.rerender(tree("token"));
    expect(screen.getByText("Báo cáo tin đăng")).toBeDefined();
  });

  it("needs a reason before sending", () => {
    const fetch = api(201);
    render(tree("token"));
    fetch.mockClear();
    send();
    expect(screen.getByRole("alert").textContent).toBe("Chọn một lý do.");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends the category with the note and closes", async () => {
    const fetch = api(201);
    const onClose = vi.fn();
    render(tree("token", onClose));
    fireEvent.click(screen.getByLabelText("Lừa đảo"));
    fireEvent.change(screen.getByLabelText("Ghi chú (không bắt buộc)"), {
      target: { value: " đòi cọc trước " },
    });
    send();
    expect(await screen.findByText("Đã gửi báo cáo. Cảm ơn bạn.")).toBeDefined();
    expect(onClose).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith(
      "/api/v1/rooms/a/reports",
      expect.objectContaining({ body: JSON.stringify({ reason: "Lừa đảo: đòi cọc trước" }) }),
    );
  });

  it.each([
    [409, "Bạn đã báo cáo tin này rồi."],
    [429, "Bạn đã đạt giới hạn báo cáo. Thử lại sau."],
    [500, "Chưa gửi được báo cáo. Thử lại nhé."],
  ])("explains a %i answer and stays open", async (status, message) => {
    api(status);
    const onClose = vi.fn();
    render(tree("token", onClose));
    fireEvent.click(screen.getByLabelText("Khác"));
    send();
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(onClose).not.toHaveBeenCalled();
  });
});
