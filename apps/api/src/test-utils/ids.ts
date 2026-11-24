import { seedRoomId } from "../data/seed/rooms.seed.js";

/** Id of the n-th sample room of the prototype (1 to 12), as the API returns it. */
export const rid = (n: number | string): string => seedRoomId(Number(n));
