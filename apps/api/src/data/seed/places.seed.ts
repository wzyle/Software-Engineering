export interface PlaceSeed {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

/** Destinations the seed data refers to. Suggestions come from packages/geo-data/catalog.json. */
export const PLACES: readonly PlaceSeed[] = [
  {
    name: "Tòa nhà Bitexco (Q.1)",
    address: "2 Hải Triều, Bến Nghé, Quận 1",
    lat: 10.7716,
    lng: 106.7044,
  },
  { name: "ĐH Bách Khoa", address: "268 Lý Thường Kiệt, Quận 10", lat: 10.7721, lng: 106.6604 },
  {
    name: "ĐH Khoa học Tự nhiên",
    address: "227 Nguyễn Văn Cừ, Quận 5",
    lat: 10.7629,
    lng: 106.6825,
  },
  {
    name: "ĐH Kinh tế TP.HCM",
    address: "59C Nguyễn Đình Chiểu, Quận 3",
    lat: 10.7835,
    lng: 106.695,
  },
  { name: "ĐH Sư phạm TP.HCM", address: "280 An Dương Vương, Quận 5", lat: 10.76, lng: 106.682 },
  {
    name: "Landmark 81 (Bình Thạnh)",
    address: "208 Nguyễn Hữu Cảnh, Bình Thạnh",
    lat: 10.7951,
    lng: 106.7218,
  },
  {
    name: "Làng Đại học Thủ Đức",
    address: "Khu phố 6, Linh Trung, Thủ Đức",
    lat: 10.87,
    lng: 106.803,
  },
];

