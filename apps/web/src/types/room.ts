export type Amenity =
  "Máy lạnh" | "Gác lửng" | "WC riêng" | "Bếp riêng" | "Máy giặt" | "Giờ giấc tự do" | "Chỗ để xe";

export type District =
  "Quận 1" | "Quận 3" | "Quận 5" | "Quận 10" | "Bình Thạnh" | "Thủ Đức" | "Gò Vấp";

export interface RoomFees {
  /** Electricity, đ/kWh */
  e: number | null;
  /** Water, đ/person */
  w: number | null;
  /** Internet, đ/month (0 = free) */
  i: number | null;
  /** Parking, đ/month (0 = free) */
  p: number | null;
}

export interface Room {
  id: string;
  name: string;
  addr: string;
  district: string;
  /** Monthly rent in đ */
  price: number;
  /** Area in m² */
  area: number;
  dims: string;
  lat: number;
  lng: number;
  amen: readonly string[];
  fees: RoomFees;
  /** Deposit in months */
  dep: number;
  pros: string;
  cons: string;
  host: string;
  phone: string;
  images: readonly string[];
}

export interface Place {
  /** Display name, also used as the identifier */
  n: string;
  /** Address */
  a: string;
  lat: number;
  lng: number;
}

export interface MetroStation {
  n: string;
  lat: number;
  lng: number;
}

export interface Commute {
  /** Straight-line distance in km */
  km: number;
  moto: { min: number; km: number };
  walk: { min: number };
  bus: { min: number; route: string };
  metro: { min: number; station: string } | null;
}

export interface NearbyPlace {
  icon: string;
  label: string;
  /** Distance in metres */
  meters: number;
}

export interface RoomFact {
  icon: string;
  label: string;
}

export interface AmenityEntry {
  icon: string;
  label: string;
  available: boolean;
}

export interface FeeEntry {
  icon: string;
  label: string;
  value: string;
  unit: string;
}

export interface HostInfo {
  name: string;
  initial: string;
  role: string;
  since: string;
  phone: string;
  masked: string;
}

export interface RoomDetails {
  code: string;
  updatedDate: string;
  updatedTime: string;
  address: string;
  facts: RoomFact[];
  amenities: AmenityEntry[];
  fees: FeeEntry[];
  deposit: string;
  contract: string;
  paymentDay: string;
  nearby: NearbyPlace[];
  host: HostInfo;
  source: { name: string; url: string };
}
