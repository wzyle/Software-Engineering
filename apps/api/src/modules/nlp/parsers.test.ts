import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../../common/logger.js";
import { ExternalServiceError } from "../../common/http.js";
import type { GeminiClient } from "../../infrastructure/clients/gemini.client.js";
import { buildQueryPrompt, GeminiQueryParser } from "./gemini-parser.js";
import {
  extractAmenities,
  extractBudget,
  extractDistricts,
  extractRoomType,
  parseQueryByRules,
  RuleBasedQueryParser,
} from "./rule-based-parser.js";

describe("extractBudget", () => {
  it.each([
    ["phòng 3tr5", 3_500_000],
    ["phòng 3tr25", 3_250_000],
    ["giá 3.5 triệu", 3_500_000],
    ["giá 3,5tr", 3_500_000],
    ["dưới 4 triệu", 4_000_000],
    ["tầm 3 triệu rưỡi", 4_000_000], // "tầm" means 500,000 either side
    ["khoảng 4 củ", 4_500_000],
    ["3500000", 3_500_000],
    ["3.500.000đ", 3_500_000],
    ["3,500,000", 3_500_000],
    ["3500k", 3_500_000],
    ["từ 2 đến 3 triệu", 3_000_000],
  ])("reads %j as %i", (query, expected) => {
    expect(extractBudget(query)).toBe(expected);
  });

  it("returns null when no budget is mentioned", () => {
    expect(extractBudget("phòng 20m2 gần ĐH Bách Khoa")).toBeNull();
    expect(extractBudget("")).toBeNull();
  });

  it("ignores implausible amounts", () => {
    expect(extractBudget("phòng số 12345")).toBeNull();
  });
});

describe("extractDistricts", () => {
  it("reads numbered districts in several spellings", () => {
    expect(extractDistricts("quận 10")).toEqual(["Quận 10"]);
    expect(extractDistricts("Quận 1 hoặc q.3 hoặc Q10")).toEqual(["Quận 1", "Quận 3", "Quận 10"]);
    expect(extractDistricts("quận10")).toEqual(["Quận 10"]);
  });

  it("reads named districts with or without diacritics", () => {
    expect(extractDistricts("Bình Thạnh hoặc thu duc")).toEqual(["Bình Thạnh", "Thủ Đức"]);
    expect(extractDistricts("gò vấp")).toEqual(["Gò Vấp"]);
  });

  it("does not invent districts", () => {
    expect(extractDistricts("phòng gần chợ")).toEqual([]);
  });
});

describe("extractAmenities and room type", () => {
  it("maps keywords to the amenity names used by the data", () => {
    expect(extractAmenities("có máy lạnh, gác lửng, wc riêng, bếp, máy giặt, chỗ để xe")).toEqual([
      "Máy lạnh",
      "Gác lửng",
      "WC riêng",
      "Bếp riêng",
      "Máy giặt",
      "Chỗ để xe",
    ]);
    expect(extractAmenities("điều hòa, giờ giấc tự do")).toEqual(["Máy lạnh", "Giờ giấc tự do"]);
    expect(extractAmenities("phòng đẹp")).toEqual([]);
  });

  it("detects the room type", () => {
    expect(extractRoomType("tìm phòng trọ")).toBe("PHONG_TRO");
    expect(extractRoomType("chung cư mini")).toBe("CAN_HO");
    expect(extractRoomType("nhà nguyên căn")).toBe("NHA_NGUYEN_CAN");
    expect(extractRoomType("ký túc xá")).toBe("KY_TUC_XA");
    expect(extractRoomType("gần trường")).toBeNull();
  });
});

describe("parseQueryByRules", () => {
  it("parses the prototype's default query", async () => {
    const expected = {
      budget: 4_000_000,
      priceRange: { min: null, max: 4_000_000, minInclusive: true, maxInclusive: true },
      district: [],
      amenities: ["Máy lạnh"],
      roomType: null,
      minArea: null,
      destinations: [{ name: "ĐH Bách Khoa", lat: 10.7721, lng: 106.6604 }],
    };
    expect(parseQueryByRules("Phòng dưới 4 triệu gần ĐH Bách Khoa, có máy lạnh")).toEqual(expected);
    expect(
      await new RuleBasedQueryParser().parse("Phòng dưới 4 triệu gần ĐH Bách Khoa, có máy lạnh"),
    ).toEqual(expected);
  });
});

describe("Gemini roomType guard (HM-43)", () => {
  const answerWith = (roomType: string) =>
    JSON.stringify({
      minPrice: 3_000_000,
      maxPrice: null,
      districts: [],
      amenities: [],
      roomType,
      minArea: null,
      places: [],
    });
  const parse = (query: string, roomType: string) =>
    new GeminiQueryParser(
      { generateText: vi.fn().mockResolvedValue(answerWith(roomType)) },
      new RuleBasedQueryParser(),
      createLogger("silent"),
    ).parse(query);

  it("drops a room type Gemini added to the plain word phòng", async () => {
    expect((await parse("phòng trên 3 triệu", "PHONG_TRO")).roomType).toBeNull();
  });

  it("uses the rules' room type when Gemini leaves it out", async () => {
    expect((await parse("phòng trọ có máy lạnh", "")).roomType).toBe("PHONG_TRO");
  });

  it("keeps the room type when the sentence names it", async () => {
    expect((await parse("ký túc xá trên 3 triệu", "KY_TUC_XA")).roomType).toBe("KY_TUC_XA");
  });
});

describe("Gemini prompt", () => {
  it("tells Gemini to leave roomType null for the plain word phòng (HM-43)", () => {
    expect(buildQueryPrompt("phòng trên 3 triệu")).toContain('The plain word "phòng" is null');
  });
});

describe("GeminiQueryParser", () => {
  const logger = createLogger("silent");
  const fallback = new RuleBasedQueryParser();
  const answering = (text: string): GeminiClient => ({
    generateText: vi.fn().mockResolvedValue(text),
  });

  it("uses a valid Gemini answer, even inside a markdown fence", async () => {
    const text =
      '```json\n{"minPrice": 5000000, "maxPrice": 3500000, "districts": ["q3", "Sao Hỏa"], "amenities": ["Máy lạnh", "Hồ bơi"], "roomType": "PHONG_TRO", "minArea": 20, "places": ["trường Đại học Bách Khoa", "Công ty không có thật"]}\n```';
    const parsed = await new GeminiQueryParser(answering(text), fallback, logger).parse(
      "phòng trọ",
    );
    expect(parsed).toEqual({
      budget: 5_000_000, // the two bounds came back swapped
      priceRange: { min: 3_500_000, max: 5_000_000, minInclusive: true, maxInclusive: true },
      district: ["Quận 3"],
      amenities: ["Máy lạnh"],
      roomType: "PHONG_TRO",
      minArea: 20,
      destinations: [{ name: "ĐH Bách Khoa", lat: 10.7721, lng: 106.6604 }],
    });
  });

  it("falls back to the rules when the answer is not valid JSON", async () => {
    const parser = new GeminiQueryParser(answering("xin lỗi, tôi không hiểu"), fallback, logger);
    expect((await parser.parse("phòng 3tr5 quận 10")).budget).toBe(3_500_000);
  });

  it("falls back to the rules when the answer has the wrong shape", async () => {
    const parser = new GeminiQueryParser(answering('{"budget": "rẻ"}'), fallback, logger);
    expect((await parser.parse("quận 5")).district).toEqual(["Quận 5"]);
  });

  it("falls back to the rules when Gemini fails or times out", async () => {
    const failing: GeminiClient = {
      generateText: vi.fn().mockRejectedValue(new ExternalServiceError("gemini", "timed out")),
    };
    const parsed = await new GeminiQueryParser(failing, fallback, logger).parse("q.3 có gác");
    expect(parsed).toMatchObject({ district: ["Quận 3"], amenities: ["Gác lửng"] });
  });
});
