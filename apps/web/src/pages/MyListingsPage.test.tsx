import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/app/providers/ToastProvider";
import { MyListingsPage } from "./MyListingsPage";

function renderPage(accessToken: string | null) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <MyListingsPage accessToken={accessToken} />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("MyListingsPage (UC2.11 & UC2.13)", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows empty state when the provider has no listings", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ items: [] }), { status: 200 }),
    );

    renderPage("valid-token");

    expect(await screen.findByText(/Bạn chưa có tin đăng nào/)).toBeTruthy();
  });

  it("lists provider rooms, cancels removal without calling DELETE, and removes on confirm", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [
              {
                id: "room-1",
                title: "Phòng trọ Quận 10",
                address: "123 Lý Thường Kiệt, Quận 10",
                price: 3500000,
                status: "AVAILABLE",
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    renderPage("valid-token");

    expect(await screen.findByText("Phòng trọ Quận 10")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Gỡ tin/i }));
    expect(await screen.findByText("Xác nhận gỡ tin đăng")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Gỡ tin/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Xác nhận gỡ" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1]?.[0]).toContain("/api/v1/listings/room-1");
      expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ method: "DELETE" });
    });
    expect(await screen.findByText(/Bạn chưa có tin đăng nào/)).toBeTruthy();
  });

  it("opens the edit page and switches a room between rented and available (UC2.12)", async () => {
    const room = {
      id: "room-1",
      title: "Phòng trọ Quận 10",
      address: "123 Lý Thường Kiệt, Quận 10",
      price: 3500000,
      status: "AVAILABLE",
    };
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ items: [room] }))
      .mockResolvedValueOnce(Response.json({ room: { ...room, status: "RENTED" } }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));
    render(
      <MemoryRouter initialEntries={["/tin-cua-toi"]}>
        <ToastProvider>
          <Routes>
            <Route path="/tin-cua-toi" element={<MyListingsPage accessToken="valid-token" />} />
            <Route path="/tin-cua-toi/:id/sua" element={<h1>Sửa tin</h1>} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Đánh dấu đã thuê" }));
    expect(await screen.findByText("Đã cho thuê")).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[1] ?? [];
    expect(String(url)).toBe("/api/v1/listings/room-1");
    expect(init?.method).toBe("PATCH");
    expect(JSON.parse(String(init?.body))).toEqual({ status: "RENTED" });

    fireEvent.click(screen.getByRole("button", { name: "Mở lại tin" }));
    expect(await screen.findByText(/Chưa cập nhật được trạng thái/)).toBeTruthy();
    expect(screen.getByText("Đã cho thuê")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Sửa/ }));
    expect(await screen.findByRole("heading", { name: "Sửa tin" })).toBeTruthy();
  });
});
