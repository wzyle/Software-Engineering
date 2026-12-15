import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { ToastProvider } from "@/app/providers/ToastProvider";
import { AccountProvider } from "@/features/auth/AccountProvider";
import { DestinationBar } from "./destination/DestinationBar";
import { Header } from "./layout/Header";
import { RoomCard } from "./rooms/RoomCard";
import { toRoom } from "@/services/searchApi";
import { placeHistoryStore } from "@/services/browserStores";
const place = { n: "Campus", a: "Q5", lat: 10, lng: 106 };
const dest = { ...place, priority: 2 as const };
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  placeHistoryStore.set([]);
});
function mountBar(active = false) {
  const change = vi.fn();
  render(
    <ToastProvider>
      <DestinationBar destinations={active ? [dest] : []} options={[place]} onChange={change} />
    </ToastProvider>,
  );
  return change;
}
function search() {
  fireEvent.click(screen.getByText("Đặt nơi đi học/đi làm"));
  fireEvent.click(screen.getByText("Tìm địa điểm khác"));
}
const submit = () => fireEvent.click(screen.getByText("Xác nhận"));
it("adds a quick choice to the user's recent destinations", () => {
  const change = mountBar();
  fireEvent.click(screen.getByText("Đặt nơi đi học/đi làm"));
  fireEvent.click(screen.getByText(place.n));
  expect(change).toHaveBeenCalledWith({ kind: "add", place });
  expect(placeHistoryStore.getSnapshot()).toContainEqual(place);
});
it("updates priority and removes the selected destination", () => {
  const change = mountBar(true);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "3" } });
  expect(change).toHaveBeenCalledWith(expect.objectContaining({ priority: 3 }));
  fireEvent.click(screen.getByLabelText("Bỏ điểm đến Campus"));
  expect(change).toHaveBeenLastCalledWith({ kind: "remove", name: place.n });
});
it("validates blank input and confirms a suggestion without another lookup", async () => {
  const request = vi
    .fn()
    .mockResolvedValue(Response.json([{ name: place.n, address: place.a, lat: 10, lng: 106 }]));
  vi.stubGlobal("fetch", request);
  const change = mountBar();
  search();
  submit();
  expect(screen.getByText("Nhập tên địa điểm hoặc địa chỉ.")).toBeTruthy();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Camp" } });
  fireEvent.click(await screen.findByText("Campus"));
  submit();
  expect(request).toHaveBeenCalledTimes(1);
  expect(change).toHaveBeenCalledWith({ kind: "add", place });
});
it("shows ambiguous map results and waits for an explicit choice", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(
      Response.json(["North", "South"].map((name) => ({ name, address: "Q5", lat: 10, lng: 106 }))),
    );
  vi.stubGlobal("fetch", request);
  const change = mountBar();
  search();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "q" } });
  submit();
  expect(await screen.findByText(/Có nhiều địa điểm/)).toBeTruthy();
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("South"));
  submit();
  expect(change).toHaveBeenCalledWith({ kind: "add", place: { ...place, n: "South" } });
});
it("supports clearing recent places and cancelling", () => {
  placeHistoryStore.set([place]);
  const change = mountBar();
  search();
  fireEvent.click(screen.getByText("Xóa lịch sử"));
  expect(placeHistoryStore.getSnapshot()).toEqual([]);
  fireEvent.click(screen.getByText("Hủy"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(change).not.toHaveBeenCalled();
});
it.each([true, false])("shows the active route in narrow layout %s", (matches: boolean) => {
  vi.stubGlobal("matchMedia", () => ({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(
    <MemoryRouter initialEntries={["/phong/1"]}>
      <ToastProvider>
        <AccountProvider>
          <Header />
        </AccountProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
  if (matches) fireEvent.click(screen.getByLabelText("Mở menu"));
  expect(screen.getByText("Tìm phòng").closest("a")?.getAttribute("aria-current")).toBe("page");
  if (matches) {
    fireEvent.click(screen.getByLabelText("Đóng menu"));
    expect(screen.queryByRole("dialog")).toBeNull();
  }
});
it("keeps a zero match score and allows saving from the card", () => {
  const toggle = vi.fn();
  const room = toRoom({
    id: "1",
    title: "Studio",
    price: 4000000,
    area: 20,
    images: [],
    address: "Q5",
    district: "Q5",
    amenities: [],
    lat: 10,
    lng: 106,
    status: "AVAILABLE",
  });
  render(
    <MemoryRouter>
      <RoomCard room={room} score={0} commuteText="10 min" saved={false} onToggleSave={toggle} />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("Điểm phù hợp 0 trên 100")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Lưu phòng"));
  expect(toggle).toHaveBeenCalledOnce();
});
