/**
 * The query string that identifies a search. `from` is the address of the page the link starts on:
 * its sentence (`q`) and chips (`filters`) are carried along, so coming back restores them.
 */
export const searchContext = (id?: string | null, from?: URLSearchParams) => {
  if (!id) return "";
  const next = new URLSearchParams({ searchId: id });
  for (const key of ["q", "filters"]) {
    const value = from?.get(key);
    if (value) next.set(key, value);
  }
  return `?${next}`;
};

export const ROUTES = {
  home: "/",
  search: "/tim-phong",
  compare: "/so-sanh",
  saved: "/phong-da-luu",
  password: "/doi-mat-khau",
  listings: "/tin-dang-cua-toi",
  myListings: "/tin-cua-toi",
  submitListing: "/dang-tin",
  editListing: (id: string) => `/tin-cua-toi/${encodeURIComponent(id)}/sua`,
  room: (id: number | string, searchId?: string | null, from?: URLSearchParams) =>
    `/phong/${id}${searchContext(searchId, from)}`,
  compareSearch: (searchId?: string | null, from?: URLSearchParams) =>
    `/so-sanh${searchContext(searchId, from)}`,
  searchSnapshot: (searchId?: string | null, from?: URLSearchParams) =>
    `/tim-phong${searchContext(searchId, from)}`,
} as const;
