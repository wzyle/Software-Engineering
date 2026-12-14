import type { Room, RoomType } from "../../domain/room.js";
import type { GeocodingClient } from "../../infrastructure/clients/geocoding.client.js";
import type { RoomRepository } from "../../infrastructure/repositories/room.repository.js";

export interface RawScrapedListing {
  sourceUrl: string;
  title: string;
  address: string;
  districtText: string;
  priceText: string;
  areaText: string;
  roomTypeText?: string;
  description?: string;
  amenities?: string[];
  images?: string[];
  hostName?: string;
  hostPhone?: string;
  hostZalo?: string;
}

const DISTRICT_CENTERS: Record<string, { lat: number; lng: number }> = {
  "Quận 1": { lat: 10.7756, lng: 106.7004 },
  "Quận 3": { lat: 10.7843, lng: 106.6844 },
  "Quận 4": { lat: 10.7578, lng: 106.7013 },
  "Quận 5": { lat: 10.754, lng: 106.6634 },
  "Quận 6": { lat: 10.748, lng: 106.6352 },
  "Quận 7": { lat: 10.734, lng: 106.7218 },
  "Quận 8": { lat: 10.724, lng: 106.6286 },
  "Quận 10": { lat: 10.7746, lng: 106.6679 },
  "Quận 11": { lat: 10.7626, lng: 106.6501 },
  "Quận 12": { lat: 10.8671, lng: 106.6413 },
  "Bình Thạnh": { lat: 10.8106, lng: 106.7091 },
  "Gò Vấp": { lat: 10.8387, lng: 106.6653 },
  "Phú Nhuận": { lat: 10.7992, lng: 106.6803 },
  "Tân Bình": { lat: 10.8015, lng: 106.6526 },
  "Tân Phú": { lat: 10.7901, lng: 106.6281 },
  "Bình Tân": { lat: 10.7652, lng: 106.6038 },
  "Thủ Đức": { lat: 10.8494, lng: 106.7537 },
  "Bình Chánh": { lat: 10.6874, lng: 106.5939 },
  "Hóc Môn": { lat: 10.8863, lng: 106.5923 },
  "Nhà Bè": { lat: 10.6953, lng: 106.7049 },
};

const DISTRICT_ALIASES: Array<[RegExp, string]> = [
  [/quận\s*1\b|q\.?\s*1\b/i, "Quận 1"],
  [/quận\s*3\b|q\.?\s*3\b/i, "Quận 3"],
  [/quận\s*4\b|q\.?\s*4\b/i, "Quận 4"],
  [/quận\s*5\b|q\.?\s*5\b/i, "Quận 5"],
  [/quận\s*6\b|q\.?\s*6\b/i, "Quận 6"],
  [/quận\s*7\b|q\.?\s*7\b/i, "Quận 7"],
  [/quận\s*8\b|q\.?\s*8\b/i, "Quận 8"],
  [/quận\s*10\b|q\.?\s*10\b/i, "Quận 10"],
  [/quận\s*11\b|q\.?\s*11\b/i, "Quận 11"],
  [/quận\s*12\b|q\.?\s*12\b/i, "Quận 12"],
  [/bình\s*thạnh/i, "Bình Thạnh"],
  [/gò\s*vấp/i, "Gò Vấp"],
  [/phú\s*nhuận/i, "Phú Nhuận"],
  [/tân\s*bình/i, "Tân Bình"],
  [/tân\s*phú/i, "Tân Phú"],
  [/bình\s*tân/i, "Bình Tân"],
  [/thủ\s*đức|quận\s*2\b|quận\s*9\b/i, "Thủ Đức"],
  [/bình\s*chánh/i, "Bình Chánh"],
  [/hóc\s*môn/i, "Hóc Môn"],
  [/nhà\s*bè/i, "Nhà Bè"],
];

export function cleanText(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeDistrict(raw: string): string | null {
  const cleaned = cleanText(raw);
  for (const [pattern, canonical] of DISTRICT_ALIASES) {
    if (pattern.test(cleaned)) return canonical;
  }
  return null;
}

export function parsePriceVnd(raw: string): number | null {
  const text = cleanText(raw).toLowerCase().replace(/,/g, ".");
  const millionMatch = /(\d+(?:\.\d+)?)\s*triệu/.exec(text);
  if (millionMatch?.[1]) {
    const vnd = Math.round(Number(millionMatch[1]) * 1_000_000);
    return Number.isFinite(vnd) && vnd > 0 ? vnd : null;
  }
  const digits = text.replace(/\./g, "").replace(/\D/g, "");
  if (!digits) return null;
  const vnd = Number(digits);
  return Number.isFinite(vnd) && vnd >= 500_000 ? vnd : null;
}

export function parseAreaSqm(raw: string): number | null {
  const text = cleanText(raw).replace(/,/g, ".");
  const match = /(\d+(?:\.\d+)?)\s*m/i.exec(text);
  if (!match?.[1]) return null;
  const area = Number(match[1]);
  return Number.isFinite(area) && area > 0 ? area : null;
}

export function normalizeRoomType(raw: string): RoomType {
  const text = cleanText(raw).toLowerCase();
  if (text.includes("ký túc xá") || text.includes("ktx") || text.includes("ở ghép")) {
    return "KY_TUC_XA";
  }
  if (
    text.includes("căn hộ") ||
    text.includes("chung cư") ||
    text.includes("duplex") ||
    text.includes("studio")
  ) {
    return "CAN_HO";
  }
  if (text.includes("nhà nguyên căn") || text.includes("nhà mặt phố")) {
    return "NHA_NGUYEN_CAN";
  }
  return "PHONG_TRO";
}

function inferAmenities(text: string): string[] {
  const lower = text.toLowerCase();
  const rules: Array<[RegExp, string]> = [
    [/máy lạnh|điều hòa/, "Máy lạnh"],
    [/wc riêng|toilet riêng|nhà vệ sinh riêng/, "WC riêng"],
    [/gác lửng|có gác/, "Gác lửng"],
    [/máy giặt/, "Máy giặt"],
    [/tủ lạnh/, "Tủ lạnh"],
    [/ban công|cửa sổ/, "Ban công"],
    [/giờ giấc tự do|không chung chủ/, "Giờ giấc tự do"],
    [/thang máy/, "Thang máy"],
    [/wifi|internet/, "Wifi"],
    [/giữ xe|bãi xe|chỗ để xe/, "Chỗ để xe"],
  ];
  return rules.filter(([re]) => re.test(lower)).map(([, label]) => label);
}

/** Parses listing cards from a Phongtro123 HCMC listing page HTML. */
export function parsePhongtro123ListHtml(
  html: string,
  baseUrl = "https://phongtro123.com",
): RawScrapedListing[] {
  const results: RawScrapedListing[] = [];
  const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
  let match: RegExpExecArray | null;

  while ((match = liRegex.exec(html)) !== null) {
    const block = match[1] ?? "";
    if (
      !block.includes("triệu/tháng") &&
      !block.includes("đ/tháng") &&
      !block.includes("post-item")
    ) {
      continue;
    }

    const headingBlock = /<h3\b[^>]*>([\s\S]*?)<\/h3>/i.exec(block)?.[1] ?? block;
    const linkMatch =
      /<a[^>]*href="([^"]+)"[^>]*title="([^"]*)"/i.exec(headingBlock) ??
      /<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(headingBlock);
    if (!linkMatch?.[1]) continue;

    const rawHref = linkMatch[1].trim();
    if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("javascript:")) continue;

    const href = rawHref.startsWith("http")
      ? rawHref
      : `${baseUrl.replace(/\/$/, "")}/${rawHref.replace(/^\//, "")}`;
    const title = cleanText(linkMatch[2] ?? "");

    const priceMatch =
      /class="[^"]*(?:price|text-green)[^"]*"[^>]*>([\s\S]*?)<\//i.exec(block) ??
      />(\d+(?:[.,]\d+)?\s*(?:triệu|đ)\/tháng)</i.exec(block);
    const areaMatch =
      /class="[^"]*acreage[^"]*"[^>]*>([\s\S]*?)<\//i.exec(block) ??
      /<span[^>]*>(\d+(?:[.,]\d+)?\s*m(?:<sup>2<\/sup>|²|2))<\/span>/i.exec(block);
    const addrMatch = /class="[^"]*(?:address|text-body)[^"]*"[^>]*>([\s\S]*?)<\//i.exec(block);
    const descMatch =
      /<p[^>]*class="[^"]*(?:summary|text-secondary|line-clamp)[^"]*"[^>]*>([\s\S]*?)<\/p>/i.exec(
        block,
      );
    const hostMatch = /<img[^>]*class="[^"]*avatar[^"]*"[^>]*alt="([^"]+)"/i.exec(block);

    const images: string[] = [];
    const imgRegex = /<img[^>]+(?:data-src|src)="(https?:\/\/[^"]+)"/gi;
    let imgMatch: RegExpExecArray | null;
    while ((imgMatch = imgRegex.exec(block)) !== null) {
      const src = imgMatch[1];
      if (src && !src.includes("thumb_preload") && !src.includes("avatar")) {
        images.push(src);
      }
    }

    const address = cleanText(addrMatch?.[1] ?? "");
    const priceText = cleanText(priceMatch?.[1] ?? "");
    const areaText = cleanText(areaMatch?.[1] ?? "");
    if (!title || !priceText || !areaText) continue;

    results.push({
      sourceUrl: href,
      title,
      address: address || "TP. Hồ Chí Minh",
      districtText: address || title,
      priceText,
      areaText,
      roomTypeText: title,
      description: cleanText(descMatch?.[1] ?? ""),
      images,
      hostName: cleanText(hostMatch?.[1] ?? ""),
    });
  }

  return results;
}

export async function normalizeAndGeocodeListing(
  raw: RawScrapedListing,
  geocoder: GeocodingClient | undefined,
  now: Date,
): Promise<Omit<Room, "id"> | null> {
  const title = cleanText(raw.title);
  const price = parsePriceVnd(raw.priceText);
  const area = parseAreaSqm(raw.areaText);
  if (!title || !raw.sourceUrl || price === null || area === null) return null;

  const district = normalizeDistrict(`${raw.districtText} ${raw.address}`);
  if (!district) return null;

  const address = cleanText(raw.address) || `${district}, TP. Hồ Chí Minh`;

  let location = DISTRICT_CENTERS[district] ?? { lat: 10.7769, lng: 106.7009 };
  if (geocoder) {
    try {
      const suggestions = await geocoder.search(`${address}, ${district}, TP. Hồ Chí Minh`, 1);
      if (suggestions[0]) {
        location = { lat: suggestions[0].lat, lng: suggestions[0].lng };
      }
    } catch {
      // Fall back to district center if geocoder is rate-limited or unavailable
    }
  }

  const combinedText = `${title} ${raw.description ?? ""}`;
  const amenities =
    raw.amenities && raw.amenities.length > 0
      ? [...new Set(raw.amenities.map(cleanText).filter(Boolean))]
      : inferAmenities(combinedText);

  const images = (raw.images ?? [])
    .filter((url) => /^https?:\/\//i.test(url))
    .map((url, order) => ({ url, order }));

  return {
    title,
    address,
    district,
    location,
    price,
    area,
    dimensions: "",
    roomType: normalizeRoomType(`${raw.roomTypeText ?? ""} ${title}`),
    amenities,
    fees: { electricity: null, water: null, internet: null, parking: null },
    depositMonths: null,
    pros: cleanText(raw.description ?? "").slice(0, 240),
    cons: "",
    noiseScore: null,
    trafficScore: null,
    host: {
      name: cleanText(raw.hostName ?? "") || "Chủ trọ Phongtro123",
      phone: cleanText(raw.hostPhone ?? "") || null,
      zalo: cleanText(raw.hostZalo ?? raw.hostPhone ?? "") || null,
    },
    source: {
      name: "Phongtro123",
      url: raw.sourceUrl.trim(),
    },
    images,
    status: "AVAILABLE",
    trustScore: 70,
    createdAt: now,
    updatedAt: now,
  };
}

export interface ScrapeSummary {
  fetched: number;
  valid: number;
  inserted: number;
  updated: number;
  skipped: number;
}

export async function ingestScrapedListings(
  rawListings: readonly RawScrapedListing[],
  roomsRepo: RoomRepository,
  geocoder?: GeocodingClient,
  now = new Date(),
): Promise<ScrapeSummary> {
  if (!roomsRepo.upsertBySourceUrl) {
    throw new Error("RoomRepository does not implement upsertBySourceUrl");
  }

  let valid = 0;
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const raw of rawListings) {
    const normalized = await normalizeAndGeocodeListing(raw, geocoder, now);
    if (!normalized) {
      skipped++;
      continue;
    }
    valid++;
    const outcome = await roomsRepo.upsertBySourceUrl(normalized);
    if (outcome === "inserted") inserted++;
    else updated++;
  }

  return { fetched: rawListings.length, valid, inserted, updated, skipped };
}
