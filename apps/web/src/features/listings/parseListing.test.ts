import { describe, expect, it } from "vitest";
import { parseListing } from "./parseListing";

describe("parseListing (đăng tin bằng ngôn ngữ tự nhiên)", () => {
  it("reads the usual fields from a free-text description", () => {
    const found = parseListing(
      "Cho thuê phòng trọ 25m2 ở 12 Nguyễn Trãi, Quận 5, giá 3,5 triệu/tháng. " +
        "Có máy lạnh, gác lửng, giờ giấc tự do. Không nuôi thú cưng. Liên hệ Lan 0901234567",
    );
    expect(found).toMatchObject({
      price: "3500000",
      area: "25",
      roomType: "PHONG_TRO",
      district: "Quận 5",
      address: "12 Nguyễn Trãi",
      phone: "0901234567",
      name: "Lan",
    });
    expect(found.amenities).toEqual(["Máy lạnh", "Gác lửng", "Giờ giấc tự do"]);
    expect(found.rules).toBe("Không nuôi thú cưng");
    expect(found.title).toBe("Phòng trọ · 25 m² · Quận 5");
  });

  it("reads the fees of the design sample (điện, nước, wifi, giữ xe)", () => {
    const found = parseListing(
      "Cho thuê phòng 22m2 có gác, máy lạnh, WC riêng ở 125/4 Tô Hiến Thành, Phường 13, Quận 10. " +
        "Giá 3,8 triệu/tháng. Điện 3.800đ/kWh, nước 100k/người, wifi 100k, giữ xe miễn phí. " +
        "Giờ giấc tự do. Liên hệ chị Lan 0909412128.",
    );
    expect(found).toMatchObject({
      price: "3800000",
      area: "22",
      district: "Quận 10",
      address: "125/4 Tô Hiến Thành, Phường 13",
      electricity: "3800",
      water: "100000",
      internet: "100000",
      parking: "0",
      phone: "0909412128",
    });
    expect(found.amenities).toEqual([
      "Máy lạnh",
      "Gác lửng",
      "WC riêng",
      "Wi-Fi",
      "Giờ giấc tự do",
      "Chỗ để xe",
    ]);
  });

  it("ignores deposit and utility amounts when looking for the rent", () => {
    expect(parseListing("Giá thuê 4tr, cọc 1 triệu, điện 3.500đ").price).toBe("4000000");
  });

  it("skips negated amenities and keeps a Zalo number apart from the phone", () => {
    const found = parseListing("Căn hộ studio không có máy giặt, zalo 0912345678");
    expect(found.roomType).toBe("CAN_HO");
    expect(found.amenities).toBeUndefined();
    expect(found).toMatchObject({ zalo: "0912345678" });
    expect(found.phone).toBeUndefined();
  });

  it("returns nothing for text with no listing details", () => {
    expect(parseListing("xin chào")).toEqual({});
  });
});
