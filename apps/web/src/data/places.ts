import catalog from "../../../../packages/geo-data/catalog.json";
import type { Place } from "@/types/room";

type CatalogPoint = { name: string; address: string; lat: number; lng: number };

const toPlace = ({ name, address, lat, lng }: CatalogPoint): Place => ({
  n: name,
  a: address,
  lat,
  lng,
});

const byIds = (ids: readonly string[]) =>
  ids.flatMap((id) => {
    const entry = catalog.places.find((place) => place.id === id);
    return entry ? [toPlace(entry)] : [];
  });

/** Quick choices in the destination menus. Every other place is found by searching. */
export const HOME_PLACES: readonly Place[] = byIds(catalog.homePlaceIds);
export const SEARCH_PLACES: readonly Place[] = byIds(catalog.searchPlaceIds);

const CATALOG: readonly Place[] = [
  ...catalog.places.map(toPlace),
  ...catalog.metroLine1.map((station) => toPlace({ ...station, name: `Ga ${station.name}` })),
];

/** The catalogue entry of a place the API only named, to get its address. */
export const catalogPlace = (name: string): Place | undefined =>
  CATALOG.find((place) => place.n === name);
