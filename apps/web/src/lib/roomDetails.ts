import type { AmenityEntry, FeeEntry, RoomDetails, RoomFact } from "@/types/room";
import type { RoomDetailsDto } from "../../../api/src/modules/rooms/room.mapper";
import { formatFee } from "./formatters";

const AMENITY_ICONS: Record<string, string> = {
  "Máy lạnh": "ac_unit",
  "Gác lửng": "stairs",
  "WC riêng": "wc",
  "Bếp riêng": "kitchen",
  "Máy giặt": "local_laundry_service",
  "Giờ giấc tự do": "schedule",
  "Chỗ để xe": "two_wheeler",
};

export const ROOM_TYPE_LABELS: Record<string, string> = {
  PHONG_TRO: "Phòng trọ",
  CAN_HO: "Căn hộ",
  NHA_NGUYEN_CAN: "Nhà nguyên căn",
  KY_TUC_XA: "Ký túc xá",
};

function buildFees(fees: RoomDetailsDto["fees"]): FeeEntry[] {
  const { electricity: e, water: w, internet: i, parking: p } = fees;
  return [
    { icon: "bolt", label: "Điện", value: formatFee(e), unit: e ? "/kWh" : "" },
    { icon: "water_drop", label: "Nước", value: formatFee(w), unit: w ? "/người/tháng" : "" },
    { icon: "wifi", label: "Internet", value: formatFee(i), unit: i ? "/phòng/tháng" : "" },
    { icon: "two_wheeler", label: "Giữ xe", value: formatFee(p), unit: p ? "/tháng" : "" },
  ];
}

const present = (value: string | null | undefined) => value?.trim() ?? "";

/** The room page shows only what the API returned: no field is invented or filled in. */
export function buildRoomDetails(dto: RoomDetailsDto): RoomDetails {
  const updated = new Date(dto.updatedAt);
  const vietnam = { timeZone: "Asia/Ho_Chi_Minh" } as const;
  const type = ROOM_TYPE_LABELS[dto.roomType] ?? "";
  const facts: RoomFact[] = [{ icon: "square_foot", label: `${dto.area} m²` }];
  if (present(dto.dimensions)) facts.push({ icon: "straighten", label: dto.dimensions });
  if (type) facts.push({ icon: "meeting_room", label: type });
  const amenities: AmenityEntry[] = dto.amenities.map((label) => ({
    label,
    icon: AMENITY_ICONS[label] ?? "check",
    available: true,
  }));
  const name = present(dto.host.name);
  const phone = present(dto.host.phone);
  return {
    typeLabel: type,
    updatedDate: updated.toLocaleDateString("vi-VN", vietnam),
    updatedTime: updated.toLocaleTimeString("vi-VN", {
      ...vietnam,
      hour: "2-digit",
      minute: "2-digit",
    }),
    address: dto.address,
    facts,
    amenities,
    rules: dto.rules ?? [],
    fees: buildFees(dto.fees),
    deposit:
      dto.depositMonths !== null
        ? `${String(dto.depositMonths).replace(".", ",")} tháng tiền phòng`
        : "",
    host: {
      name,
      initial: (name.split(/\s+/).at(-1)?.[0] ?? "?").toUpperCase(),
      phone,
      masked: phone ? `${phone.slice(0, 8)} •••` : "",
      zalo: present(dto.host.zalo),
    },
    source: dto.source,
  };
}
