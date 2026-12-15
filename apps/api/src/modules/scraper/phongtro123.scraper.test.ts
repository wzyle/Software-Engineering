import { describe, expect, it } from "vitest";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import { MemoryRoomRepository } from "../../infrastructure/repositories/memory/memory-room.repository.js";
import {
  ingestScrapedListings,
  normalizeDistrict,
  parseAreaSqm,
  parsePhongtro123ListHtml,
  parsePriceVnd,
} from "./phongtro123.scraper.js";

describe("Phongtro123 scraper (HM-45)", () => {
  it("normalizes prices, areas, and HCMC districts accurately", () => {
    expect(parsePriceVnd("3,8 triệu/tháng")).toBe(3_800_000);
    expect(parsePriceVnd("4.200.000 đ/tháng")).toBe(4_200_000);
    expect(parseAreaSqm("25 m²")).toBe(25);
    expect(normalizeDistrict("Phường Linh Trung, TP. Thủ Đức")).toBe("Thủ Đức");
    expect(normalizeDistrict("Đường 3/2, Q.10, Hồ Chí Minh")).toBe("Quận 10");
  });

  it("parses listing cards from HTML and upserts without duplicates while preserving seed rooms", async () => {
    const sampleHtml = `
      <ul>
        <li class="post-item">
          <a href="/phong-tro-binh-thanh-123.html" title="Phòng trọ mới xây Bình Thạnh có máy lạnh">Phòng trọ mới xây Bình Thạnh</a>
          <span class="price">3.5 triệu/tháng</span>
          <span class="acreage">24 m²</span>
          <span class="address">120 Xô Viết Nghệ Tĩnh, Quận Bình Thạnh, Hồ Chí Minh</span>
          <p class="summary">WC riêng, giờ giấc tự do, gần đại học Hutech.</p>
          <img src="https://cdn.phongtro123.com/img1.jpg" />
        </li>
      </ul>
    `;

    const parsed = parsePhongtro123ListHtml(sampleHtml);
    expect(parsed).toHaveLength(1);

    const seedRooms = createSeedRooms();
    const initialCount = seedRooms.length;
    const repo = new MemoryRoomRepository(seedRooms);

    // First run inserts scraped room alongside the 114 seed rooms
    const firstRun = await ingestScrapedListings(parsed, repo);
    expect(firstRun).toEqual({ fetched: 1, valid: 1, inserted: 1, updated: 0, skipped: 0 });
    expect(await repo.findAll()).toHaveLength(initialCount + 1);

    // Second run updates the same source.url instead of creating a duplicate
    const secondRun = await ingestScrapedListings(parsed, repo);
    expect(secondRun).toEqual({ fetched: 1, valid: 1, inserted: 0, updated: 1, skipped: 0 });
    expect(await repo.findAll()).toHaveLength(initialCount + 1);
  });
});
