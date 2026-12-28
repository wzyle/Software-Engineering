// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/app/providers/ToastProvider";
import {
  getOwnListing,
  updateListing,
  uploadListingPhoto,
  type OwnListing,
} from "@/features/listings/listingApi";
import { ApiError } from "@/lib/apiError";
import { EditListingPage } from "./EditListingPage";

vi.mock("@/features/listings/listingApi", () => ({
  createListing: vi.fn(),
  getOwnListing: vi.fn(),
  updateListing: vi.fn(),
  uploadListingPhoto: vi.fn(),
}));
vi.mock("@/features/listings/ListingPinMap", () => ({
  ListingPinMap: ({ onPick }: { onPick: (point: { lat: number; lng: number }) => void }) => (
    <button type="button" onClick={() => onPick({ lat: 10.8, lng: 106.7 })}>
      Đặt ghim thử
    </button>
  ),
}));

const provider = { accessToken: "fixture-token", user: { role: "LISTING_PROVIDER" as const } };
const photo = { url: "https://example.test/room.png", publicId: "room" };
const owned: OwnListing = {
  images: [photo],
  room: {
    id: "room-1",
    title: "Phòng cạnh công viên",
    address: "2 Hải Triều",
    district: "Quận 1",
    price: 3_200_000,
    area: 22,
    amenities: ["Máy lạnh"],
    images: [photo.url],
    lat: 10.77,
    lng: 106.7,
    status: "AVAILABLE",
    rules: ["Không hút thuốc"],
    fees: { electricity: null, water: null, internet: null, parking: null },
    depositMonths: 1,
    dimensions: "",
    roomType: "PHONG_TRO",
    pros: "",
    cons: "",
    host: { name: "Bảo Thi", phone: "0901234567", zalo: null },
    source: { name: "Homie", url: "https://example.com/tin-dang/1" },
    updatedAt: "2026-12-15T00:00:00.000Z",
  },
};

function edit(session: typeof provider | null = provider) {
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={["/tin-cua-toi/room-1/sua"]}>
        <Routes>
          <Route
            path="/tin-cua-toi/:id/sua"
            element={<EditListingPage roomId="room-1" session={session} />}
          />
          <Route path="/tin-cua-toi" element={<h1>Tin của tôi</h1>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

beforeEach(() => {
  vi.mocked(getOwnListing).mockReset().mockResolvedValue(owned);
  vi.mocked(updateListing).mockReset().mockResolvedValue({ room: owned.room });
  vi.mocked(uploadListingPhoto).mockReset();
});
afterEach(cleanup);

describe("UC2.12 edit listing page", () => {
  it("fills the form from the owner's listing and saves only through PATCH", async () => {
    edit();
    const title = (await screen.findByLabelText(/tiêu đề/i)) as HTMLInputElement;
    expect(title.value).toBe("Phòng cạnh công viên");
    expect(getOwnListing).toHaveBeenCalledWith("room-1", "fixture-token", expect.anything());
    expect((screen.getByLabelText(/^Nội quy$/i) as HTMLTextAreaElement).value).toBe(
      "Không hút thuốc",
    );
    expect((screen.getByLabelText(/giá thuê/i) as HTMLInputElement).value).toBe("3.200.000");
    expect(screen.getByText(/Cập nhật lần cuối: 15\/12\/2026/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Điền tự động" })).toBeNull();
    const save = screen.getByRole("button", { name: "Lưu thay đổi" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/giá thuê/i), { target: { value: "3500000" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    expect(await screen.findByRole("heading", { name: "Tin của tôi" })).toBeTruthy();
    expect(uploadListingPhoto).not.toHaveBeenCalled();
    expect(updateListing).toHaveBeenCalledWith(
      "room-1",
      expect.objectContaining({
        price: 3_500_000,
        images: [photo],
        location: { lat: 10.77, lng: 106.7 },
      }),
      "fixture-token",
    );
  });

  it("drops the old pin when the address changes so the server can geocode again", async () => {
    edit();
    fireEvent.change(await screen.findByLabelText(/^Địa chỉ/), {
      target: { value: "10 Nguyễn Huệ" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    await waitFor(() => expect(updateListing).toHaveBeenCalled());
    expect(vi.mocked(updateListing).mock.calls[0]?.[1]).toHaveProperty("location", null);
  });

  it("sends a null pin after Bỏ ghim so the old pin is not kept", async () => {
    edit();
    fireEvent.click(await screen.findByRole("button", { name: "Bỏ ghim" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    await waitFor(() => expect(updateListing).toHaveBeenCalled());
    expect(vi.mocked(updateListing).mock.calls[0]?.[1]).toHaveProperty("location", null);
  });

  it("does not multiply stored decimal amounts", async () => {
    vi.mocked(getOwnListing).mockResolvedValueOnce({
      ...owned,
      room: { ...owned.room, fees: { ...owned.room.fees, electricity: 3.5 } },
    });
    edit();
    await screen.findByLabelText(/tiêu đề/i);
    expect((screen.getByLabelText(/^Điện/) as HTMLInputElement).value).toBe("4");
  });

  it("explains a listing that is not the owner's and asks a guest to sign in", async () => {
    vi.mocked(getOwnListing).mockRejectedValueOnce(new ApiError(404, "NOT_FOUND"));
    edit();
    expect((await screen.findByRole("alert")).textContent).toMatch(/Không tìm thấy tin/);
    cleanup();
    edit(null);
    expect(screen.getByText(/đăng nhập bằng tài khoản chủ trọ để sửa tin/)).toBeTruthy();
    expect(getOwnListing).toHaveBeenCalledTimes(1);
  });
});

describe("UC2.12 edit listing page - errors and leaving", () => {
  it("shows a loading placeholder, then recovers from a failed load", async () => {
    vi.mocked(getOwnListing).mockRejectedValueOnce(new ApiError(503));
    edit();
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Chưa tải được tin. Vui lòng thử lại.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByLabelText(/tiêu đề/i)).toBeTruthy();
    expect(getOwnListing).toHaveBeenCalledTimes(2);
  });

  it("returns to the list from the failure message", async () => {
    vi.mocked(getOwnListing).mockRejectedValueOnce(new ApiError(404));
    edit();
    fireEvent.click(await screen.findByRole("button", { name: "Về Tin của tôi" }));
    expect(screen.getByRole("heading", { name: "Tin của tôi" })).toBeTruthy();
  });

  it("reports the token of an expired session", async () => {
    vi.mocked(getOwnListing).mockRejectedValueOnce(new ApiError(401));
    const onSessionExpired = vi.fn();
    render(
      <ToastProvider>
        <MemoryRouter>
          <EditListingPage roomId="room-1" session={provider} onSessionExpired={onSessionExpired} />
        </MemoryRouter>
      </ToastProvider>,
    );
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledWith("fixture-token"));
  });

  it("leaves an unchanged form without asking and without saving", async () => {
    edit();
    await screen.findByLabelText(/tiêu đề/i);
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(await screen.findByRole("heading", { name: "Tin của tôi" })).toBeTruthy();
    expect(updateListing).not.toHaveBeenCalled();
  });

  it("keeps the edited values when the server refuses the change", async () => {
    vi.mocked(updateListing).mockRejectedValueOnce(new ApiError(500));
    edit();
    fireEvent.change(await screen.findByLabelText(/giá thuê/i), { target: { value: "3500000" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    expect(await screen.findByText("Chưa lưu thay đổi được. Bạn có thể thử lại.")).toBeTruthy();
    expect((screen.getByLabelText(/giá thuê/i) as HTMLInputElement).value).toBe("3.500.000");
  });
});
