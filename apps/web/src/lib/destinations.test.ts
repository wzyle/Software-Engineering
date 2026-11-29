import { describe, expect, it } from "vitest";
import { SEARCH_PLACES } from "@/data/places";
import { toApiDestinations } from "@/services/searchApi";
import {
  addDestination,
  applyChange,
  destinationKey,
  mergeFromQuery,
  rememberChange,
  type TripDestination,
} from "./destinations";
import { pickPlace } from "./pickPlace";

const [bitexco, bachKhoa, khtn, kinhTe] = SEARCH_PLACES;
if (!bitexco || !bachKhoa || !khtn || !kinhTe) throw new Error("catalogue places missing");

const names = (list: readonly TripDestination[]) => list.map((d) => d.n);
const build = (...places: (typeof SEARCH_PLACES)[number][]) =>
  places.reduce<TripDestination[]>((list, place) => [...addDestination(list, place).list], []);

describe("one destination", () => {
  it("is sent in the contract shape with priority 1 by default", () => {
    expect(toApiDestinations(build(bachKhoa))).toEqual([
      {
        name: "ĐH Bách Khoa",
        address: "268 Lý Thường Kiệt, Quận 10",
        lat: 10.7721,
        lng: 106.6604,
        priority: 1,
      },
    ]);
  });

  it("can change priority and be removed, leaving an empty list for PUT", () => {
    const one = build(bachKhoa);
    const high = applyChange(one, { kind: "priority", name: bachKhoa.n, priority: 3 });
    expect(toApiDestinations(high)[0]?.priority).toBe(3);
    expect(destinationKey(high)).not.toBe(destinationKey(one));
    expect(applyChange(high, { kind: "remove", name: bachKhoa.n })).toEqual([]);
    expect(destinationKey([])).toBeNull();
  });
});

describe("three destinations", () => {
  const three = build(bitexco, bachKhoa, khtn);

  it("keeps the order and sends all three", () => {
    expect(names(three)).toEqual([bitexco.n, bachKhoa.n, khtn.n]);
    expect(toApiDestinations(three)).toHaveLength(3);
  });

  it("refuses a fourth one and a duplicate", () => {
    expect(addDestination(three, kinhTe)).toMatchObject({ ok: false, reason: "full" });
    expect(addDestination(three, bachKhoa)).toMatchObject({ ok: false, reason: "duplicate" });
    expect(applyChange(three, { kind: "add", place: kinhTe })).toEqual(three);
  });

  it("removes one in the middle and then accepts a new one", () => {
    const two = applyChange(three, { kind: "remove", name: bachKhoa.n });
    expect(names(applyChange(two, { kind: "add", place: kinhTe }))).toEqual([
      bitexco.n,
      khtn.n,
      kinhTe.n,
    ]);
  });
});

describe("places named in the query", () => {
  it("are appended and never replace a chosen destination", () => {
    const chosen = build(bitexco);
    const merged = mergeFromQuery(chosen, [bachKhoa, bitexco], []);
    expect(names(merged.list)).toEqual([bitexco.n, bachKhoa.n]);
    expect(names(merged.added)).toEqual([bachKhoa.n]);
  });

  it("report what does not fit", () => {
    const merged = mergeFromQuery(build(bitexco, khtn, kinhTe), [bachKhoa], []);
    expect(merged.added).toEqual([]);
    expect(merged.skipped).toEqual([bachKhoa]);
  });

  it("are not brought back after the user removed them", () => {
    expect(mergeFromQuery([], [bachKhoa], [bachKhoa.n]).list).toEqual([]);
  });

  it("are remembered only once the user changes them", () => {
    const fromQuery = mergeFromQuery([], [bachKhoa], []).list;
    const withMine = applyChange(fromQuery, { kind: "add", place: bitexco });
    expect(names(rememberChange([], withMine, { kind: "add", place: bitexco }))).toEqual([
      bitexco.n,
    ]);
    const change = { kind: "priority", name: bachKhoa.n, priority: 3 } as const;
    expect(names(rememberChange([], applyChange(fromQuery, change), change))).toEqual([bachKhoa.n]);
  });
});

describe("typing a place name", () => {
  it("takes an exact name or the only suggestion, never just the first of several", () => {
    expect(pickPlace("dh bach khoa", [bitexco, bachKhoa])).toBe(bachKhoa);
    expect(pickPlace("uit", [khtn])).toBe(khtn);
    expect(pickPlace("dh", [bachKhoa, khtn])).toBeNull();
    expect(pickPlace("xyz", [])).toBeNull();
  });
});
