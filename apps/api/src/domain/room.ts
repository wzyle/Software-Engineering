export type RoomStatus = "AVAILABLE" | "RENTED" | "REMOVED";
export type RoomType = "PHONG_TRO" | "CAN_HO" | "NHA_NGUYEN_CAN" | "KY_TUC_XA";

export interface LatLng {
  lat: number;
  lng: number;
}

/** For every fee: 0 means free, null means unknown. Null must never be turned into 0. */
export interface RoomFees {
  /** đ per kWh */
  electricity: number | null;
  /** đ per person per month */
  water: number | null;
  /** đ per room per month */
  internet: number | null;
  /** đ per month */
  parking: number | null;
}

export interface RoomImage {
  url: string;
  order: number;
  /** Cloudinary asset id */
  publicId?: string;
}

export interface Room {
  id: string;
  providerId?: string;
  title: string;
  address: string;
  district: string;
  location: LatLng;
  /** VND per month */
  price: number;
  /** m² */
  area: number;
  dimensions: string;
  roomType: RoomType;
  amenities: string[];
  rules?: string[];
  fees: RoomFees;
  depositMonths: number | null;
  pros: string;
  cons: string;
  /** 0-10, 10 = very noisy; null when unknown (e.g. scraped listings) */
  noiseScore: number | null;
  /** 0-10, 10 = heavy peak-hour traffic; null when unknown */
  trafficScore: number | null;
  host: { name: string; phone: string | null; zalo: string | null };
  source: { name: string; url: string };
  images: RoomImage[];
  status: RoomStatus;
  trustScore: number;
  createdAt: Date;
  updatedAt: Date;
}
