import catalog from "../../../../packages/geo-data/catalog.json";
/** Hand-drawn schematic geography of central HCMC for the illustrative map. [lat, lng] pairs. */
export type LatLngTuple = readonly [number, number];

export interface DistrictShape {
  name: string;
  fill: string;
  polygon: readonly LatLngTuple[];
  label: LatLngTuple;
}

export const RIVER: readonly LatLngTuple[] = [
  [10.89, 106.745],
  [10.86, 106.735],
  [10.835, 106.735],
  [10.818, 106.745],
  [10.8, 106.735],
  [10.788, 106.718],
  [10.775, 106.708],
  [10.765, 106.711],
  [10.752, 106.722],
  [10.735, 106.735],
  [10.71, 106.745],
];

export const CANALS: ReadonlyArray<readonly LatLngTuple[]> = [
  [
    [10.795, 106.712],
    [10.797, 106.69],
    [10.792, 106.668],
    [10.797, 106.648],
  ],
  [
    [10.764, 106.709],
    [10.752, 106.695],
    [10.748, 106.675],
    [10.752, 106.65],
    [10.742, 106.63],
  ],
];

export const DISTRICT_SHAPES: readonly DistrictShape[] = [
  {
    name: "Quận 1",
    fill: "#FFF4C4",
    polygon: [
      [10.79, 106.69],
      [10.79, 106.708],
      [10.772, 106.707],
      [10.762, 106.698],
      [10.768, 106.685],
    ],
    label: [10.778, 106.697],
  },
  {
    name: "Quận 3",
    fill: "#FFF8E0",
    polygon: [
      [10.792, 106.668],
      [10.792, 106.69],
      [10.768, 106.685],
      [10.77, 106.665],
    ],
    label: [10.781, 106.677],
  },
  {
    name: "Quận 10",
    fill: "#FFF4C4",
    polygon: [
      [10.772, 106.65],
      [10.772, 106.668],
      [10.755, 106.67],
      [10.755, 106.65],
    ],
    label: [10.763, 106.66],
  },
  {
    name: "Quận 5",
    fill: "#FFF8E0",
    polygon: [
      [10.757, 106.648],
      [10.758, 106.675],
      [10.745, 106.678],
      [10.745, 106.652],
    ],
    label: [10.751, 106.663],
  },
  {
    name: "Phú Nhuận",
    fill: "#FFF4C4",
    polygon: [
      [10.806, 106.668],
      [10.806, 106.692],
      [10.793, 106.692],
      [10.793, 106.668],
    ],
    label: [10.8, 106.68],
  },
  {
    name: "Bình Thạnh",
    fill: "#FFF8E0",
    polygon: [
      [10.832, 106.69],
      [10.832, 106.735],
      [10.797, 106.73],
      [10.795, 106.693],
    ],
    label: [10.815, 106.712],
  },
  {
    name: "Tân Bình",
    fill: "#FFF4C4",
    polygon: [
      [10.818, 106.63],
      [10.818, 106.666],
      [10.794, 106.667],
      [10.796, 106.634],
    ],
    label: [10.806, 106.65],
  },
  {
    name: "TP. Thủ Đức",
    fill: "#FFF8E0",
    polygon: [
      [10.885, 106.765],
      [10.885, 106.835],
      [10.835, 106.835],
      [10.8, 106.775],
      [10.8, 106.748],
      [10.84, 106.748],
    ],
    label: [10.842, 106.795],
  },
  {
    name: "Quận 7",
    fill: "#FFF4C4",
    polygon: [
      [10.745, 106.69],
      [10.745, 106.737],
      [10.712, 106.737],
      [10.712, 106.69],
    ],
    label: [10.728, 106.713],
  },
];

export const ROAD_SHAPES: ReadonlyArray<{ name: string; path: readonly LatLngTuple[] }> = [
  {
    name: "Điện Biên Phủ",
    path: [
      [10.801, 106.711],
      [10.796, 106.698],
      [10.79, 106.683],
      [10.78, 106.67],
      [10.772, 106.661],
    ],
  },
  {
    name: "Nguyễn Văn Linh",
    path: [
      [10.735, 106.62],
      [10.735, 106.66],
      [10.73, 106.7],
      [10.718, 106.722],
    ],
  },
  {
    name: "Xa lộ Hà Nội",
    path: [
      [10.802, 106.726],
      [10.804, 106.742],
      [10.818, 106.764],
      [10.845, 106.78],
      [10.87, 106.8],
    ],
  },
  {
    name: "Võ Văn Kiệt",
    path: [
      [10.76, 106.71],
      [10.754, 106.69],
      [10.75, 106.67],
      [10.742, 106.65],
      [10.74, 106.63],
    ],
  },
];

export const PARKS: ReadonlyArray<{ name: string; at: LatLngTuple }> = [
  { name: "Tao Đàn", at: [10.7744, 106.6935] },
  { name: "Gia Định", at: [10.813, 106.6785] },
  { name: "Lê Văn Tám", at: [10.7885, 106.6905] },
];

/** Metro Line 1, the same stations the API uses. */
export const METRO_LINE: ReadonlyArray<{ name: string; at: LatLngTuple }> = catalog.metroLine1.map(
  (station) => ({ name: station.name, at: [station.lat, station.lng] }),
);

/** Metro stations that get a text label on the map. */
export const LABELED_STATIONS: readonly string[] = [
  "Bến Thành",
  "Ba Son",
  "Công viên Văn Thánh",
  "Tân Cảng",
  "Thảo Điền",
  "Bến xe Suối Tiên",
];

export const LANDMARKS: ReadonlyArray<{ name: string; at: LatLngTuple; height: number }> = [
  { name: "Bitexco", at: [10.7716, 106.7044], height: 1.7 },
  { name: "Landmark 81", at: [10.7951, 106.7218], height: 2.3 },
];
