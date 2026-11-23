import type { Room, RoomFees, RoomStatus } from "../../domain/room.js";

export interface RoomSummaryDto {
  id: string;
  title: string;
  address: string;
  district: string;
  price: number;
  area: number;
  amenities: string[];
  images: Array<{ url: string; order: number }>;
  lat: number;
  lng: number;
  status: RoomStatus;
}

export interface RoomCompareDto extends RoomSummaryDto {
  fees: RoomFees;
  depositMonths: number;
}

export interface RoomDetailsDto extends RoomCompareDto {
  dimensions: string;
  pros: string;
  cons: string;
  host: { name: string; phone: string; zalo: string };
  source: { name: string; url: string };
  trustScore: number;
  updatedAt: string;
}

/** Documents are mapped explicitly so internal fields (_id, __v, noise and traffic scores) never leak. */
export function toRoomSummary(room: Room): RoomSummaryDto {
  return {
    id: room.id,
    title: room.title,
    address: room.address,
    district: room.district,
    price: room.price,
    area: room.area,
    amenities: [...room.amenities],
    images: room.images.map((image) => ({ url: image.url, order: image.order })),
    lat: room.location.lat,
    lng: room.location.lng,
    status: room.status,
  };
}

export function toRoomCompare(room: Room): RoomCompareDto {
  return { ...toRoomSummary(room), fees: { ...room.fees }, depositMonths: room.depositMonths };
}

export function toRoomDetails(room: Room): RoomDetailsDto {
  return {
    ...toRoomCompare(room),
    dimensions: room.dimensions,
    pros: room.pros,
    cons: room.cons,
    host: { ...room.host },
    source: { ...room.source },
    trustScore: room.trustScore,
    updatedAt: room.updatedAt.toISOString(),
  };
}
