import { loadConfig } from "../config/env.js";
import { createClients } from "../infrastructure/clients/index.js";
import { connectMongo } from "../infrastructure/db/connection.js";
import { createMongoRepositories } from "../infrastructure/repositories/mongo/index.js";
import {
  ingestScrapedListings,
  parsePhongtro123ListHtml,
  type RawScrapedListing,
} from "../modules/scraper/phongtro123.scraper.js";

const TARGET_BASE_URL = "https://phongtro123.com/tinh-thanh/ho-chi-minh";
const REQUEST_DELAY_MS = 1_500;
const USER_AGENT = "HomieStudentProjectBot/0.5 (+https://github.com/wzyle/Software-Engineering)";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchListingPages(maxPages: number): Promise<RawScrapedListing[]> {
  const collected: RawScrapedListing[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const url = page === 1 ? TARGET_BASE_URL : `${TARGET_BASE_URL}?page=${page}`;
    console.log(`[scrape] Fetching page ${page}/${maxPages}: ${url}`);
    const response = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "vi-VN,vi;q=0.9",
      },
    });
    if (!response.ok) {
      console.warn(`[scrape] HTTP ${response.status} on page ${page}, stopping pagination`);
      break;
    }
    const html = await response.text();
    const items = parsePhongtro123ListHtml(html);
    console.log(`[scrape] Parsed ${items.length} listing cards from page ${page}`);
    collected.push(...items);
    if (page < maxPages) await sleep(REQUEST_DELAY_MS);
  }
  return collected;
}

async function main(): Promise<void> {
  const maxPages = Math.max(1, Number(process.env.SCRAPE_PAGES ?? "2") || 2);
  const config = loadConfig();
  const clients = createClients(config);
  const geocoder = clients.remoteGeocoding ?? clients.openGeocoding ?? clients.staticGeocoding;

  if (!config.mongoUri) {
    throw new Error(
      "MONGODB_URI is required to persist scraped rooms without overwriting seed data",
    );
  }

  console.log(`[scrape] Starting Phongtro123 scraper (pages=${maxPages})`);
  const rawListings = await fetchListingPages(maxPages);

  const mongo = await connectMongo(config.mongoUri, config.mongoDbName);
  try {
    const repositories = createMongoRepositories(mongo.models);
    const beforeCount = await mongo.models.rooms.countDocuments().exec();

    const summary = await ingestScrapedListings(rawListings, repositories.rooms, geocoder);
    const afterCount = await mongo.models.rooms.countDocuments().exec();

    console.log("[scrape] Completed:", {
      ...summary,
      roomsBefore: beforeCount,
      roomsAfter: afterCount,
    });
  } finally {
    await mongo.close();
  }
}

main().catch((err) => {
  console.error("[scrape] Failed:", err);
  process.exit(1);
});
