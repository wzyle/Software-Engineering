import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SearchFilters } from "@/types/search";
import { useSearchFilters } from "./useSearchFilters";

const filled: SearchFilters = {
  minPrice: 2,
  price: 5,
  districts: ["Tân Phú"],
  area: 20,
  amenities: ["Máy lạnh"],
  roomType: "CAN_HO",
};

const empty: SearchFilters = {
  minPrice: null,
  price: null,
  districts: [],
  area: null,
  amenities: [],
  roomType: null,
};

function setup(filters: SearchFilters) {
  const change = vi.fn<(next: SearchFilters) => void>();
  const { result } = renderHook(() => useSearchFilters(filters, change));
  return { api: result.current, change };
}

function lastChange(change: ReturnType<typeof setup>["change"]): SearchFilters {
  const next = change.mock.calls[0]?.[0];
  if (!next) throw new Error("change was not called");
  return next;
}

describe("useSearchFilters normal use", () => {
  it("exposes the filters it was given", () => {
    expect(setup(filled).api.filters).toBe(filled);
  });

  it("sets the highest price and keeps a lower bound that still fits", () => {
    const { api, change } = setup(filled);
    api.setPrice(8);
    expect(lastChange(change)).toEqual({ ...filled, price: 8 });
  });

  it("clears the lowest price only", () => {
    const { api, change } = setup(filled);
    api.clearMinPrice();
    expect(lastChange(change)).toEqual({ ...filled, minPrice: null });
  });

  it("clears the room type only", () => {
    const { api, change } = setup(filled);
    api.clearRoomType();
    expect(lastChange(change)).toEqual({ ...filled, roomType: null });
  });

  it("sets the minimum area", () => {
    const { api, change } = setup(filled);
    api.setArea(30);
    expect(lastChange(change)).toEqual({ ...filled, area: 30 });
  });

  it("adds a district that is not selected yet", () => {
    const { api, change } = setup(filled);
    api.toggleDistrict("Quận 1");
    expect(lastChange(change).districts).toEqual(["Tân Phú", "Quận 1"]);
  });

  it("removes a district that is already selected", () => {
    const { api, change } = setup(filled);
    api.toggleDistrict("Tân Phú");
    expect(lastChange(change).districts).toEqual([]);
  });

  it("adds an amenity that is not selected yet", () => {
    const { api, change } = setup(filled);
    api.toggleAmenity("Gác lửng");
    expect(lastChange(change).amenities).toEqual(["Máy lạnh", "Gác lửng"]);
  });

  it("removes an amenity that is already selected", () => {
    const { api, change } = setup(filled);
    api.toggleAmenity("Máy lạnh");
    expect(lastChange(change).amenities).toEqual([]);
  });

  it("clears every filter", () => {
    const { api, change } = setup(filled);
    api.clear();
    expect(lastChange(change)).toEqual(empty);
  });
});

describe("useSearchFilters boundaries", () => {
  it("keeps the lower bound when the highest price equals it", () => {
    const { api, change } = setup(filled);
    api.setPrice(2);
    expect(lastChange(change).minPrice).toBe(2);
  });

  it("drops the lower bound when the highest price is just below it", () => {
    const { api, change } = setup(filled);
    api.setPrice(1.99);
    expect(lastChange(change)).toMatchObject({ price: 1.99, minPrice: null });
  });

  it("keeps the lower bound when the highest price is just above it", () => {
    const { api, change } = setup(filled);
    api.setPrice(2.01);
    expect(lastChange(change).minPrice).toBe(2);
  });

  it("drops the lower bound when the highest price is zero", () => {
    const { api, change } = setup(filled);
    api.setPrice(0);
    expect(lastChange(change)).toMatchObject({ price: 0, minPrice: null });
  });

  it("removes the highest price with null and keeps the lower bound", () => {
    const { api, change } = setup(filled);
    api.setPrice(null);
    expect(lastChange(change)).toMatchObject({ price: null, minPrice: 2 });
  });

  it("accepts a highest price when there is no lower bound", () => {
    const { api, change } = setup(empty);
    api.setPrice(0);
    expect(lastChange(change)).toMatchObject({ price: 0, minPrice: null });
  });

  it("accepts an area of zero", () => {
    const { api, change } = setup(filled);
    api.setArea(0);
    expect(lastChange(change).area).toBe(0);
  });

  it("removes the area with null", () => {
    const { api, change } = setup(filled);
    api.setArea(null);
    expect(lastChange(change).area).toBeNull();
  });

  it("adds the first district to an empty list", () => {
    const { api, change } = setup(empty);
    api.toggleDistrict("Quận 1");
    expect(lastChange(change).districts).toEqual(["Quận 1"]);
  });

  it("adds the first amenity to an empty list", () => {
    const { api, change } = setup(empty);
    api.toggleAmenity("Gác lửng");
    expect(lastChange(change).amenities).toEqual(["Gác lửng"]);
  });

  it("removes only the toggled district from a list of two", () => {
    const { api, change } = setup({ ...filled, districts: ["A", "B"] });
    api.toggleDistrict("A");
    expect(lastChange(change).districts).toEqual(["B"]);
  });

  it("clearing already empty filters still reports empty filters", () => {
    const { api, change } = setup(empty);
    api.clear();
    expect(lastChange(change)).toEqual(empty);
  });
});

describe("useSearchFilters errors", () => {
  it("lets an error from the change callback reach the caller", () => {
    const change = vi.fn<(next: SearchFilters) => void>(() => {
      throw new Error("store is broken");
    });
    const api = useSearchFilters(filled, change);
    expect(() => api.clear()).toThrow("store is broken");
  });

  it("does not change the given filters when toggling", () => {
    const input: SearchFilters = { ...filled, districts: ["A"], amenities: ["X"] };
    const { api } = setup(input);
    api.toggleDistrict("B");
    api.toggleAmenity("Y");
    expect(input.districts).toEqual(["A"]);
    expect(input.amenities).toEqual(["X"]);
  });

  it("treats an empty district name as an ordinary value that can be toggled", () => {
    const { api, change } = setup(empty);
    api.toggleDistrict("");
    expect(lastChange(change).districts).toEqual([""]);
  });

  it("calls the change callback exactly once per action", () => {
    const { api, change } = setup(filled);
    api.setArea(10);
    expect(change).toHaveBeenCalledTimes(1);
  });
});
