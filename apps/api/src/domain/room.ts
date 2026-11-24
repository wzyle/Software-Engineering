export type RoomStatus = "AVAILABLE" | "RENTED" | "REMOVED";
export type RoomType = "PHONG_TRO" | "CAN_HO" | "NHA_NGUYEN_CAN" | "KY_TUC_XA";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface RoomFees {
  /** đ per kWh */
  electricity: number;
  /** đ per person per month */
  water: number;
  /** đ per month, 0 = free */
  internet: number;
  /** đ per month, 0 = free */
  parking: number;
}

export interface Room {
  id: string;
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
  fees: RoomFees;
  depositMonths: number;
  pros: string;
  cons: string;
  /** 0-10, 10 = very noisy */
  noiseScore: number;
  /** 0-10, 10 = heavy peak-hour traffic */
  trafficScore: number;
  host: { name: string; phone: string; zalo: string };
  source: { name: string; url: string };
  images: Array<{ url: string; order: number }>;
  status: RoomStatus;
  trustScore: number;
  createdAt: Date;
  updatedAt: Date;
}
