// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Place, Room, RoomDetails } from "@/types/room";
import { ActionButtons } from "./ActionButtons";
import { AmenitiesList } from "./AmenitiesList";
import { DetailSection } from "./DetailSection";
import { DetailsSkeleton } from "./DetailsSkeleton";
import { FeesTable } from "./FeesTable";
import { HostCard } from "./HostCard";
import { LocationSection } from "./LocationSection";
import { MobileActionBar } from "./MobileActionBar";
import { RoomDetailsPhoto } from "./RoomDetailsPhoto";
import { TitleBlock } from "./TitleBlock";

// Leaflet needs a real layout, so the preview map is replaced by its props.
vi.mock("@/features/map/components/MiniMap", () => ({
  MiniMap: ({ destination, onOpen }: { destination: Place | null; onOpen: () => void }) => (
    <button type="button" onClick={onOpen}>
      Bản đồ nhỏ đến {destination?.n ?? "không có"}
    </button>
  ),
}));

const room: Room = {
  id: "room-1",
  name: "Phòng cạnh công viên",
  addr: "2 Hải Triều",
  district: "Quận 1",
  price: 3_800_000,
  area: 22,
  dims: "4 × 5,5 m",
  lat: 10.77456,
  lng: 106.70001,
  amen: ["Máy lạnh"],
  fees: { e: 3800, w: null, i: 0, p: 100_000 },
  dep: 1,
  pros: "Gần trường",
  cons: "Hẻm nhỏ",
  host: "Chị Lan",
  phone: "0909412128",
  images: ["https://example.test/room.png"],
};

const details: RoomDetails = {
  typeLabel: "Phòng trọ",
  updatedDate: "15/12/2026",
  updatedTime: "09:30",
  address: "2 Hải Triều, Quận 1",
  facts: [{ icon: "square_foot", label: "22 m²" }],
  amenities: [
    { icon: "ac_unit", label: "Máy lạnh", available: true },
    { icon: "elevator", label: "Thang máy", available: false },
  ],
  rules: [],
  fees: [
    { icon: "bolt", label: "Điện", value: "3.800đ", unit: "/kWh" },
    { icon: "wifi", label: "Internet", value: "Miễn phí", unit: "" },
  ],
  deposit: "1 tháng",
  host: {
    name: "Chị Lan",
    initial: "L",
    phone: "0909412128",
    masked: "0909 ••• •28",
    zalo: "0909412128",
  },
  source: { name: "Homie", url: "https://example.com/post" },
};

const handlers = () => ({ onSave: vi.fn(), onToggleCompare: vi.fn(), onOpenMap: vi.fn() });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

afterEach(cleanup);

describe("ActionButtons and MobileActionBar", () => {
  it("offers to save and compare a room that is not selected, one callback per button", () => {
    const on = handlers();
    render(<ActionButtons compared={false} saved={false} {...on} />);
    press(/^(favorite)?\s*Lưu$/);
    expect(on.onSave).toHaveBeenCalledTimes(1);
    expect(on.onToggleCompare).not.toHaveBeenCalled();
    press(/Thêm vào so sánh/);
    expect(on.onToggleCompare).toHaveBeenCalledTimes(1);
    press(/Xem bản đồ/);
    expect(on.onOpenMap).toHaveBeenCalledTimes(1);
  });

  it("shows the saved and compared state", () => {
    render(<ActionButtons compared saved {...handlers()} />);
    const save = screen.getByRole("button", { name: /Đã lưu/ });
    expect(save.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /Đã thêm vào so sánh/ })).toBeTruthy();
  });

  it("shows the price on the mobile bar and hides the score of an unanalyzed room", () => {
    render(
      <MobileActionBar
        room={room}
        score={undefined}
        compared={false}
        saved={false}
        {...handlers()}
      />,
    );
    expect(screen.getByText("3.800.000đ")).toBeTruthy();
    expect(screen.queryByLabelText(/Điểm phù hợp/)).toBeNull();
  });

  it("still shows a score of 0 on the mobile bar", () => {
    render(
      <MobileActionBar room={room} score={0} compared={false} saved={false} {...handlers()} />,
    );
    expect(screen.getByLabelText("Điểm phù hợp 0 trên 100")).toBeTruthy();
  });
});

describe("AmenitiesList and FeesTable", () => {
  it("marks only the missing amenity as unavailable", () => {
    render(<AmenitiesList amenities={details.amenities} />);
    const [first, second] = screen.getAllByRole("listitem");
    expect(first?.textContent).toContain("Máy lạnh");
    expect(first?.textContent).not.toContain("(không có)");
    expect(second?.textContent).toContain("Thang máy(không có)");
  });

  it("renders an empty list when the listing names no amenity", () => {
    render(<AmenitiesList amenities={[]} />);
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("lists every fee with its unit, then the deposit", () => {
    const { container } = render(<FeesTable details={details} />);
    expect(container.textContent).toContain("3.800đ/kWh");
    expect(container.textContent).toContain("Miễn phí");
    expect(container.textContent).toMatch(/Tiền cọc1 tháng$/);
  });

  it("keeps the deposit row when no fee is known", () => {
    render(<FeesTable details={{ ...details, fees: [] }} />);
    expect(screen.getByText("Tiền cọc")).toBeTruthy();
    expect(screen.queryByText("Điện")).toBeNull();
  });
});

describe("HostCard", () => {
  it("masks the phone number until the seeker asks for it", () => {
    const onRevealPhone = vi.fn();
    const { rerender } = render(
      <HostCard host={details.host} phoneVisible={false} onRevealPhone={onRevealPhone} />,
    );
    expect(screen.queryByText("0909412128")).toBeNull();
    press(/Hiện số 0909 ••• •28/);
    expect(onRevealPhone).toHaveBeenCalledTimes(1);
    rerender(<HostCard host={details.host} phoneVisible onRevealPhone={onRevealPhone} />);
    expect(screen.getByRole("button", { name: /0909412128/ })).toBeTruthy();
  });

  it("leaves out the phone button and the Zalo line when the host gave neither", () => {
    const host = { ...details.host, phone: "", masked: "", zalo: "" };
    render(<HostCard host={host} phoneVisible={false} onRevealPhone={vi.fn()} />);
    expect(screen.getByText("Chị Lan")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/Zalo/)).toBeNull();
  });
});

describe("LocationSection", () => {
  const show = (destination: Place | null) => {
    const onOpenMap = vi.fn();
    const onCopyAddress = vi.fn();
    render(<LocationSection {...{ room, details, destination, onOpenMap, onCopyAddress }} />);
    return { onOpenMap, onCopyAddress };
  };

  it("shows the address and the coordinates with four decimals and a comma", () => {
    show(null);
    expect(screen.getByText(/2 Hải Triều, Quận 1/)).toBeTruthy();
    expect(screen.getByText(/Tọa độ: 10,7746° B, 106,7000° Đ/)).toBeTruthy();
    expect(screen.getByText("Bản đồ nhỏ đến không có")).toBeTruthy();
  });

  it("opens the large map from the preview and the button, and copies the address", () => {
    const on = show({ n: "ĐH Bách Khoa", a: "Quận 10", lat: 10.77, lng: 106.66 });
    press("Bản đồ nhỏ đến ĐH Bách Khoa");
    press(/Xem bản đồ lớn/);
    expect(on.onOpenMap).toHaveBeenCalledTimes(2);
    press(/Sao chép địa chỉ/);
    expect(on.onCopyAddress).toHaveBeenCalledTimes(1);
  });
});

describe("TitleBlock, photo, section and skeleton", () => {
  it("shows the heading data and separates sharing from reporting", () => {
    const onShare = vi.fn();
    const onReport = vi.fn();
    render(<TitleBlock {...{ room, details, onShare, onReport }} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Phòng cạnh công viên");
    expect(screen.getByText("Phòng trọ")).toBeTruthy();
    expect(screen.getByText("Cập nhật 15/12/2026 lúc 09:30")).toBeTruthy();
    expect(screen.getByText("22 m²")).toBeTruthy();
    press("Chia sẻ phòng");
    expect(onShare).toHaveBeenCalledTimes(1);
    expect(onReport).not.toHaveBeenCalled();
    press("Báo cáo tin");
    expect(onReport).toHaveBeenCalledTimes(1);
  });

  it("shows no type tag when the type is unknown", () => {
    render(
      <TitleBlock
        room={room}
        details={{ ...details, typeLabel: "", facts: [] }}
        onShare={vi.fn()}
        onReport={vi.fn()}
      />,
    );
    expect(screen.queryByText("Phòng trọ")).toBeNull();
    expect(screen.queryByText("22 m²")).toBeNull();
  });

  it("captions a photo, and captions nothing when the room has none", () => {
    const { container, rerender } = render(<RoomDetailsPhoto images={room.images} />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(room.images[0]);
    expect(screen.getByText("Ảnh minh họa")).toBeTruthy();
    rerender(<RoomDetailsPhoto />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.queryByText("Ảnh minh họa")).toBeNull();
  });

  it("falls back to the placeholder when the photo cannot be loaded", () => {
    const { container } = render(<RoomDetailsPhoto images={["https://example.test/broken.png"]} />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows the selected image from an ordered gallery", () => {
    const images = ["https://example.test/cover.png", "https://example.test/room.png"];
    render(<RoomDetailsPhoto images={images} />);
    expect(screen.getByRole("img", { name: "Ảnh phòng 1" }).getAttribute("src")).toBe(images[0]);
    const second = screen.getByRole("button", { name: "Xem ảnh 2 trên 2" });
    fireEvent.click(second);
    expect(second.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("img", { name: "Ảnh phòng 2" }).getAttribute("src")).toBe(images[1]);
    expect(screen.getByText("Ảnh 2 / 2")).toBeTruthy();
  });

  it("titles a section and announces loading", () => {
    render(
      <>
        <DetailSection title="Nội quy">Không hút thuốc</DetailSection>
        <DetailsSkeleton />
      </>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Nội quy" })).toBeTruthy();
    expect(screen.getByText("Không hút thuốc")).toBeTruthy();
    expect(screen.getByRole("status", { name: "Đang tải thông tin phòng" })).toBeTruthy();
  });
});
