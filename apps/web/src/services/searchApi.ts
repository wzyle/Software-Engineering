import type { Commute as ApiCommute } from "../../../api/src/domain/commute";
import type { Evaluation as ApiEvaluation } from "../../../api/src/domain/evaluation";
import type { Destination } from "../../../api/src/domain/search";
import type { RoomDetailsDto, RoomSummaryDto } from "../../../api/src/modules/rooms/room.mapper";
import type {
  CompareResponse,
  RoomDetailsResponse,
} from "../../../api/src/modules/rooms/room.service";
import type { SearchResponse } from "../../../api/src/modules/searches/search.mapper";
import type { CreateSearchInput } from "../../../api/src/modules/searches/search.schemas";
import { CRITERIA } from "@/lib/scoring";
import type { Evaluation, ImportanceLevel } from "@/types/preferences";
import type { Commute, Place, Room } from "@/types/room";

export type { CompareResponse, RoomDetailsResponse, SearchResponse, CreateSearchInput };
export const BROWSE_BUDGET = 1_000_000_000;
const IMPORTANCE = { low: "Thấp", medium: "Vừa", high: "Cao" } satisfies Record<
  string,
  ImportanceLevel
>;
export const API_IMPORTANCE = { Thấp: "low", Vừa: "medium", Cao: "high" } as const;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super(`Homie API returned HTTP ${status}`);
    this.name = "ApiError";
  }
}

async function apiRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const base = (import.meta.env?.VITE_API_ORIGIN ?? "").replace(/\/$/, "");
  const response = await fetch(`${base}/api/v1${path}`, {
    method,
    signal,
    headers: {
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: { code?: string };
    } | null;
    throw new ApiError(response.status, payload?.error?.code);
  }
  return response.json() as Promise<T>;
}

export const createSearch = (body: CreateSearchInput, signal?: AbortSignal) =>
  apiRequest<SearchResponse>("/searches", "POST", body, signal);
export const readSearch = (id: string, signal?: AbortSignal) =>
  apiRequest<SearchResponse>(`/searches/${encodeURIComponent(id)}`, "GET", undefined, signal);
export const changeDestinations = (id: string, place: Place | null) =>
  apiRequest<SearchResponse>(`/searches/${encodeURIComponent(id)}/destinations`, "PUT", {
    destinations: place ? [toDestination(place)] : [],
  });
export const readRoom = (id: string, searchId?: string | null) =>
  apiRequest<RoomDetailsResponse>(
    `/rooms/${encodeURIComponent(id)}${searchId ? `?searchId=${encodeURIComponent(searchId)}` : ""}`,
  );
export const compareRooms = (searchId: string, roomIds: readonly string[], signal?: AbortSignal) =>
  apiRequest<CompareResponse>("/rooms/compare", "POST", { searchId, roomIds }, signal);

export const toDestination = (place: Place): Destination => ({
  name: place.n,
  address: place.a,
  lat: place.lat,
  lng: place.lng,
  priority: 1,
});
export const fromDestination = (place: Omit<Destination, "priority">): Place => ({
  n: place.name,
  a: place.address,
  lat: place.lat,
  lng: place.lng,
});
export const suggestPlaces = (query: string, signal?: AbortSignal) =>
  apiRequest<Array<Omit<Destination, "priority">>>(
    `/places/suggest?q=${encodeURIComponent(query)}`,
    "GET",
    undefined,
    signal,
  ).then((places) => places.map(fromDestination));

export async function findDestination(name: string, signal?: AbortSignal): Promise<Place | null> {
  const places = await suggestPlaces(name, signal);
  return places.find((place) => place.n.toLowerCase() === name.toLowerCase()) ?? places[0] ?? null;
}

export function toRoom(dto: RoomSummaryDto | RoomDetailsDto): Room {
  const details = "fees" in dto ? dto : null;
  return {
    id: dto.id,
    name: dto.title,
    addr: dto.address,
    district: dto.district,
    price: dto.price,
    area: dto.area,
    dims: details?.dimensions ?? "",
    lat: dto.lat,
    lng: dto.lng,
    amen: dto.amenities,
    images: dto.images,
    fees: {
      e: details?.fees.electricity ?? null,
      w: details?.fees.water ?? null,
      i: details?.fees.internet ?? null,
      p: details?.fees.parking ?? null,
    },
    dep: details?.depositMonths ?? 0,
    pros: details?.pros ?? "",
    cons: details?.cons ?? "",
    host: details?.host.name ?? "",
    phone: details?.host.phone ?? "",
  };
}

export function toEvaluation(dto?: ApiEvaluation | null): Evaluation | null {
  if (!dto) return null;
  return {
    total: dto.total,
    label: dto.label,
    met: dto.criteriaMet,
    criteria: dto.criteria.map((item) => ({
      ...item,
      icon: CRITERIA.find(({ key }) => key === item.key)?.icon ?? "check",
      raw: item.score,
      importance: IMPORTANCE[item.importance],
    })),
  };
}

export function toCommute(dto?: ApiCommute): Commute | null {
  if (!dto) return null;
  return {
    km: dto.distanceKm,
    moto: { min: dto.motorbike.minutes, km: dto.motorbike.km },
    walk: { min: dto.walking.minutes },
    bus: { min: dto.bus.minutes, route: dto.bus.route },
    metro:
      dto.metro.minutes !== null && dto.metro.station
        ? { min: dto.metro.minutes, station: dto.metro.station }
        : null,
  };
}
