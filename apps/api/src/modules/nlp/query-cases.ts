/**
 * The agreed search sentences. The automated tests run them through the rule-based parser, and
 * `npm run check:queries` runs the same list through Gemini when a key is configured.
 */

export interface QueryCase {
  query: string;
  expected: {
    min: number | null;
    max: number | null;
    district: string[];
    amenities: string[];
    roomType: string | null;
    minArea: number | null;
    destinations: string[];
  };
}

function expecting(query: string, expected: Partial<QueryCase["expected"]>): QueryCase {
  return {
    query,
    expected: {
      min: null,
      max: null,
      district: [],
      amenities: [],
      roomType: null,
      minArea: null,
      destinations: [],
      ...expected,
    },
  };
}

const M = 1_000_000;
const BACH_KHOA = "ĐH Bách Khoa";
const UIT = "Đại học Công nghệ Thông tin";

export const QUERY_CASES: readonly QueryCase[] = [
  expecting("phòng trên 3 triệu", { min: 3 * M }),
  expecting("phòng dưới 4 triệu có máy lạnh", { max: 4 * M, amenities: ["Máy lạnh"] }),
  expecting("phòng từ 3 đến 5 triệu ở quận 10", { min: 3 * M, max: 5 * M, district: ["Quận 10"] }),
  expecting("phong tro duoi 3 trieu", { max: 3 * M, roomType: "PHONG_TRO" }),
  expecting("phòng dưới 4 triệu gần ĐH Bách Khoa", { max: 4 * M, destinations: [BACH_KHOA] }),
  expecting("phòng trọ khoảng 3tr5 gần ĐH Bách Khoa", {
    min: 3 * M,
    max: 4 * M,
    roomType: "PHONG_TRO",
    destinations: [BACH_KHOA],
  }),
];

/** Further spellings the rule-based parser must handle. */
export const EXTRA_QUERY_CASES: readonly QueryCase[] = [
  expecting("phòng từ 3 triệu đến 5 triệu", { min: 3 * M, max: 5 * M }),
  expecting("3-5tr quan 10", { min: 3 * M, max: 5 * M, district: ["Quận 10"] }),
  expecting("giữa 2 và 3 triệu", { min: 2 * M, max: 3 * M }),
  expecting("từ 800k đến 1tr5", { min: 800_000, max: 1.5 * M }),
  expecting("phòng 3 triệu trở lên", { min: 3 * M }),
  expecting("phòng 4tr trở xuống", { max: 4 * M }),
  expecting("không quá 4 triệu", { max: 4 * M }),
  expecting("không dưới 3 triệu", { min: 3 * M }),
  expecting("tối thiểu 3tr tối đa 4tr5", { min: 3 * M, max: 4.5 * M }),
  expecting("hơn 5 triệu", { min: 5 * M }),
  expecting("rẻ hơn 3500 nghìn", { max: 3.5 * M }),
  expecting("duoi 3500k co gac", { max: 3.5 * M, amenities: ["Gác lửng"] }),
  expecting("tầm 3 triệu rưỡi", { min: 3 * M, max: 4 * M }),
  expecting("giá 3.500.000đ, wc riêng", { max: 3.5 * M, amenities: ["WC riêng"] }),
  expecting("dưới 4 triệu, cọc 1 triệu", { max: 4 * M }),
  expecting("phòng ở q.bình thạnh không cần máy lạnh", { district: ["Bình Thạnh"] }),
  expecting("khong can may lanh, co may giat", { amenities: ["Máy giặt"] }),
  expecting("phòng ở trọ Nhà Bè", { district: ["Nhà Bè"], roomType: "PHONG_TRO" }),
  expecting("căn hộ ở Tân Phú", { district: ["Tân Phú"], roomType: "CAN_HO" }),
  expecting("phòng từ 25m2 dưới 5 triệu", { max: 5 * M, minArea: 25 }),
  expecting("phòng dưới 20m2", {}),
  expecting("phong gan dh bach khoa duoi 4 trieu", { max: 4 * M, destinations: [BACH_KHOA] }),
  expecting("phòng gần trường Đại học Bách Khoa", { destinations: [BACH_KHOA] }),
  expecting("phòng gần UIT và công viên Tao Đàn", {
    destinations: [UIT, "Công viên Tao Đàn"],
  }),
  expecting("gần ga Phước Long dưới 4 triệu", { max: 4 * M, destinations: ["Ga Phước Long"] }),
  expecting("gần chợ Bến Thành", { destinations: ["Chợ Bến Thành"] }),
  expecting("gần ĐH Khoa học Tự nhiên – cơ sở Thủ Đức", {
    destinations: ["ĐH Khoa học Tự nhiên – cơ sở Thủ Đức"],
  }),
  expecting("gần Đại học Sư phạm Kỹ thuật", {
    destinations: ["Đại học Công nghệ Kỹ thuật TP.HCM"],
  }),
  expecting("gần ĐH Kinh tế, có máy lạnh", {
    amenities: ["Máy lạnh"],
    destinations: ["ĐH Kinh tế TP.HCM"],
  }),
  // Nothing is guessed: unknown or ambiguous names give no destination.
  expecting("phòng dưới 4 triệu gần ĐH Kinh tế Tài chính", { max: 4 * M }),
  expecting("phòng gần Bến Thành giá 4 triệu", { max: 4 * M }),
  expecting("phòng 4 triệu gần Thủ Đức", { max: 4 * M, district: ["Thủ Đức"] }),
  expecting("phòng 4 triệu gần quận 10", { max: 4 * M, district: ["Quận 10"] }),
  expecting("phòng 3 triệu gần gia đình", { max: 3 * M }),
  expecting("phòng 3 triệu gần công ty ABC", { max: 3 * M }),
];
