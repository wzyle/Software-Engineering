import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SavedRoomsProvider } from "@/app/providers/SavedRoomsProvider";
import { ToastProvider } from "@/app/providers/ToastProvider";
import { RoomDetailsPage } from "@/pages/RoomDetailsPage";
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

const tree = (token: string | null, onClose = () => {}, instead?: ReactNode) => (
  <ToastProvider>
    <SavedRoomsProvider token={token}>
      {instead ?? <ReportListing roomId="a" onClose={onClose} onLogin={() => {}} />}
    </SavedRoomsProvider>
  </ToastProvider>
);

const ROOM = {
  id: "665f1c2a9b1e4a0012ab3401",
  title: "Phòng thử",
  address: "1 Lê Lợi",
  district: "Quận 1",
  lat: 10.77,
  lng: 106.7,
  price: 3_000_000,
  area: 20,
  amenities: [],
  images: [],
  fees: { electricity: null, water: null, internet: null, parking: null },
  depositMonths: 1,
  dimensions: "4 x 5 m",
  pros: "",
  cons: "",
  host: { name: "Chủ nhà", phone: "0900000000" },
  source: { name: "Nguồn", url: "https://example.com" },
  updatedAt: "2026-12-14T00:00:00.000Z",
};

const page = (token: string | null) => (
  <MemoryRouter initialEntries={[`/rooms/${ROOM.id}`]}>
    <ToastProvider>
      <SavedRoomsProvider token={token}>
        <Routes>
          <Route path="/rooms/:id" element={<RoomDetailsPage />} />
        </Routes>
      </SavedRoomsProvider>
    </ToastProvider>
  </MemoryRouter>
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

  it("opens the form on the room page once a guest has logged in", async () => {
    // The map on the room page needs it, jsdom has none.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.startsWith("/api/v1/rooms/")
          ? new Response(JSON.stringify({ room: ROOM, commutes: [] }))
          : new Response(JSON.stringify({ items: [] })),
      ),
    );
    const view = render(page(null));
    fireEvent.click(await screen.findByRole("button", { name: "Báo cáo tin" }));
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    view.rerender(page("token"));
    expect(screen.getByRole("dialog", { name: "Báo cáo tin đăng" })).toBeDefined();
  });

  it("clears the draft when another user signs in", () => {
    api(201);
    const view = render(tree("a"));
    fireEvent.click(screen.getByLabelText("Lừa đảo"));
    fireEvent.change(screen.getByLabelText("Ghi chú (không bắt buộc)"), {
      target: { value: "riêng tư" },
    });
    view.rerender(tree("b"));
    expect(screen.getByLabelText<HTMLInputElement>("Lừa đảo").checked).toBe(false);
    expect(screen.getByLabelText<HTMLTextAreaElement>("Ghi chú (không bắt buộc)").value).toBe("");
  });

  it("does not close anything when the answer arrives after the form is gone", async () => {
    let answer: (response: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) =>
        init?.method === "POST"
          ? new Promise<Response>((resolve) => (answer = resolve))
          : Promise.resolve(new Response(JSON.stringify({ items: [] }))),
      ),
    );
    const onClose = vi.fn();
    const view = render(tree("token", onClose));
    fireEvent.click(screen.getByLabelText("Khác"));
    send();
    view.rerender(tree("token", onClose, <p>map</p>));
    await act(async () =>
      answer(new Response(JSON.stringify({ reportId: "r1" }), { status: 201 })),
    );
    expect(screen.getByText("Đã gửi báo cáo. Cảm ơn bạn.")).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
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
