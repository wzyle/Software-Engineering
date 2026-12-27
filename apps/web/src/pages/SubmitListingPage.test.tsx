// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/app/providers/ToastProvider";
import { AccountProvider } from "@/features/auth/AccountProvider";
import { AccountPage } from "@/features/auth/AccountPages";
import { SubmitListingRoute } from "@/features/listings/ListingRoutes";
import { createListing, uploadListingPhoto } from "@/features/listings/listingApi";
import { ApiError } from "@/lib/apiError";
import type { ListingSession } from "@/features/listings/useListingSave";
import { SubmitListingPage } from "./SubmitListingPage";

vi.mock("@/features/listings/listingApi", () => ({
  createListing: vi.fn(),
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
const useUpload = vi.mocked(uploadListingPhoto);
const useCreate = vi.mocked(createListing);

function page(session: ListingSession | null = provider) {
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={["/", "/dang-tin"]}>
        <Routes>
          <Route path="/" element={<h1>Trang trước</h1>} />
          <Route path="/dang-tin" element={<SubmitListingPage session={session} />} />
          <Route path="/tin-cua-toi" element={<h1>Tin của tôi</h1>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

function fillFields() {
  const fields = [
    [/tiêu đề/i, "Phòng cạnh công viên"],
    [/giá thuê/i, "3200000"],
    [/diện tích/i, "22,5"],
    [/^Địa chỉ/, "2 Hải Triều"],
    [/^Quận\/huyện/, "Quận 1"],
    [/tên người liên hệ/i, "Bảo Thi"],
    [/^Số điện thoại/, "0909 412 128"],
    [/^Zalo$/i, "https://zalo.me/contact"],
    [/^Link nguồn/, "https://example.com/tin-dang/1"],
    [/^Nội quy$/i, "Không hút thuốc"],
  ] as const;
  for (const [label, value] of fields)
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.change(screen.getByLabelText(/Loại phòng/i), { target: { value: "PHONG_TRO" } });
  fireEvent.click(screen.getByLabelText("Máy lạnh"));
}

function selectFile(type = "image/png") {
  const file = new File(["image bytes"], "room.png", { type });
  fireEvent.change(screen.getByLabelText("Chọn ảnh phòng"), { target: { files: [file] } });
  return file;
}

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Đăng tin" }));

const dialogPrototype = HTMLDialogElement.prototype;
const { showModal, close } = dialogPrototype;

beforeEach(() => {
  // jsdom does not implement the native dialog methods used by the account form.
  dialogPrototype.showModal = function () {
    this.setAttribute("open", "");
  };
  dialogPrototype.close = function () {
    this.removeAttribute("open");
  };
  localStorage.clear();
  useUpload.mockReset().mockResolvedValue(photo);
  useCreate
    .mockReset()
    .mockResolvedValue({ room: { id: "room-id" } } as Awaited<ReturnType<typeof createListing>>);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Object.assign(dialogPrototype, { showModal, close });
});

describe("UC2.14 submit listing page", () => {
  it("uses the account session to submit and immediately loads the provider's real list route", async () => {
    const slow = { timeout: 10_000 }; // the whole login-to-list flow is slow under coverage load
    const fetchLocal = vi.fn<typeof fetch>(async (input, init) => {
      if (String(input).endsWith("/auth/login")) {
        return Response.json({
          accessToken: provider.accessToken,
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
          user: {
            id: "provider-id",
            fullName: "Bảo Thi",
            email: "provider@example.test",
            role: "LISTING_PROVIDER",
          },
        });
      }
      if (String(input).endsWith("/me/listings")) {
        expect(new Headers(init?.headers).get("Authorization")).toBe(
          `Bearer ${provider.accessToken}`,
        );
        return Response.json({
          items: [
            {
              id: "room-id",
              title: "Phòng cạnh công viên",
              address: "2 Hải Triều",
              price: 3200000,
              status: "AVAILABLE",
            },
          ],
        });
      }
      throw new Error(`Unexpected request to ${String(input)}`);
    });
    vi.stubGlobal("fetch", fetchLocal);
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={["/dang-tin"]}>
          <AccountProvider>
            <Routes>
              <Route path="/dang-tin" element={<SubmitListingRoute />} />
              <Route path="/tin-cua-toi" element={<AccountPage page="listings" />} />
            </Routes>
          </AccountProvider>
        </MemoryRouter>
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập để đăng tin" }));
    const dialog = await screen.findByRole("dialog", {}, slow);
    fireEvent.change(within(dialog).getByLabelText(/^Email/), {
      target: { value: "provider@example.test" },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Mật khẩu/), {
      target: { value: "example-pass" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Đăng nhập" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), slow);
    fillFields();
    const file = selectFile();
    submit();
    expect(await screen.findByRole("heading", { name: "Phòng cạnh công viên" }, slow)).toBeTruthy();
    expect(useUpload).toHaveBeenCalledWith(file, provider.accessToken);
    expect(useCreate).toHaveBeenCalledWith(
      expect.objectContaining({ images: [photo] }),
      provider.accessToken,
    );
    expect(fetchLocal.mock.calls.map(([url]) => String(url))).toEqual([
      "/api/v1/auth/login",
      "/api/v1/me/listings",
    ]);
  }, 30_000);

  it("uploads a selected photo before publishing and redirects to the configured listings page", async () => {
    page();
    fillFields();
    const file = selectFile();
    submit();
    expect(await screen.findByRole("heading", { name: "Tin của tôi" })).toBeTruthy();
    expect(useUpload).toHaveBeenCalledWith(file, provider.accessToken);
    expect(useCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Phòng cạnh công viên",
        area: 22.5,
        amenities: ["Máy lạnh"],
        rules: ["Không hút thuốc"],
        images: [photo],
        price: 3_200_000,
        host: { name: "Bảo Thi", phone: "0909412128", zalo: "https://zalo.me/contact" },
        sourceUrl: "https://example.com/tin-dang/1",
      }),
      provider.accessToken,
    );
  });

  it("marks invalid fields and rejects an unsupported photo before calling the API", () => {
    page();
    selectFile("image/gif");
    expect(screen.getByText(/Ảnh phải là JPG/)).toBeTruthy();
    submit();
    expect(screen.getByText("Nhập tiêu đề tin đăng.")).toBeTruthy();
    expect(screen.getByText("Nhập số điện thoại.")).toBeTruthy();
    expect(screen.getByText("Nhập link nguồn tin đăng.")).toBeTruthy();
    expect(screen.getByText(/Còn \d+ mục cần sửa/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/tiêu đề/i), { target: { value: "Phòng" } });
    fireEvent.change(screen.getByLabelText(/^Số điện thoại/), { target: { value: "12345" } });
    fireEvent.change(screen.getByLabelText(/^Link nguồn/), { target: { value: "abc" } });
    submit();
    expect(screen.getByText("Tiêu đề cần ít nhất 10 ký tự.")).toBeTruthy();
    expect(screen.getByText(/Số điện thoại cần 10 chữ số/)).toBeTruthy();
    expect(screen.getByText("Link chưa đúng định dạng.")).toBeTruthy();
    expect(useUpload).not.toHaveBeenCalled();
    expect(useCreate).not.toHaveBeenCalled();
  });

  it("offers a manual pin after 422 and reuses the successful upload on retry", async () => {
    useCreate.mockRejectedValueOnce(new ApiError(422, "LOCATION_UNRESOLVED"));
    page();
    fillFields();
    selectFile();
    submit();
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringMatching(/Chưa xác định được tọa độ/i),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Đặt ghim thử" }));
    expect(screen.getByRole("button", { name: "Đặt ghim thử" })).toBeTruthy();
    submit();
    await screen.findByRole("heading", { name: "Tin của tôi" });
    expect(useUpload).toHaveBeenCalledTimes(1);
    expect(useCreate).toHaveBeenLastCalledWith(
      expect.objectContaining({ location: { lat: 10.8, lng: 106.7 } }),
      provider.accessToken,
    );
  });

  it("preserves the draft and never publishes when the photo upload fails", async () => {
    useUpload.mockRejectedValueOnce(new ApiError(500, "INTERNAL_ERROR"));
    page();
    fillFields();
    selectFile();
    submit();
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringMatching(/Chưa tải được ảnh/i),
    );
    expect((screen.getByLabelText(/tiêu đề/i) as HTMLInputElement).value).toBe(
      "Phòng cạnh công viên",
    );
    expect(useCreate).not.toHaveBeenCalled();
  });

  it("lets the user keep editing or delete the draft on cancel without writing anything", async () => {
    page();
    fillFields();
    selectFile();
    const cancel = () => fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    cancel();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Tiếp tục chỉnh sửa" }),
    );
    expect(screen.getByDisplayValue("Phòng cạnh công viên")).toBeTruthy();
    cancel();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Xóa bản nháp" }),
    );
    await screen.findByRole("heading", { name: "Trang trước" });
    expect(useUpload).not.toHaveBeenCalled();
    expect(useCreate).not.toHaveBeenCalled();
    cleanup();
    page();
    expect(screen.getByLabelText(/tiêu đề/i)).toHaveProperty("value", "");
  });

  it("keeps an unsent draft per account across visits, without photos", async () => {
    const owner = { ...provider, user: { ...provider.user, id: "provider-1" } };
    page(owner);
    fillFields();
    selectFile();
    fireEvent.change(screen.getByLabelText(/Mô tả phòng/), { target: { value: "Phòng 20m2" } });
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Giữ nháp và thoát" }),
    );
    await screen.findByRole("heading", { name: "Trang trước" });
    cleanup();

    // Another account on the same browser does not see it.
    page({ ...provider, user: { ...provider.user, id: "provider-2" } });
    expect(screen.getByLabelText(/tiêu đề/i)).toHaveProperty("value", "");
    cleanup();

    page(owner);
    expect(screen.getByText(/Đã mở lại bản nháp/)).toBeTruthy();
    expect(screen.getByDisplayValue("Phòng cạnh công viên")).toBeTruthy();
    expect(screen.getByDisplayValue("3.200.000")).toBeTruthy();
    expect(screen.getByDisplayValue("Phòng 20m2")).toBeTruthy();
    expect(screen.getByLabelText("Máy lạnh")).toHaveProperty("checked", true);
    expect(screen.getByText("0/8 ảnh")).toBeTruthy();

    selectFile();
    submit();
    await screen.findByRole("heading", { name: "Tin của tôi" });
    cleanup();
    page(owner);
    expect(screen.queryByText(/Đã mở lại bản nháp/)).toBeNull();
    expect(screen.getByLabelText(/tiêu đề/i)).toHaveProperty("value", "");
  });

  it("never shows or saves one account's typing for the next person after sign-out", () => {
    const account = (id: string) => ({ ...provider, user: { ...provider.user, id } });
    const view = (session: ListingSession | null) => (
      <ToastProvider>
        <MemoryRouter>
          <SubmitListingPage session={session} />
        </MemoryRouter>
      </ToastProvider>
    );
    const { rerender } = render(view(account("provider-1")));
    fireEvent.change(screen.getByLabelText(/tiêu đề/i), {
      target: { value: "Phòng của chủ trọ thứ nhất" },
    });
    rerender(view(null));
    expect(screen.getByLabelText(/tiêu đề/i)).toHaveProperty("value", "");
    rerender(view(account("provider-2")));
    expect(screen.getByLabelText(/tiêu đề/i)).toHaveProperty("value", "");
    cleanup();

    page(account("provider-2"));
    expect(screen.getByLabelText(/tiêu đề/i)).toHaveProperty("value", "");
    cleanup();
    page(account("provider-1"));
    expect(screen.getByDisplayValue("Phòng của chủ trọ thứ nhất")).toBeTruthy();
  });

  it("starts over from a restored draft", () => {
    page();
    fireEvent.change(screen.getByLabelText(/tiêu đề/i), {
      target: { value: "Phòng gần chợ Bà Chiểu" },
    });
    cleanup();
    page();
    fireEvent.click(screen.getByRole("button", { name: "Xóa nháp, nhập lại" }));
    expect(screen.getByLabelText(/tiêu đề/i)).toHaveProperty("value", "");
    cleanup();
    page();
    expect(screen.queryByText(/Đã mở lại bản nháp/)).toBeNull();
  });

  it("formats the rent with dots and keeps at most 8 photos with the first as cover", () => {
    page();
    fireEvent.change(screen.getByLabelText(/giá thuê/i), { target: { value: "3800000" } });
    expect((screen.getByLabelText(/giá thuê/i) as HTMLInputElement).value).toBe("3.800.000");
    const files = Array.from(
      { length: 9 },
      (_, index) => new File(["x"], `room-${index}.png`, { type: "image/png" }),
    );
    fireEvent.change(screen.getByLabelText("Chọn ảnh phòng"), { target: { files } });
    expect(screen.getByText("8/8 ảnh")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("Tối đa 8 ảnh mỗi tin.");
    expect(screen.getAllByText("Ảnh bìa")).toHaveLength(1);
    expect(screen.queryByLabelText("Chọn ảnh phòng")).toBeNull();
  });

  it("does not upload when a provider session is missing", async () => {
    page(null);
    fillFields();
    selectFile();
    submit();
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Vui lòng đăng nhập"),
    );
    expect(useUpload).not.toHaveBeenCalled();
  });
});

describe("UC2.14 natural-language description", () => {
  it("fills the form from the description and leaves the photos to the owner", () => {
    render(
      <ToastProvider>
        <MemoryRouter>
          <SubmitListingPage session={provider} />
        </MemoryRouter>
      </ToastProvider>,
    );
    const fill = screen.getByRole("button", { name: "Điền tự động" }) as HTMLButtonElement;
    expect(fill.disabled).toBe(true);
    const description = screen.getByLabelText(/Mô tả phòng bằng một đoạn văn/);
    fireEvent.change(description, {
      target: {
        value:
          "Cho thuê phòng trọ 25m2 ở 12 Nguyễn Trãi, Quận 5, giá 3,5 triệu. Có máy giặt. Liên hệ Lan 0901234567",
      },
    });
    fireEvent.click(fill);
    expect((screen.getByLabelText(/giá thuê/i) as HTMLInputElement).value).toBe("3.500.000");
    expect((screen.getByLabelText(/^Địa chỉ/) as HTMLInputElement).value).toBe("12 Nguyễn Trãi");
    expect((screen.getByLabelText(/Loại phòng/i) as HTMLSelectElement).value).toBe("PHONG_TRO");
    expect((screen.getByLabelText("Máy giặt") as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole("status").textContent).toMatch(/Đã điền \d+ mục/);
    expect(screen.getAllByText("Đã điền tự động, bạn có thể sửa.").length).toBeGreaterThan(3);
    fireEvent.change(screen.getByLabelText(/giá thuê/i), { target: { value: "3600000" } });
    expect((screen.getByLabelText(/giá thuê/i) as HTMLInputElement).value).toBe("3.600.000");

    fireEvent.click(screen.getByRole("button", { name: "Dùng đoạn mẫu" }));
    fireEvent.click(fill);
    expect((screen.getByLabelText(/^Điện/) as HTMLInputElement).value).toBe("3.800");
    expect((screen.getByLabelText(/^Quận\/huyện/) as HTMLSelectElement).value).toBe("Quận 10");
    expect((screen.getByLabelText(/^Giữ xe/) as HTMLInputElement).value).toBe("0");

    fireEvent.change(description, { target: { value: "xin chào" } });
    fireEvent.click(fill);
    expect(screen.getByRole("status").textContent).toMatch(/Chưa nhận ra thông tin nào/);
    expect((screen.getByLabelText(/giá thuê/i) as HTMLInputElement).value).toBe("3.800.000");
  });
});
