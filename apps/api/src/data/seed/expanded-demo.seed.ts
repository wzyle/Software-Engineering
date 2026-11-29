import type { Room, RoomType } from "../../domain/room.js";
import type { KNOWN_AMENITIES } from "../../modules/nlp/query-parser.js";

type Amenity = (typeof KNOWN_AMENITIES)[number];
type Neighborhood = readonly [
  name: string,
  lat: number,
  lng: number,
  noise: number,
  traffic: number,
];

interface DistrictPlan {
  name: string;
  /** Counts in RENTAL_TYPES order. */
  counts: readonly [number, number, number, number];
  priceAdjustment: number;
  neighborhoods: readonly [Neighborhood, Neighborhood, Neighborhood];
}

const DISTRICTS: readonly DistrictPlan[] = [
  {
    name: "Quận 1",
    counts: [4, 5, 2, 1],
    priceAdjustment: 1_500_000,
    neighborhoods: [
      ["Bến Thành", 10.7733, 106.6976, 5, 8],
      ["Tân Định", 10.792, 106.6907, 4, 7],
      ["Cô Giang", 10.7627, 106.6958, 3, 6],
    ],
  },
  {
    name: "Quận 3",
    counts: [5, 4, 2, 1],
    priceAdjustment: 950_000,
    neighborhoods: [
      ["Nguyễn Đình Chiểu", 10.7808, 106.6935, 4, 7],
      ["Vườn Chuối", 10.7766, 106.6816, 2, 5],
      ["Ga Sài Gòn", 10.783, 106.6775, 5, 6],
    ],
  },
  {
    name: "Quận 5",
    counts: [6, 2, 3, 1],
    priceAdjustment: 350_000,
    neighborhoods: [
      ["Nguyễn Văn Cừ", 10.7625, 106.6809, 4, 7],
      ["An Dương Vương", 10.7561, 106.6702, 3, 6],
      ["Chợ Lớn", 10.7524, 106.6538, 5, 7],
    ],
  },
  {
    name: "Quận 10",
    counts: [9, 3, 2, 2],
    priceAdjustment: 300_000,
    neighborhoods: [
      ["Bách Khoa", 10.7734, 106.6622, 3, 6],
      ["Sư Vạn Hạnh", 10.7686, 106.672, 5, 8],
      ["Hòa Hưng", 10.7782, 106.6737, 2, 5],
    ],
  },
  {
    name: "Bình Thạnh",
    counts: [7, 5, 3, 1],
    priceAdjustment: 500_000,
    neighborhoods: [
      ["Văn Thánh", 10.7952, 106.716, 3, 6],
      ["Bà Chiểu", 10.8031, 106.6969, 4, 7],
      ["Thanh Đa", 10.8095, 106.7242, 2, 5],
    ],
  },
  {
    name: "Thủ Đức",
    counts: [8, 3, 4, 3],
    priceAdjustment: 0,
    neighborhoods: [
      ["Làng Đại học", 10.8701, 106.8035, 2, 4],
      ["Linh Trung", 10.858, 106.7739, 4, 7],
      ["Bình Thọ", 10.851, 106.7689, 3, 6],
    ],
  },
  {
    name: "Gò Vấp",
    counts: [6, 3, 4, 1],
    priceAdjustment: 100_000,
    neighborhoods: [
      ["Nguyễn Thái Sơn", 10.8263, 106.6891, 4, 7],
      ["Lê Đức Thọ", 10.8442, 106.6741, 3, 6],
      ["Phạm Văn Chiêu", 10.8418, 106.6425, 2, 5],
    ],
  },
];

interface RentalVariant {
  label: string;
  area: number;
  price: number;
  amenities: readonly Amenity[];
  pros: string;
  cons: string;
}

const RENTAL_TYPES: readonly [RoomType, RoomType, RoomType, RoomType] = [
  "PHONG_TRO",
  "CAN_HO",
  "NHA_NGUYEN_CAN",
  "KY_TUC_XA",
];

const VARIANTS: Record<RoomType, readonly [RentalVariant, ...RentalVariant[]]> = {
  PHONG_TRO: [
    {
      label: "Phòng trọ tiết kiệm",
      area: 13,
      price: 2_100_000,
      amenities: ["Chỗ để xe"],
      pros: "Có cửa sổ và chỗ giữ xe máy.",
      cons: "Dùng chung nhà vệ sinh.",
    },
    {
      label: "Phòng trọ có gác",
      area: 19,
      price: 2_850_000,
      amenities: ["Gác lửng", "WC riêng", "Giờ giấc tự do", "Chỗ để xe"],
      pros: "Gác tách chỗ ngủ khỏi khu sinh hoạt.",
      cons: "Cầu thang lên gác khá dốc.",
    },
    {
      label: "Phòng trọ có máy lạnh",
      area: 22,
      price: 3_300_000,
      amenities: ["Máy lạnh", "WC riêng", "Máy giặt"],
      pros: "Có máy lạnh và khu giặt dùng chung.",
      cons: "Không có bếp riêng.",
    },
    {
      label: "Phòng trọ có bếp riêng",
      area: 25,
      price: 3_700_000,
      amenities: ["Máy lạnh", "WC riêng", "Bếp riêng", "Chỗ để xe"],
      pros: "Có bếp và nhà vệ sinh riêng.",
      cons: "Mỗi phòng chỉ có một chỗ để xe.",
    },
    {
      label: "Phòng trọ có ban công",
      area: 29,
      price: 4_250_000,
      amenities: ["Máy lạnh", "WC riêng", "Bếp riêng", "Giờ giấc tự do"],
      pros: "Ban công có chỗ phơi đồ.",
      cons: "Phải đi cầu thang bộ.",
    },
  ],
  CAN_HO: [
    {
      label: "Căn hộ studio",
      area: 28,
      price: 5_200_000,
      amenities: ["Máy lạnh", "WC riêng", "Bếp riêng", "Máy giặt"],
      pros: "Có tủ bếp và nội thất cơ bản.",
      cons: "Giường và bàn ăn nằm chung một không gian.",
    },
    {
      label: "Căn hộ một phòng ngủ",
      area: 39,
      price: 7_400_000,
      amenities: ["Máy lạnh", "WC riêng", "Bếp riêng", "Máy giặt", "Giờ giấc tự do"],
      pros: "Phòng ngủ tách riêng khu sinh hoạt.",
      cons: "Không có chỗ để ô tô.",
    },
    {
      label: "Căn hộ hai phòng ngủ",
      area: 58,
      price: 10_500_000,
      amenities: ["Máy lạnh", "WC riêng", "Bếp riêng", "Chỗ để xe", "Giờ giấc tự do"],
      pros: "Hai phòng riêng phù hợp ở ghép hoặc gia đình.",
      cons: "Chưa trang bị máy giặt.",
    },
  ],
  NHA_NGUYEN_CAN: [
    {
      label: "Nhà nguyên căn trong hẻm",
      area: 46,
      price: 8_500_000,
      amenities: ["Bếp riêng", "WC riêng", "Giờ giấc tự do"],
      pros: "Có lối đi riêng và sân phơi nhỏ.",
      cons: "Hẻm hẹp, xe tải khó vào.",
    },
    {
      label: "Nhà nguyên căn có sân",
      area: 67,
      price: 12_200_000,
      amenities: ["Bếp riêng", "WC riêng", "Chỗ để xe", "Giờ giấc tự do"],
      pros: "Sân trước để được nhiều xe máy.",
      cons: "Phòng ngủ chưa có máy lạnh.",
    },
    {
      label: "Nhà nguyên căn nhiều phòng ngủ",
      area: 95,
      price: 19_500_000,
      amenities: ["Máy lạnh", "WC riêng", "Bếp riêng", "Chỗ để xe", "Giờ giấc tự do"],
      pros: "Có nhiều phòng ngủ và bàn ăn rộng.",
      cons: "Chi phí điện nước thanh toán riêng.",
    },
  ],
  KY_TUC_XA: [
    {
      label: "Ký túc xá giường tầng",
      area: 20,
      price: 1_250_000,
      amenities: ["Chỗ để xe"],
      pros: "Giá tính theo giường, có tủ đồ cá nhân.",
      cons: "Dùng chung nhà vệ sinh, đóng cổng lúc 22 giờ.",
    },
    {
      label: "Ký túc xá có khu giặt chung",
      area: 27,
      price: 1_700_000,
      amenities: ["Máy giặt", "Chỗ để xe"],
      pros: "Giá tính theo chỗ, có bàn học chung.",
      cons: "Không nấu ăn trong phòng, đóng cổng lúc 23 giờ.",
    },
    {
      label: "Ký túc xá có máy lạnh",
      area: 32,
      price: 2_100_000,
      amenities: ["Máy lạnh", "Máy giặt", "Giờ giấc tự do"],
      pros: "Giá tính theo giường, ra vào bằng thẻ.",
      cons: "Phòng ngủ và khu giặt dùng chung.",
    },
  ],
};

const CREATED_AT = "2026-11-24T08:00:00.000Z";
const UPDATED_AT = "2026-11-28T08:00:00.000Z";
export const EXPANDED_DEMO_SOURCE = "Dữ liệu demo Homie";

export function createExpandedDemoRooms(): Room[] {
  const rooms: Room[] = [];
  for (const [districtIndex, district] of DISTRICTS.entries()) {
    let position = 0;
    for (const [typeIndex, roomType] of RENTAL_TYPES.entries()) {
      const variants = VARIANTS[roomType];
      for (let i = 0; i < (district.counts[typeIndex] ?? 0); i++) {
        const variant = variants[(i + districtIndex * 2) % variants.length] ?? variants[0];
        const [name, lat, lng, noiseScore, trafficScore] =
          district.neighborhoods[(position + districtIndex) % district.neighborhoods.length] ??
          district.neighborhoods[0];
        const number = rooms.length + 1;
        const label = String(number).padStart(3, "0");
        const area = variant.area + (position % 5) * 2;
        const width = roomType === "NHA_NGUYEN_CAN" ? 5 : 4;
        const shift = (Math.floor(position / 3) + 1) * 0.00033;
        let price = variant.price + district.priceAdjustment + (position % 5) * 100_000;
        // Keep exact price examples for the demo and for QA.
        if (number === 11) price = 25_000_000;
        if (number === 12) price = 1_000_000;
        if (number === 37) price = 3_000_000;
        if (number === 38) price = 5_000_000;

        rooms.push({
          id: `65f0d100${number.toString(16).padStart(16, "0")}`,
          title: `${variant.label} khu ${name} · ${area} m²`,
          address: `Khu ${name}, ${district.name} (vị trí minh họa ${label})`,
          district: district.name,
          location: {
            lat: Number((lat + shift).toFixed(6)),
            lng: Number((lng - shift / 2).toFixed(6)),
          },
          price,
          area,
          dimensions: `${width} × ${(area / width).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} m`,
          roomType,
          amenities: [...variant.amenities],
          fees: {
            electricity: roomType === "NHA_NGUYEN_CAN" ? null : 3_200 + (position % 5) * 200,
            water: [0, 80_000, 100_000, 120_000][position % 4] ?? null,
            internet: position % 4 === 0 ? null : position % 2 === 0 ? 0 : 100_000,
            parking: variant.amenities.includes("Chỗ để xe") ? (position % 2) * 70_000 : null,
          },
          depositMonths: roomType === "KY_TUC_XA" ? 0.5 : 1 + (position % 2),
          pros: variant.pros,
          cons: variant.cons,
          noiseScore: noiseScore + (position % 2),
          trafficScore,
          host: { name: `Liên hệ mẫu ${label}`, phone: "000 000 0000", zalo: "" },
          source: {
            name: EXPANDED_DEMO_SOURCE,
            url: `https://example.invalid/homie/demo/${label}`,
          },
          images: [{ url: `/demo-rooms/expanded/room-${label}.jpg`, order: 1 }],
          status: "AVAILABLE",
          trustScore: 70 + (position % 15),
          createdAt: new Date(CREATED_AT),
          updatedAt: new Date(UPDATED_AT),
        });
        position++;
      }
    }
  }
  return rooms;
}
