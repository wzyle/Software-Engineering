export const ROUTES = {
  home: "/",
  search: "/tim-phong",
  compare: "/so-sanh",
  room: (id: number | string) => `/phong/${id}`,
} as const;
