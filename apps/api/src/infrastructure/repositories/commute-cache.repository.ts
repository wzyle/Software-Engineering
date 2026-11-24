export interface CachedCommute {
  roomId: string;
  /** "lat,lng" rounded to 4 decimals */
  destinationKey: string;
  distanceKm: number;
  motorbikeMin: number;
  motorbikeKm: number;
  walkingMin: number;
  busMin: number;
  busRoute: string;
  metroMin: number | null;
  metroStation: string | null;
  computedAt: Date;
}

/** Caches commutes that a routing service answered. Estimates are cheap and never cached. */
export interface CommuteCacheRepository {
  find(roomId: string, destinationKey: string): Promise<CachedCommute | null>;
  save(entry: CachedCommute): Promise<void>;
}
