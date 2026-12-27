import type { ListingInput } from "../../../../api/src/modules/listings/listing.schemas";
import type { LatLng, RoomType } from "../../../../api/src/domain/room";
import type { RoomDetailsDto } from "../../../../api/src/modules/rooms/room.mapper";

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_FILE_SIZE = 5 * 1024 * 1024;
/** UI Design 4.9: at most 8 photos, the first one is the cover. */
export const MAX_PHOTOS = 8;

/** Districts offered by the posting form (UI Design 4.9). */
export const LISTING_DISTRICTS: readonly string[] = [
  "Quận 1",
  "Quận 3",
  "Quận 4",
  "Quận 5",
  "Quận 6",
  "Quận 7",
  "Quận 8",
  "Quận 10",
  "Quận 11",
  "Quận 12",
  "Bình Thạnh",
  "Phú Nhuận",
  "Gò Vấp",
  "Tân Bình",
  "Tân Phú",
  "Bình Tân",
  "Thủ Đức",
];

/** Amenities offered by the posting form, in the design's order. */
export const LISTING_AMENITIES: readonly string[] = [
  "Máy lạnh",
  "Gác lửng",
  "WC riêng",
  "Máy nước nóng",
  "Bếp riêng",
  "Máy giặt",
  "Wi-Fi",
  "Giờ giấc tự do",
  "Chỗ để xe",
  "Khóa vân tay",
];

export interface ListingDraft {
  title: string;
  address: string;
  district: string;
  /** VND per month, shown with dots: "3.800.000". */
  price: string;
  area: string;
  roomType: RoomType | "";
  amenities: string[];
  rules: string;
  name: string;
  phone: string;
  zalo: string;
  /** Link to the original post of this room. */
  source: string;
  /** đ/kWh. Empty means unknown, "0" means free. */
  electricity: string;
  /** đ/người/tháng */
  water: string;
  /** đ/phòng/tháng */
  internet: string;
  /** đ/tháng */
  parking: string;
  location: LatLng | null;
}

export const FEE_FIELDS = ["electricity", "water", "internet", "parking"] as const;

export type ListingPhoto = { file: File } | { url: string; publicId?: string };
export type ListingFields = Omit<ListingInput, "images">;
export type ListingErrors = Partial<Record<keyof ListingDraft | "photos", string>>;

export const EMPTY_LISTING: ListingDraft = {
  title: "",
  address: "",
  district: "",
  price: "",
  area: "",
  roomType: "",
  amenities: [],
  rules: "",
  name: "",
  phone: "",
  zalo: "",
  source: "",
  electricity: "",
  water: "",
  internet: "",
  parking: "",
  location: null,
};

/** "3800000" or "3.800.000" → "3.800.000". Keeps only digits. */
export function withDots(value: string | number) {
  // Stored amounts can have decimals: dropping the separator would multiply them.
  if (typeof value === "number") return Math.round(value).toLocaleString("de-DE");
  const digits = String(value).replace(/\D/g, "");
  return digits ? Number(digits).toLocaleString("de-DE") : "";
}

const money = (value: string) => (value.trim() ? Number(value.replace(/\D/g, "")) : null);
const PHONE = /^0\d{9}$/;
const LINK = /^https?:\/\/[^\s.]+\.\S+$/;

/** Which numbered section holds each field, so the form can scroll to the first error. */
export const FIELD_SECTION: Record<keyof ListingErrors, 1 | 2 | 3> = {
  title: 1,
  price: 1,
  area: 1,
  roomType: 1,
  address: 1,
  district: 1,
  location: 1,
  amenities: 2,
  rules: 2,
  electricity: 2,
  water: 2,
  internet: 2,
  parking: 2,
  photos: 3,
  name: 3,
  phone: 3,
  zalo: 3,
  source: 3,
};

export function validateListing(draft: ListingDraft, photos: ListingPhoto[]) {
  const { title, address, district, area, price, roomType, name, location, rules } = draft;
  const phone = draft.phone.replace(/\s/g, "");
  const areaValue = Number(area.trim().replace(",", "."));
  const priceValue = money(price) ?? 0;
  const errors: ListingErrors = {};
  if (!title.trim()) errors.title = "Nhập tiêu đề tin đăng.";
  else if (title.trim().length < 10) errors.title = "Tiêu đề cần ít nhất 10 ký tự.";
  if (!price.trim()) errors.price = "Nhập giá thuê.";
  else if (!(priceValue > 0)) errors.price = "Giá thuê phải lớn hơn 0.";
  if (!area.trim()) errors.area = "Nhập diện tích.";
  else if (!(areaValue > 0)) errors.area = "Diện tích chưa đúng.";
  if (!roomType) errors.roomType = "Chọn loại phòng.";
  if (!address.trim()) errors.address = "Nhập địa chỉ phòng.";
  if (!district.trim()) errors.district = "Chọn quận/huyện.";
  if (!photos.length) errors.photos = "Thêm ít nhất 1 ảnh phòng.";
  if (!name.trim()) errors.name = "Nhập tên người liên hệ.";
  if (!phone) errors.phone = "Nhập số điện thoại.";
  else if (!PHONE.test(phone)) errors.phone = "Số điện thoại cần 10 chữ số, bắt đầu bằng 0.";
  if (!draft.source.trim()) errors.source = "Nhập link nguồn tin đăng.";
  else if (!LINK.test(draft.source.trim())) errors.source = "Link chưa đúng định dạng.";

  if (!roomType || Object.keys(errors).length > 0) return { errors };
  const fields: ListingFields = {
    title: title.trim(),
    address: address.trim(),
    district: district.trim(),
    area: areaValue,
    price: priceValue,
    roomType,
    amenities: draft.amenities,
    rules: [
      ...new Set(
        rules
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
      ),
    ],
    host: { name: name.trim(), phone, zalo: draft.zalo.trim() },
    sourceUrl: draft.source.trim(),
    fees: {
      electricity: money(draft.electricity),
      water: money(draft.water),
      internet: money(draft.internet),
      parking: money(draft.parking),
    },
    ...(location && { location }),
  };
  return { errors, fields };
}

const feeText = (value: number | null) => (value === null ? "" : withDots(value) || "0");

/** Fills the form from a stored listing so the owner edits what is published. */
export function draftFromRoom(room: RoomDetailsDto): ListingDraft {
  return {
    title: room.title,
    address: room.address,
    district: room.district,
    price: withDots(room.price),
    area: String(room.area),
    roomType: room.roomType,
    amenities: [...room.amenities],
    rules: room.rules.join("\n"),
    name: room.host.name,
    phone: room.host.phone ?? "",
    zalo: room.host.zalo ?? "",
    source: room.source.url,
    electricity: feeText(room.fees.electricity),
    water: feeText(room.fees.water),
    internet: feeText(room.fees.internet),
    parking: feeText(room.fees.parking),
    location: { lat: room.lat, lng: room.lng },
  };
}
