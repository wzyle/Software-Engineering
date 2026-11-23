import type {
  AmenityEntry,
  FeeEntry,
  NearbyPlace,
  Room,
  RoomDetails,
  RoomFact,
} from "@/types/room";
import { formatFee, formatVnd } from "./formatters";

const AMENITY_ICONS: Record<string, string> = {
  "Máy lạnh": "ac_unit",
  "Gác lửng": "stairs",
  "WC riêng": "wc",
  "Bếp riêng": "kitchen",
  "Máy giặt": "local_laundry_service",
  "Giờ giấc tự do": "schedule",
  "Chỗ để xe": "two_wheeler",
  "Ban công": "deck",
  "Máy nước nóng": "water_heater",
  "Wi-Fi": "wifi",
  "Khóa vân tay": "fingerprint",
};

export const ROOM_PHOTO_CAPTIONS = [
  "Phòng chính",
  "Gác lửng",
  "Khu vệ sinh",
  "Cửa sổ và ban công",
  "Lối vào",
  "Hành lang",
  "Khu để xe",
  "Mặt tiền",
];

const NEARBY_TEMPLATE: ReadonlyArray<Omit<NearbyPlace, "meters"> & { base: number }> = [
  { icon: "shopping_cart", label: "Siêu thị mini", base: 180 },
  { icon: "fitness_center", label: "Phòng tập gym", base: 320 },
  { icon: "local_hospital", label: "Phòng khám đa khoa", base: 410 },
  { icon: "local_gas_station", label: "Cây xăng", base: 460 },
];

function buildAmenities(room: Room): AmenityEntry[] {
  const hasBalcony = /ban công/i.test(room.pros);
  const hasFingerprint = /vân tay/i.test(room.name);
  const entries: AmenityEntry[] = [
    ...room.amen.map((label) => ({ label, available: true })),
    { label: "Ban công", available: hasBalcony },
    { label: "Máy nước nóng", available: true },
    { label: "Wi-Fi", available: true },
    { label: "Khóa vân tay", available: hasFingerprint },
    ...(["Bếp riêng", "Máy giặt"] as const)
      .filter((label) => !room.amen.includes(label))
      .map((label) => ({ label, available: false })),
  ].map((entry) => ({ ...entry, icon: AMENITY_ICONS[entry.label] ?? "check" }));

  // Available amenities first, the missing ones after, keeping the original order within groups.
  return [...entries.filter((e) => e.available), ...entries.filter((e) => !e.available)];
}

function buildFees(room: Room): FeeEntry[] {
  const { e, w, i, p } = room.fees;
  return [
    { icon: "bolt", label: "Điện", value: formatVnd(e), unit: "/kWh" },
    { icon: "water_drop", label: "Nước", value: formatVnd(w), unit: "/người/tháng" },
    { icon: "apartment", label: "Phí quản lý", value: formatVnd(50000), unit: "/tháng" },
    {
      icon: "wifi",
      label: "Internet",
      value: formatFee(i),
      unit: i === 0 ? "" : "/phòng/tháng",
    },
    { icon: "two_wheeler", label: "Giữ xe", value: formatFee(p), unit: p === 0 ? "" : "/tháng" },
  ];
}

function buildFacts(room: Room): RoomFact[] {
  const facts: RoomFact[] = [
    { icon: "square_foot", label: `${room.area} m²` },
    { icon: "meeting_room", label: "Phòng trọ" },
  ];
  if (/ban công/i.test(room.pros)) facts.push({ icon: "deck", label: "Có ban công" });
  facts.push(
    { icon: "stairs", label: `Tầng ${(room.id % 4) + 1}` },
    { icon: "group", label: `Tối đa ${room.area >= 24 ? 3 : 2} người` },
  );
  return facts;
}

/**
 * Mock "full listing" fields that the list data does not carry. Everything is derived
 * from the room so the output is stable; a real API would return these fields directly.
 */
export function buildRoomDetails(room: Room): RoomDetails {
  const nameParts = room.host.trim().split(/\s+/);
  const lastName = nameParts[nameParts.length - 1] ?? room.host;
  return {
    code: `HM-2026-${String(room.id).padStart(4, "0")}`,
    updatedDate: "12/11/2026",
    updatedTime: "09:30",
    address: `${room.addr}, TP.HCM`,
    facts: buildFacts(room),
    amenities: buildAmenities(room),
    fees: buildFees(room),
    deposit: `${room.dep} tháng tiền phòng`,
    contract: "Tối thiểu 6 tháng",
    paymentDay: "Ngày 5 hằng tháng",
    captions: ROOM_PHOTO_CAPTIONS,
    photoCount: ROOM_PHOTO_CAPTIONS.length,
    nearby: NEARBY_TEMPLATE.map(({ base, ...place }) => ({
      ...place,
      meters: base + ((room.id * 7) % 5) * 10,
    })),
    host: {
      name: room.host,
      initial: (lastName[0] ?? "?").toUpperCase(),
      role: "Chủ nhà",
      since: "Đăng tin trên Homie từ 2024",
      phone: room.phone,
      masked: `${room.phone.slice(0, 8)} •••`,
    },
    source: {
      name: `Nhóm cho thuê phòng ${room.district}`,
      url: `https://example.com/tin-dang/phong-${room.id}`,
    },
  };
}
