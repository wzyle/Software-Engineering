import { describe, expect, it, vi } from "vitest";
import { ExternalServiceError, type FetchFn } from "../../common/http.js";
import { HttpGeminiClient } from "./gemini.client.js";
import { MapboxGeocodingClient, StaticGeocodingClient } from "./geocoding.client.js";
import { NoopRoutingClient, OsrmRoutingClient } from "./routing.client.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fakeFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  return vi.fn<FetchFn>(async (input, init) => handler(String(input), init ?? {}));
}

const from = { lat: 10.7742, lng: 106.6665 };
const to = { lat: 10.7721, lng: 106.6604 };

describe("OsrmRoutingClient", () => {
  it("returns the road distance in km", async () => {
    const fetchFn = fakeFetch(() => jsonResponse({ code: "Ok", routes: [{ distance: 1834.2 }] }));
    const client = new OsrmRoutingClient("https://osrm.test/", 1000, fetchFn);
    expect(await client.route(from, to)).toEqual({ distanceKm: 1.8342 });
    expect(fetchFn.mock.calls[0]?.[0]).toBe(
      "https://osrm.test/route/v1/driving/106.6665,10.7742;106.6604,10.7721?overview=false",
    );
  });

  it("returns null when there is no route", async () => {
    const fetchFn = fakeFetch(() => jsonResponse({ code: "NoRoute", routes: [] }));
    expect(
      await new OsrmRoutingClient("https://osrm.test", 1000, fetchFn).route(from, to),
    ).toBeNull();
  });

  it("throws ExternalServiceError on HTTP errors and network failures", async () => {
    const down = fakeFetch(() => jsonResponse({}, 503));
    await expect(
      new OsrmRoutingClient("https://osrm.test", 1000, down).route(from, to),
    ).rejects.toThrow(ExternalServiceError);
    const broken = fakeFetch(() => {
      throw new TypeError("fetch failed");
    });
    await expect(
      new OsrmRoutingClient("https://osrm.test", 1000, broken).route(from, to),
    ).rejects.toThrow(/request failed/);
  });

  it("times out slow responses", async () => {
    const slow = vi.fn<FetchFn>(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    await expect(
      new OsrmRoutingClient("https://osrm.test", 120, slow).route(from, to),
    ).rejects.toThrow(/timed out/);
  });
});

describe("NoopRoutingClient", () => {
  it("never answers", async () => {
    expect(await new NoopRoutingClient().route()).toBeNull();
  });
});

describe("HttpGeminiClient", () => {
  it("sends the key in a header and returns the text", async () => {
    const fetchFn = fakeFetch(() =>
      jsonResponse({ candidates: [{ content: { parts: [{ text: "Xin " }, { text: "chào" }] } }] }),
    );
    const client = new HttpGeminiClient("secret-key", "gemini-test", 1000, fetchFn);
    expect(await client.generateText("hi")).toBe("Xin chào");
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(String(url)).not.toContain("secret-key");
    expect(new Headers(init?.headers).get("x-goog-api-key")).toBe("secret-key");
  });

  it("throws on empty answers without leaking the key", async () => {
    const fetchFn = fakeFetch(() => jsonResponse({ candidates: [] }));
    const client = new HttpGeminiClient("secret-key", "gemini-test", 1000, fetchFn);
    const error = await client.generateText("hi").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ExternalServiceError);
    expect(String(error)).not.toContain("secret-key");
  });
});

describe("geocoding clients", () => {
  it("searches the static list ignoring case and diacritics", async () => {
    const results = await new StaticGeocodingClient().search("bach khoa", 5);
    expect(results.map((r) => r.name)).toEqual(["ĐH Bách Khoa"]);
    expect(results[0]).toMatchObject({ lat: 10.7721, lng: 106.6604 });
  });

  it("maps Mapbox features and keeps the token out of errors", async () => {
    const ok = fakeFetch(() =>
      jsonResponse({
        features: [
          {
            geometry: { coordinates: [106.7, 10.78] },
            properties: { name: "Chợ Bến Thành", full_address: "Lê Lợi, Quận 1" },
          },
        ],
      }),
    );
    const client = new MapboxGeocodingClient("tok-123", 1000, ok);
    expect(await client.search("ben thanh", 5)).toEqual([
      { name: "Chợ Bến Thành", address: "Lê Lợi, Quận 1", lat: 10.78, lng: 106.7 },
    ]);
    expect(ok.mock.calls[0]?.[0]).toContain("bbox=106.35%2C10.35%2C107.05%2C11.2");

    const bad = new MapboxGeocodingClient(
      "tok-123",
      1000,
      fakeFetch(() => jsonResponse({}, 401)),
    );
    const error = await bad.search("x", 5).catch((e: unknown) => e);
    expect(String(error)).toContain("HTTP 401");
    expect(String(error)).not.toContain("tok-123");
  });
});
