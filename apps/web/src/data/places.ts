import type { MetroStation, Place } from "@/types/room";

export const PLACES: readonly Place[] = [
  { n: "Tòa nhà Bitexco (Q.1)", a: "2 Hải Triều, Bến Nghé, Quận 1", lat: 10.7716, lng: 106.7044 },
  { n: "ĐH Bách Khoa", a: "268 Lý Thường Kiệt, Quận 10", lat: 10.7721, lng: 106.6604 },
  { n: "ĐH Khoa học Tự nhiên", a: "227 Nguyễn Văn Cừ, Quận 5", lat: 10.7629, lng: 106.6825 },
  { n: "ĐH Kinh tế TP.HCM", a: "59C Nguyễn Đình Chiểu, Quận 3", lat: 10.7835, lng: 106.695 },
  { n: "ĐH Sư phạm TP.HCM", a: "280 An Dương Vương, Quận 5", lat: 10.76, lng: 106.682 },
  {
    n: "Landmark 81 (Bình Thạnh)",
    a: "208 Nguyễn Hữu Cảnh, Bình Thạnh",
    lat: 10.7951,
    lng: 106.7218,
  },
  { n: "Làng Đại học Thủ Đức", a: "Khu phố 6, Linh Trung, Thủ Đức", lat: 10.87, lng: 106.803 },
];

export const METRO_STATIONS: readonly MetroStation[] = [
  { n: "Bến Thành", lat: 10.7726, lng: 106.6981 },
  { n: "Nhà hát Thành phố", lat: 10.7769, lng: 106.7033 },
  { n: "Ba Son", lat: 10.7842, lng: 106.7066 },
  { n: "Văn Thánh", lat: 10.796, lng: 106.7151 },
  { n: "Tân Cảng", lat: 10.7996, lng: 106.721 },
  { n: "Thảo Điền", lat: 10.802, lng: 106.733 },
  { n: "An Phú", lat: 10.8, lng: 106.746 },
];

/** Places offered as quick suggestions on the home page. */
export const HOME_PLACE_NAMES: readonly string[] = [
  "ĐH Bách Khoa",
  "ĐH Khoa học Tự nhiên",
  "ĐH Kinh tế TP.HCM",
  "ĐH Sư phạm TP.HCM",
  "Làng Đại học Thủ Đức",
];
