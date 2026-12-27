import { Types } from "mongoose";
import type { Room, RoomStatus, RoomType } from "../../../domain/room.js";
import type { Importance, PriceRange, Search } from "../../../domain/search.js";
import type { CachedCommute } from "../commute-cache.repository.js";
import type { CommuteCacheDoc, GeoPointDoc, RoomDoc, SearchDoc } from "../../db/schemas.js";

const OBJECT_ID = /^[0-9a-f]{24}$/i;

/** True when the string can be an ObjectId. Used to answer "not found" instead of failing on a bad id. */
export const isObjectId = (id: string): boolean => OBJECT_ID.test(id);

export const toObjectId = (id: string): Types.ObjectId => new Types.ObjectId(id);

const point = (lat: number, lng: number): GeoPointDoc => ({
  type: "Point",
  coordinates: [lng, lat],
});

export function roomToDoc(room: Room): RoomDoc {
  return {
    _id: toObjectId(room.id),
    ...(room.providerId ? { providerId: room.providerId } : {}),
    ...(room.rules !== undefined && { rules: [...room.rules] }),
    title: room.title,
    address: room.address,
    district: room.district,
    location: point(room.location.lat, room.location.lng),
    price: room.price,
    area: room.area,
    dimensions: room.dimensions,
    roomType: room.roomType,
    amenities: [...room.amenities],
    fees: { ...room.fees },
    depositMonths: room.depositMonths,
    pros: room.pros,
    cons: room.cons,
    noiseScore: room.noiseScore,
    trafficScore: room.trafficScore,
    host: { ...room.host },
    source: { ...room.source },
    images: room.images.map((image) => ({
      url: image.url,
      order: image.order,
      ...(image.publicId ? { publicId: image.publicId } : {}),
    })),
    status: room.status,
    trustScore: room.trustScore,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

export function docToRoom(doc: RoomDoc): Room {
  const [lng, lat] = doc.location.coordinates;
  return {
    id: doc._id.toHexString(),
    ...(doc.providerId ? { providerId: doc.providerId } : {}),
    ...(doc.rules !== undefined && { rules: [...doc.rules] }),
    title: doc.title,
    address: doc.address,
    district: doc.district,
    location: { lat, lng },
    price: doc.price,
    area: doc.area,
    dimensions: doc.dimensions,
    roomType: doc.roomType as RoomType,
    amenities: [...doc.amenities],
    fees: { ...doc.fees },
    depositMonths: doc.depositMonths,
    pros: doc.pros,
    cons: doc.cons,
    noiseScore: doc.noiseScore,
    trafficScore: doc.trafficScore,
    host: { ...doc.host },
    source: { ...doc.source },
    images: (doc.images ?? []).map((image) => ({
      url: image.url,
      order: image.order,
      ...(image.publicId ? { publicId: image.publicId } : {}),
    })),
    status: doc.status as RoomStatus,
    trustScore: doc.trustScore,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function searchToDoc(search: Search): SearchDoc {
  return {
    _id: toObjectId(search.id),
    query: search.query,
    parsed: {
      ...search.parsed,
      ...(search.parsed.priceRange ? { priceRange: { ...search.parsed.priceRange } } : {}),
      district: [...search.parsed.district],
      amenities: [...search.parsed.amenities],
      destinations: (search.parsed.destinations ?? []).map((place) => ({ ...place })),
    },
    budget: search.budget,
    ...(search.priceRange !== undefined && {
      priceRange: search.priceRange === null ? null : { ...search.priceRange },
    }),
    importance: { ...search.importance },
    destinations: search.destinations.map((d) => ({
      name: d.name,
      address: d.address,
      location: point(d.lat, d.lng),
      priority: d.priority,
    })),
    analyzed: search.analyzed,
    filters: {
      districts: [...search.filters.districts],
      minArea: search.filters.minArea,
      amenities: [...search.filters.amenities],
      roomType: search.filters.roomType,
    },
    results: search.results.map((item) => ({ ...item, roomId: toObjectId(item.roomId) })),
    nearMatches: search.nearMatches.map((item) => ({ ...item, roomId: toObjectId(item.roomId) })),
    createdAt: search.createdAt,
    updatedAt: search.updatedAt,
  };
}

/** Older snapshots used budget as an inclusive maximum. An explicit null range stays unbounded. */
function readPriceRange(
  range: PriceRange | null | undefined,
  budget: number | null,
): PriceRange | null {
  if (range === null) return null;
  if (range) {
    return {
      min: range.min ?? null,
      max: range.max ?? null,
      minInclusive: range.minInclusive,
      maxInclusive: range.maxInclusive,
    };
  }
  return budget === null
    ? null
    : { min: null, max: budget, minInclusive: true, maxInclusive: true };
}

export function docToSearch(doc: SearchDoc): Search {
  return {
    id: doc._id.toHexString(),
    query: doc.query ?? null,
    parsed: {
      budget: doc.parsed.budget ?? null,
      priceRange: readPriceRange(doc.parsed.priceRange, doc.parsed.budget ?? null),
      district: [...doc.parsed.district],
      amenities: [...doc.parsed.amenities],
      roomType: doc.parsed.roomType ?? null,
      minArea: doc.parsed.minArea ?? null,
      destinations: (doc.parsed.destinations ?? []).map(({ name, lat, lng }) => ({
        name,
        lat,
        lng,
      })),
    },
    budget: doc.budget ?? null,
    priceRange: readPriceRange(doc.priceRange, doc.budget ?? null),
    importance: doc.importance as Importance,
    destinations: doc.destinations.map((d) => ({
      name: d.name,
      address: d.address,
      lat: d.location.coordinates[1],
      lng: d.location.coordinates[0],
      priority: d.priority,
    })),
    analyzed: doc.analyzed ?? false,
    filters: {
      districts: [...doc.filters.districts],
      minArea: doc.filters.minArea ?? null,
      amenities: [...doc.filters.amenities],
      roomType: doc.filters.roomType ?? null,
    },
    results: doc.results.map((item) => ({
      roomId: item.roomId.toHexString(),
      commutes: item.commutes,
      evaluation: item.evaluation ?? null,
    })),
    nearMatches: doc.nearMatches.map((item) => ({
      roomId: item.roomId.toHexString(),
      commutes: item.commutes,
      evaluation: item.evaluation ?? null,
      overBudget: item.overBudget,
      closerByMinutes: item.closerByMinutes,
    })),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function cacheToDoc(entry: CachedCommute): CommuteCacheDoc {
  return { ...entry, roomId: toObjectId(entry.roomId) };
}

export function docToCache(doc: CommuteCacheDoc): CachedCommute {
  return {
    roomId: doc.roomId.toHexString(),
    destinationKey: doc.destinationKey,
    distanceKm: doc.distanceKm,
    motorbikeMin: doc.motorbikeMin,
    motorbikeKm: doc.motorbikeKm,
    walkingMin: doc.walkingMin,
    busMin: doc.busMin ?? null,
    busRoute: doc.busRoute ?? null,
    metroMin: doc.metroMin ?? null,
    metroStation: doc.metroStation ?? null,
    computedAt: doc.computedAt,
  };
}
