import { describe, expect, it, vi } from "vitest";
import { ExternalServiceError, type FetchFn } from "../../common/http.js";
import { HttpGeminiClient } from "./gemini.client.js";
import { MapboxGeocodingClient, StaticGeocodingClient } from "./geocoding.client.js";
import { RequestSpacer } from "./request-spacer.js";
import {
  MAX_TABLE_COORDINATES,
  NoopRoutingClient,
  OsrmRoutingClient,
  ROUTING_USER_AGENT,
  TABLE_MAX_WAIT_MS,
  TABLE_TIMEOUT_MS,
  type OsrmOptions,
} from "./routing.client.js";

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

const osrm = (fetchFn: FetchFn, extra: Partial<OsrmOptions> = {}) =>
  new OsrmRoutingClient({ roadUrl: "https://osrm.test/", timeoutMs: 1000, fetchFn, ...extra });

const routeAnswer = {
  code: "Ok",
  routes: [
    {
      distance: 1834.2,
      duration: 312,
      geometry: {
        type: "LineString",
        coordinates: [
          [106.6665, 10.7742],
          [106.6604, 10.7721],
        ],
      },
    },
  ],
};

describe("OsrmRoutingClient", () => {
  it("returns distance, the service duration and the shape as [lat, lng]", async () => {
    const fetchFn = fakeFetch(() => jsonResponse(routeAnswer));
    expect(await osrm(fetchFn).route(from, to, "motorbike")).toEqual({
      distanceKm: 1.8342,
      durationMin: 5.2,
      geometry: [
        [10.7742, 106.6665],
        [10.7721, 106.6604],
      ],
    });
    expect(fetchFn.mock.calls[0]?.[0]).toBe(
      "https://osrm.test/route/v1/driving/106.6665,10.7742;106.6604,10.7721?overview=full&geometries=geojson",
    );
    const headers = new Headers(fetchFn.mock.calls[0]?.[1]?.headers);
    expect(headers.get("user-agent")).toBe(ROUTING_USER_AGENT);
  });

  it("asks the foot service for walking, and the road service when there is none", async () => {
    const fetchFn = fakeFetch(() => jsonResponse(routeAnswer));
    const split = osrm(fetchFn, { footUrl: "https://foot.test/routed-foot" });
    await split.route(from, to, "walking");
    await split.route(from, to, "motorbike");
    await osrm(fetchFn).route(from, to, "walking");
    expect(fetchFn.mock.calls.map(([url]) => String(url).split("/route/")[0])).toEqual([
      "https://foot.test/routed-foot",
      "https://osrm.test",
      "https://osrm.test",
    ]);
  });

  it("asks many pairs in one table request and converts metres to km", async () => {
    const fetchFn = fakeFetch(() => jsonResponse({ code: "Ok", distances: [[1500], [null]] }));
    expect(await osrm(fetchFn).distances([from, to], [to], "walking")).toEqual([[1.5], [null]]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn.mock.calls[0]?.[0]).toBe(
      "https://osrm.test/table/v1/driving/106.6665,10.7742;106.6604,10.7721;106.6604,10.7721" +
        "?sources=0;1&destinations=2&annotations=distance",
    );
  });

  it("sends one table request and leaves the origins that do not fit unanswered", async () => {
    const fetchFn = fakeFetch((url) => {
      const sources = new URL(url).search.match(/sources=([^&]*)/)?.[1]?.split(";") ?? [];
      return jsonResponse({ code: "Ok", distances: sources.map(() => [1000, 2000, 3000]) });
    });
    const origins = Array.from({ length: 112 }, (_, i) => ({ lat: 10 + i / 1000, lng: 106 }));
    const rows = await osrm(fetchFn).distances(origins, [from, to, from], "motorbike");

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const path = new URL(String(fetchFn.mock.calls[0]?.[0])).pathname.split("/").at(-1) ?? "";
    expect(path.split(";")).toHaveLength(MAX_TABLE_COORDINATES);
    expect(rows).toHaveLength(112);
    expect(rows[96]).toEqual([1, 2, 3]);
    expect(rows[97]).toEqual([null, null, null]);
  });

  it("gives a table its own timeout, longer than that of a route", async () => {
    const slow = vi.fn<FetchFn>(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    const client = osrm(slow, { timeoutMs: 100, tableTimeoutMs: 150 });
    await expect(client.route(from, to, "walking")).rejects.toThrow("timed out after 100 ms");
    await expect(client.distances([from], [to], "walking")).rejects.toThrow(
      "timed out after 150 ms",
    );
    expect([TABLE_TIMEOUT_MS, TABLE_MAX_WAIT_MS]).toEqual([12_000, 12_000]);
  });

  it("returns null when there is no route and rejects a malformed table", async () => {
    const none = fakeFetch(() => jsonResponse({ code: "NoRoute", routes: [] }));
    expect(await osrm(none).route(from, to, "motorbike")).toBeNull();
    const short = fakeFetch(() => jsonResponse({ code: "Ok", distances: [] }));
    await expect(osrm(short).distances([from], [to], "motorbike")).rejects.toThrow(
      /unexpected table response/,
    );
  });

  it("throws ExternalServiceError on HTTP errors and network failures", async () => {
    const down = fakeFetch(() => jsonResponse({}, 503));
    await expect(osrm(down).route(from, to, "motorbike")).rejects.toThrow(ExternalServiceError);
    const broken = fakeFetch(() => {
      throw new TypeError("fetch failed");
    });
    await expect(osrm(broken).route(from, to, "motorbike")).rejects.toThrow(/request failed/);
  });

  it("times out slow responses", async () => {
    const slow = vi.fn<FetchFn>(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    await expect(osrm(slow, { timeoutMs: 120 }).route(from, to, "motorbike")).rejects.toThrow(
      /timed out/,
    );
  });
});

describe("RequestSpacer", () => {
  /** A clock that moves only when the spacer sleeps or a fake request takes time. */
  function fakeClock() {
    let time = 0;
    return {
      now: () => time,
      sleep: async (ms: number) => {
        time += ms;
      },
      /** A request that records when it starts and takes `ms`. */
      request: (starts: number[], ms: number) => async () => {
        starts.push(time);
        await Promise.resolve();
        time += ms;
      },
    };
  }

  it("never overlaps requests and rests one interval after each one ends", async () => {
    const clock = fakeClock();
    const spacer = new RequestSpacer(1000, 60_000, clock.now, clock.sleep);
    const starts: number[] = [];
    await Promise.all([1, 2, 3].map(() => spacer.run(clock.request(starts, 3000))));
    expect(starts).toEqual([0, 4000, 8000]);
  });

  it("goes on after a failed request", async () => {
    const clock = fakeClock();
    const spacer = new RequestSpacer(1000, 60_000, clock.now, clock.sleep);
    const failed = spacer.run(() => Promise.reject(new Error("HTTP 429")));
    const next = spacer.run(async () => "ok");
    await expect(failed).rejects.toThrow("HTTP 429");
    await expect(next).resolves.toBe("ok");
  });

  it("refuses a request that cannot start in time", async () => {
    const clock = fakeClock();
    const spacer = new RequestSpacer(1000, 1500, clock.now, clock.sleep);
    const starts: number[] = [];
    const results = await Promise.allSettled(
      [1, 2, 3, 4].map(() => spacer.run(clock.request(starts, 2000))),
    );
    // the second one waits too long for the first, the others are not even queued behind it
    expect(results[0]?.status).toBe("fulfilled");
    expect(results.at(-1)).toMatchObject({ status: "rejected" });
    expect((results.at(-1) as PromiseRejectedResult).reason).toBeInstanceOf(ExternalServiceError);
    expect(starts.length).toBeLessThan(4);
  });

  it("lets one request wait longer than the usual limit", async () => {
    const clock = fakeClock();
    const spacer = new RequestSpacer(1000, 500, clock.now, clock.sleep);
    const starts: number[] = [];
    await Promise.all([
      spacer.run(clock.request(starts, 3000)),
      spacer.run(clock.request(starts, 100), 12_000),
    ]);
    expect(starts).toEqual([0, 4000]);
  });

  it("does not queue anything with an interval of 0", async () => {
    const spacer = new RequestSpacer(0, 10);
    let running = 0;
    let most = 0;
    const request = async () => {
      most = Math.max(most, ++running);
      await Promise.resolve();
      running--;
    };
    await Promise.all([spacer.run(request), spacer.run(request)]);
    expect(most).toBe(2);
  });
});

describe("NoopRoutingClient", () => {
  it("never answers", async () => {
    const client = new NoopRoutingClient();
    expect(await client.route()).toBeNull();
    expect(await client.distances([from, to], [to])).toEqual([[null], [null]]);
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
