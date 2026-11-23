export interface PlaceSeed {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface MetroStation {
  name: string;
  lat: number;
  lng: number;
}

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

export const METRO_STATIONS: readonly MetroStation[] = [
  { name: "Bến Thành", lat: 10.7726, lng: 106.6981 },
  { name: "Nhà hát Thành phố", lat: 10.7769, lng: 106.7033 },
  { name: "Ba Son", lat: 10.7842, lng: 106.7066 },
  { name: "Văn Thánh", lat: 10.796, lng: 106.7151 },
  { name: "Tân Cảng", lat: 10.7996, lng: 106.721 },
  { name: "Thảo Điền", lat: 10.802, lng: 106.733 },
  { name: "An Phú", lat: 10.8, lng: 106.746 },
];
