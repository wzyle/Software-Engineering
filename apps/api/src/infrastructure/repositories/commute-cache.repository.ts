export interface CachedCommute {
  roomId: string;
  /** "lat,lng" rounded to 4 decimals */
  destinationKey: string;
  distanceKm: number;
  motorbikeMin: number;
  motorbikeKm: number;
  walkingMin: number;
  /**
   * Bus and Metro are estimates, so they are never saved any more. The fields stay for documents
   * written earlier; their values are ignored when the cache is read.
   */
  busMin: number | null;
  busRoute: string | null;
  metroMin: number | null;
  metroStation: string | null;
  computedAt: Date;
}

/** Caches only what a routing service answered. Estimates are cheap and never cached. */
export interface CommuteCacheRepository {
  find(roomId: string, destinationKey: string): Promise<CachedCommute | null>;
  save(entry: CachedCommute): Promise<void>;
}
