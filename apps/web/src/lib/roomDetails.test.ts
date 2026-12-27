import { describe, expect, it } from "vitest";
import type { RoomDetailsDto } from "../../../api/src/modules/rooms/room.mapper";
import { ApiError, errorMessage } from "./apiError";
import { buildRoomDetails } from "./roomDetails";

const dto: RoomDetailsDto = {
  rules: [],
  id: "65f0d1000000000000000001",
  title: "Căn hộ studio",
  address: "Khu A, Quận 1",
  district: "Quận 1",
  price: 6_700_000,
  area: 28,
  amenities: ["Máy lạnh"],
  images: [],
  lat: 10.77,
  lng: 106.69,
  status: "AVAILABLE",
  fees: { electricity: null, water: 0, internet: 100_000, parking: null },
  depositMonths: 0.5,
  dimensions: "4 × 7 m",
  roomType: "CAN_HO",
  pros: "",
  cons: "",
  host: { name: "Liên hệ mẫu 001", phone: "000 000 0000", zalo: "" },
  source: { name: "Dữ liệu demo Homie", url: "https://example.invalid/1" },
  updatedAt: "2026-11-28T08:00:00.000Z",
};

describe("room page data", () => {
  const details = buildRoomDetails(dto);

  it("shows only the amenities the API listed", () => {
    expect(details.amenities.map((a) => a.label)).toEqual(["Máy lạnh"]);
  });

  it("uses the room type of the API", () => {
    expect(details.typeLabel).toBe("Căn hộ");
    expect(details.facts.map((f) => f.label)).toEqual(["28 m²", "4 × 7 m", "Căn hộ"]);
  });

  it("invents nothing", () => {
    expect(Object.keys(details).sort()).toEqual(
      [
        "address",
        "amenities",
        "deposit",
        "facts",
        "fees",
        "host",
        "rules",
        "source",
        "typeLabel",
        "updatedDate",
        "updatedTime",
      ].sort(),
    );
    expect(details.address).toBe(dto.address);
    expect(details.rules).toEqual([]);
    expect(JSON.stringify(details)).not.toMatch(/Wi-Fi|Máy nước nóng|Siêu thị|hợp đồng|HM-2026/);
  });

  it("marks unknown and free fees", () => {
    expect(details.fees.map((f) => f.value)).toEqual([
      "Chưa rõ",
      "Miễn phí",
      "100.000đ",
      "Chưa rõ",
    ]);
    expect(details.deposit).toBe("0,5 tháng tiền phòng");
  });
});

describe("contract errors", () => {
  it.each([
    [new ApiError(400, "VALIDATION_ERROR"), "chưa hợp lệ"],
    [new ApiError(404, "NOT_FOUND"), "không còn tồn tại"],
    [new ApiError(410, "ROOM_RENTED"), "đã được thuê"],
    [new ApiError(422, "UNPROCESSABLE_ENTITY"), "tối đa 3 điểm"],
    [new ApiError(422, "QUERY_NOT_UNDERSTOOD"), "Chưa hiểu yêu cầu"],
  ])("explains %o", (error, text) => {
    expect(errorMessage(error)).toContain(text);
  });

  it("uses the fallback for a network failure", () => {
    expect(errorMessage(new TypeError("offline"), "mất mạng")).toBe("mất mạng");
  });
});
