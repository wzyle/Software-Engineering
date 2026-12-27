import type { Commute as ApiCommute } from "../../../api/src/domain/commute";
import type { Evaluation as ApiEvaluation } from "../../../api/src/domain/evaluation";
import type { Destination } from "../../../api/src/domain/search";
import type { RoomDetailsDto, RoomSummaryDto } from "../../../api/src/modules/rooms/room.mapper";
import type { SavedRoomDto } from "../../../api/src/modules/saved-rooms/saved-room.service";
import type { RoomRouteResponse } from "../../../api/src/modules/rooms/room-route.service";
import type {
  CompareResponse,
  RoomDetailsResponse,
} from "../../../api/src/modules/rooms/room.service";
import type { SearchResponse } from "../../../api/src/modules/searches/search.mapper";
import type { CreateSearchInput } from "../../../api/src/modules/searches/search.schemas";
import { catalogPlace } from "@/data/places";
import { BROWSE_BUDGET, toApiDestination } from "@/features/search/searchRequest";
import { ApiError } from "@/lib/apiError";
import { toPriority, type TripDestination } from "@/lib/destinations";
import { CRITERIA } from "@/lib/scoring";
import type { Evaluation, ImportanceLevel } from "@/types/preferences";
import type { Commute, Place, Room } from "@/types/room";

export type {
  CompareResponse,
  RoomDetailsResponse,
  RoomRouteResponse,
  SearchResponse,
  CreateSearchInput,
};
export { ApiError, BROWSE_BUDGET };
const IMPORTANCE = { low: "Thấp", medium: "Vừa", high: "Cao" } satisfies Record<
  string,
  ImportanceLevel
>;
export const API_IMPORTANCE = { Thấp: "low", Vừa: "medium", Cao: "high" } as const;

/** A request that gets no answer in this time fails, so the page can show an error and a retry. */
export const REQUEST_TIMEOUT_MS = 15_000;

export async function apiRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
  token?: string | null,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<T> {
  const base = (import.meta.env?.VITE_API_ORIGIN ?? "").replace(/\/$/, "");
  const multipart = body instanceof FormData;
  const timeout = AbortSignal.timeout(timeoutMs);
  const response = await fetch(`${base}/api/v1${path}`, {
    method,
    ...(token || path.startsWith("/auth/") ? { redirect: "error" as const } : {}),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: {
      Accept: "application/json",
      ...(body === undefined || multipart ? {} : { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: multipart ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: { code?: string };
    } | null;
    throw new ApiError(response.status, payload?.error?.code);
  }
  return (response.status === 204 ? undefined : response.json()) as Promise<T>;
}

export const createSearch = (body: CreateSearchInput, signal?: AbortSignal) =>
  apiRequest<SearchResponse>("/searches", "POST", body, signal);
export const readSearch = (id: string, signal?: AbortSignal) =>
  apiRequest<SearchResponse>(`/searches/${encodeURIComponent(id)}`, "GET", undefined, signal);
const savedRoom = (token: string, roomId: string, method: "PUT" | "DELETE") =>
  apiRequest<void>(
    `/me/saved-rooms/${encodeURIComponent(roomId)}`,
    method,
    undefined,
    undefined,
    token,
  );
export const saveRoom = (token: string, roomId: string) => savedRoom(token, roomId, "PUT");
export const removeSavedRoom = (token: string, roomId: string) =>
  savedRoom(token, roomId, "DELETE");
export const listSavedRooms = (token: string) =>
  apiRequest<{ items: SavedRoomDto[] }>("/me/saved-rooms", "GET", undefined, undefined, token);

export const reportRoom = (token: string, roomId: string, reason: string) =>
  apiRequest<{ reportId: string }>(
    `/rooms/${encodeURIComponent(roomId)}/reports`,
    "POST",
    { reason },
    undefined,
    token,
  );

export const toApiDestinations = (destinations: readonly TripDestination[]) =>
  destinations.map(toApiDestination);

export const changeDestinations = (id: string, destinations: readonly TripDestination[]) =>
  apiRequest<SearchResponse>(`/searches/${encodeURIComponent(id)}/destinations`, "PUT", {
    destinations: destinations.map(toApiDestination),
  });
export const readRoom = (id: string, searchId?: string | null) =>
  apiRequest<RoomDetailsResponse>(
    `/rooms/${encodeURIComponent(id)}${searchId ? `?searchId=${encodeURIComponent(searchId)}` : ""}`,
  );
export const readRoute = (
  roomId: string,
  to: { lat: number; lng: number },
  mode: "motorbike" | "walking" | "metro",
  signal?: AbortSignal,
) =>
  apiRequest<RoomRouteResponse>(
    `/rooms/${encodeURIComponent(roomId)}/route?${new URLSearchParams({
      lat: String(to.lat),
      lng: String(to.lng),
      mode,
    })}`,
    "GET",
    undefined,
    signal,
  );
export const compareRooms = (searchId: string, roomIds: readonly string[], signal?: AbortSignal) =>
  apiRequest<CompareResponse>("/rooms/compare", "POST", { searchId, roomIds }, signal);

export const fromDestination = (destination: Destination): TripDestination => ({
  n: destination.name,
  a: destination.address,
  lat: destination.lat,
  lng: destination.lng,
  priority: toPriority(destination.priority),
});

/** Places the API read from the query, with the catalogue address. */
export const mentionedPlaces = (parsed: SearchResponse["parsed"]): Place[] =>
  parsed.destinations.map(({ name, lat, lng }) => ({
    n: name,
    a: catalogPlace(name)?.a ?? "",
    lat,
    lng,
  }));

/** `external` also searches the map: only for a search the user submitted, never while typing. */
export const suggestPlaces = (query: string, signal?: AbortSignal, external = false) =>
  apiRequest<Array<Omit<Destination, "priority">>>(
    `/places/suggest?q=${encodeURIComponent(query)}${external ? "&external=true" : ""}`,
    "GET",
    undefined,
    signal,
  ).then((places) =>
    places.map(({ name, address, lat, lng }): Place => ({ n: name, a: address, lat, lng })),
  );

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
    moto: {
      min: dto.motorbike.minutes,
      km: dto.motorbike.km,
      estimated: dto.motorbike.source === "estimate",
    },
    walk: { min: dto.walking.minutes, estimated: dto.walking.source === "estimate" },
    bus: { min: dto.bus.minutes, route: dto.bus.route },
    metro:
      dto.metro.minutes !== null && dto.metro.station
        ? { min: dto.metro.minutes, station: dto.metro.station }
        : null,
  };
}

export interface DestinationCommute {
  destination: TripDestination;
  commute: Commute;
}

/** One entry per destination: the API returns the commutes in destination order. */
export function toCommutes(
  destinations: readonly TripDestination[],
  commutes: readonly ApiCommute[] | undefined,
): DestinationCommute[] {
  return destinations.flatMap((destination, index) => {
    const commute = toCommute(commutes?.[index]);
    return commute ? [{ destination, commute }] : [];
  });
}

export interface ProviderListingItem {
  id: string;
  title: string;
  address: string;
  price: number;
  status: "AVAILABLE" | "RENTED";
}

export interface ProviderListingsResponse {
  items: ProviderListingItem[];
}

export const listMyListings = (accessToken: string, signal?: AbortSignal) =>
  apiRequest<ProviderListingsResponse>("/me/listings", "GET", undefined, signal, accessToken);

export const deleteListing = (roomId: string, accessToken: string) =>
  apiRequest<void>(
    `/listings/${encodeURIComponent(roomId)}`,
    "DELETE",
    undefined,
    undefined,
    accessToken,
  );
