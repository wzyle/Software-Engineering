const searchContext = (id?: string | null) => (id ? `?searchId=${encodeURIComponent(id)}` : "");

export const ROUTES = {
  home: "/",
  search: "/tim-phong",
  compare: "/so-sanh",
  room: (id: number | string, searchId?: string | null) => `/phong/${id}${searchContext(searchId)}`,
  compareSearch: (searchId?: string | null) => `/so-sanh${searchContext(searchId)}`,
  searchSnapshot: (searchId?: string | null) => `/tim-phong${searchContext(searchId)}`,
} as const;
