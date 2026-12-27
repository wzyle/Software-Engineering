import type { Room, RoomFees, RoomStatus, RoomType } from "../../domain/room.js";

export interface RoomSummaryDto {
  id: string;
  title: string;
  address: string;
  district: string;
  price: number;
  area: number;
  amenities: string[];
  /** Image URLs sorted by their order */
  images: string[];
  lat: number;
  lng: number;
  status: RoomStatus;
}

export interface RoomDetailsDto extends RoomSummaryDto {
  rules: string[];
  fees: RoomFees;
  depositMonths: number | null;
  dimensions: string;
  roomType: RoomType;
  pros: string;
  cons: string;
  host: { name: string; phone: string | null; zalo: string | null };
  source: { name: string; url: string };
  updatedAt: string;
}

/**
 * Documents are mapped explicitly so internal fields never leak: _id, __v, noise and traffic scores,
 * and the internal trustScore, which stays in the database and the domain but is never returned.
 */
export function toRoomSummary(room: Room): RoomSummaryDto {
  return {
    id: room.id,
    title: room.title,
    address: room.address,
    district: room.district,
    price: room.price,
    area: room.area,
    amenities: [...room.amenities],
    images: [...room.images].sort((a, b) => a.order - b.order).map((image) => image.url),
    lat: room.location.lat,
    lng: room.location.lng,
    status: room.status,
  };
}

export function toRoomDetails(room: Room): RoomDetailsDto {
  return {
    ...toRoomSummary(room),
    rules: [...(room.rules ?? [])],
    fees: { ...room.fees },
    depositMonths: room.depositMonths,
    dimensions: room.dimensions,
    roomType: room.roomType,
    pros: room.pros,
    cons: room.cons,
    host: { name: room.host.name, phone: room.host.phone || null, zalo: room.host.zalo || null },
    source: { ...room.source },
    updatedAt: room.updatedAt.toISOString(),
  };
}
