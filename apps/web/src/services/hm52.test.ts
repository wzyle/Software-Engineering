import { afterEach, expect, it, vi } from "vitest";
import * as api from "./searchApi";
import {
  appliedStore,
  compareStore,
  destinationsStore,
  lastSearchStore,
  preferencesStore,
} from "./browserStores";
import { roomId } from "@/lib/roomId";
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.dispatchEvent(new StorageEvent("storage"));
});
it("restores bounded, validated snapshots from storage", () => {
  const dest = { n: "A", a: "B", lat: 10, lng: 106, priority: 3 };
  const prefs = { budget: 3000000, budgetEdited: true, importance: { price: "Cao" } };
  localStorage.setItem(
    "homie-dests",
    JSON.stringify([null, {}, { n: "Bad", a: "" }, dest, dest, dest, dest]),
  );
  localStorage.setItem("homie-cmp-ids", JSON.stringify([null, 1, 1, "bad", 2, 3, 4, 5]));
  sessionStorage.setItem("homie-search-id", JSON.stringify(roomId(1)));
  sessionStorage.setItem("homie-prefs", JSON.stringify(prefs));
  sessionStorage.setItem("homie-applied", JSON.stringify({ ...prefs, destination: "A" }));
  window.dispatchEvent(new StorageEvent("storage"));
  expect(destinationsStore.getSnapshot()).toEqual([dest, dest, dest]);
  expect(compareStore.getSnapshot()).toEqual([1, 2, 3, 4].map(roomId));
  expect(lastSearchStore.getSnapshot()).toBe(roomId(1));
  expect(preferencesStore.getSnapshot()).toMatchObject({ budget: 3000000, budgetEdited: true });
  expect(appliedStore.getSnapshot()?.destination).toBe("A");
});
it("encodes path segments, sends private tokens and preserves route coordinates", async () => {
  const request = vi.fn(async () => Response.json({}));
  vi.stubGlobal("fetch", request);
  await api.deleteListing("a/b", "session");
  await api.readRoute("a/b", { lat: 10, lng: 106 }, "walking");
  await api.compareRooms("s", ["a", "b"]);
  await api.changeDestinations("s", []);
  expect(request).toHaveBeenCalledWith(
    "/api/v1/listings/a%2Fb",
    expect.objectContaining({
      method: "DELETE",
      headers: expect.objectContaining({ Authorization: "Bearer session" }),
    }),
  );
  expect(request).toHaveBeenCalledWith(
    "/api/v1/rooms/a%2Fb/route?lat=10&lng=106&mode=walking",
    expect.objectContaining({ method: "GET" }),
  );
  expect(request).toHaveBeenCalledWith(
    "/api/v1/rooms/compare",
    expect.objectContaining({ body: JSON.stringify({ searchId: "s", roomIds: ["a", "b"] }) }),
  );
  expect(request).toHaveBeenCalledWith(
    "/api/v1/searches/s/destinations",
    expect.objectContaining({ method: "PUT" }),
  );
});
it("pairs commute data by position and skips missing results", () => {
  const dest = api.fromDestination({ name: "A", address: "B", lat: 10, lng: 106, priority: 2 });
  const data = {
    destinationName: "A",
    distanceKm: 1,
    motorbike: { minutes: 4, km: 1, source: "routing", fromCache: false },
    walking: { minutes: 15, source: "estimate", fromCache: false },
    bus: { minutes: 10, route: "1", source: "estimate" },
    metro: { available: true, minutes: 6, station: "A", source: "estimate" },
  } as const;
  expect(api.toCommutes([dest, dest], [data])).toMatchObject([
    {
      destination: dest,
      commute: { moto: { estimated: false }, walk: { estimated: true }, metro: { station: "A" } },
    },
  ]);
  expect(api.toEvaluation(null)).toBeNull();
  expect(
    api.toEvaluation({ total: 70, label: "Phù hợp", criteriaMet: 1, criteria: [] }),
  ).toMatchObject({ total: 70, met: 1 });
});
