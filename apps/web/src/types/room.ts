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

export interface Commute {
  /** Straight-line distance in km */
  km: number;
  /** estimated is true when the time does not come from the routing service */
  moto: { min: number; km: number; estimated: boolean };
  walk: { min: number; estimated: boolean };
  bus: { min: number; route: string };
  metro: { min: number; station: string } | null;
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
  phone: string;
  masked: string;
  zalo: string;
}

/** What the room page shows, all taken from the API. */
export interface RoomDetails {
  typeLabel: string;
  updatedDate: string;
  updatedTime: string;
  address: string;
  facts: RoomFact[];
  amenities: AmenityEntry[];
  rules: string[];
  fees: FeeEntry[];
  deposit: string;
  host: HostInfo;
  source: { name: string; url: string };
}
