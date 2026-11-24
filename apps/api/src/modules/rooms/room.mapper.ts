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

export interface RoomCompareDto extends RoomSummaryDto {
  fees: RoomFees;
  depositMonths: number;
}

export interface RoomDetailsDto extends RoomCompareDto {
  dimensions: string;
  roomType: RoomType;
  pros: string;
  cons: string;
  host: { name: string; phone: string; zalo: string };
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

export function toRoomCompare(room: Room): RoomCompareDto {
  return { ...toRoomSummary(room), fees: { ...room.fees }, depositMonths: room.depositMonths };
}

export function toRoomDetails(room: Room): RoomDetailsDto {
  return {
    ...toRoomCompare(room),
    dimensions: room.dimensions,
    roomType: room.roomType,
    pros: room.pros,
    cons: room.cons,
    host: { ...room.host },
    source: { ...room.source },
    updatedAt: room.updatedAt.toISOString(),
  };
}
