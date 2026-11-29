import catalog from "../../../../packages/geo-data/catalog.json";

export interface MetroStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

/** Metro line 1 from the shared catalogue, in line order. */
export const METRO_LINE: readonly MetroStop[] = catalog.metroLine1.map(
  ({ id, name, lat, lng }) => ({ id, name: `Ga ${name}`, lat, lng }),
);
