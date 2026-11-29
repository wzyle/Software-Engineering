import { describe, expect, it, vi } from "vitest";
import { ExternalServiceError, type FetchFn } from "../../common/http.js";
import {
  NOMINATIM_TIMEOUT_MS,
  NOMINATIM_USER_AGENT,
  NominatimGeocodingClient,
} from "./nominatim.client.js";
import { RequestSpacer } from "./request-spacer.js";

const answer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const DAM_SEN = {
  name: "Công viên Văn hóa Đầm Sen",
  display_name: "Công viên Văn hóa Đầm Sen, Hòa Bình, Quận 11, Thành phố Hồ Chí Minh",
  lat: "10.7680",
  lon: "106.6390",
};

const fake = (...responses: Array<() => Response>) => {
  let call = 0;
  return vi.fn<FetchFn>(async () => {
    const next = responses[Math.min(call++, responses.length - 1)];
    if (!next) throw new Error("no response prepared");
    return next();
  });
};

const client = (fetchFn: FetchFn, extra = {}) =>
  new NominatimGeocodingClient({ baseUrl: "https://nominatim.test/", fetchFn, ...extra });

describe("NominatimGeocodingClient", () => {
  it("searches inside the city box with its own User-Agent and maps the results", async () => {
    const fetchFn = fake(() => answer([DAM_SEN]));
    expect(await client(fetchFn).search("  Đầm Sen ", 8)).toEqual([
      {
        name: "Công viên Văn hóa Đầm Sen",
        address: "Hòa Bình, Quận 11, Thành phố Hồ Chí Minh",
        lat: 10.768,
        lng: 106.639,
      },
    ]);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    const parsed = new URL(String(url));
    expect(parsed.origin + parsed.pathname).toBe("https://nominatim.test/search");
    expect(Object.fromEntries(parsed.searchParams)).toEqual({
      q: "Đầm Sen",
      format: "jsonv2",
      countrycodes: "vn",
      viewbox: "106.35,11.2,107.05,10.35",
      bounded: "1",
      limit: "8",
      "accept-language": "vi",
    });
    expect(new Headers(init?.headers).get("user-agent")).toBe(NOMINATIM_USER_AGENT);
    expect(NOMINATIM_USER_AGENT).toContain("Homie-PA4");
    expect(NOMINATIM_TIMEOUT_MS).toBe(3000);
  });

  it("names a result without a name after the start of its address, within the API limits", async () => {
    const fetchFn = fake(() =>
      answer([{ display_name: `12 Hẻm 3, ${"x".repeat(400)}`, lat: "10.77", lon: "106.66" }]),
    );
    const [place] = await client(fetchFn).search("12 hẻm 3", 8);
    expect(place?.name).toBe("12 Hẻm 3");
    expect(place?.address).toHaveLength(300);
  });

  it("asks once per query, whatever the case and spacing, also at the same time", async () => {
    const fetchFn = fake(() => answer([DAM_SEN]));
    const search = client(fetchFn);
    await Promise.all([search.search("Đầm Sen", 8), search.search("đầm  sen", 8)]);
    await search.search(" ĐẦM SEN ", 8);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await search.search("Suối Tiên", 8);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["an HTTP error", () => answer({}, 429), /HTTP 429/],
    ["an unexpected body", () => answer({ error: "x" }), /unexpected response/],
  ])("throws on %s and does not cache it", async (_name, failure, message) => {
    const fetchFn = fake(failure, () => answer([DAM_SEN]));
    const search = client(fetchFn);
    await expect(search.search("dam sen", 8)).rejects.toThrow(message);
    expect(await search.search("dam sen", 8)).toHaveLength(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("gives up after its timeout", async () => {
    const slow = vi.fn<FetchFn>(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );
    await expect(client(slow, { timeoutMs: 100 }).search("x", 8)).rejects.toThrow(
      "timed out after 100 ms",
    );
  });

  it("keeps two different queries a second apart", async () => {
    let time = 0;
    const starts: number[] = [];
    const spacer = new RequestSpacer(
      1000,
      3000,
      () => time,
      async (ms) => {
        time += ms;
      },
    );
    const fetchFn = vi.fn<FetchFn>(async () => {
      starts.push(time);
      return answer([]);
    });
    const search = client(fetchFn, { spacer });
    await Promise.all([search.search("a", 8), search.search("b", 8)]);
    expect(starts).toEqual([0, 1000]);
  });

  it("reports a network failure as an external service error", async () => {
    const broken = vi.fn<FetchFn>().mockRejectedValue(new TypeError("fetch failed"));
    await expect(client(broken).search("x", 8)).rejects.toThrow(ExternalServiceError);
  });
});
