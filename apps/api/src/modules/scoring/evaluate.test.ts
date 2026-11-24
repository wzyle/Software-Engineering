import { describe, expect, it } from "vitest";
import { createSeedRooms } from "../../data/seed/rooms.seed.js";
import type { Importance } from "../../domain/search.js";
import { matchLabel } from "./criteria.js";
import { evaluateRoom } from "./evaluate.js";
import { rid } from "../../test-utils/ids.js";

const medium: Importance = {
  budget: "medium",
  commute: "medium",
  quiet: "medium",
  traffic: "medium",
};
const rooms = Object.fromEntries(createSeedRooms().map((r) => [r.id, r]));

function room(id: string) {
  const found = rooms[id];
  if (!found) throw new Error(`seed room ${id} missing`);
  return found;
}

/**
 * Golden values come from scoring.js of the UI prototype. They were cross-checked against the
 * prototype for 7 destinations x 6 budgets x 27 importance mixes x 12 rooms (totals, labels,
 * criteria scores, reasons, near matches) when this port was written.
 */
describe("evaluateRoom (golden values from scoring.js)", () => {
  const cases = [
    {
      id: rid(1),
      dest: "ĐH Bách Khoa",
      minutes: 3,
      budget: 4000000,
      total: 74,
      label: "Phù hợp",
      met: 2,
      criteria: [
        [9, "Giá 3.800.000đ, thấp hơn ngân sách 200.000đ"],
        [10, "3 phút xe máy đến ĐH Bách Khoa"],
        [6, "Mức ồn trung bình"],
        [5, "Có lúc đông xe giờ cao điểm"],
      ],
    },
    {
      id: rid(4),
      dest: "ĐH Kinh tế TP.HCM",
      minutes: 10,
      budget: 4000000,
      total: 85,
      label: "Rất phù hợp",
      met: 3,
      criteria: [
        [10, "Giá 2.900.000đ, thấp hơn ngân sách 1.100.000đ"],
        [10, "10 phút xe máy đến ĐH Kinh tế TP.HCM"],
        [8, "Khu vực yên tĩnh, ít tiếng ồn"],
        [6, "Có lúc đông xe giờ cao điểm"],
      ],
    },
    {
      id: rid(11),
      dest: "Tòa nhà Bitexco (Q.1)",
      minutes: 4,
      budget: 4000000,
      total: 35,
      label: "Tạm được",
      met: 1,
      criteria: [
        [0, "Giá 5.200.000đ, vượt ngân sách 1.200.000đ"],
        [10, "4 phút xe máy đến Tòa nhà Bitexco (Q.1)"],
        [3, "Khu vực khá ồn"],
        [1, "Thường tắc đường giờ cao điểm"],
      ],
    },
    {
      id: rid(5),
      dest: "Làng Đại học Thủ Đức",
      minutes: 16,
      budget: 3500000,
      total: 76,
      label: "Phù hợp",
      met: 4,
      criteria: [
        [8, "Giá 3.500.000đ, thấp hơn ngân sách 0đ"],
        [8, "16 phút xe máy đến Làng Đại học Thủ Đức"],
        [7, "Khu vực yên tĩnh, ít tiếng ồn"],
        [7, "Ít bị tắc đường giờ cao điểm"],
      ],
    },
  ] as const;

  it.each(cases)("room $id to $dest", (c) => {
    const result = evaluateRoom(room(c.id), {
      budget: c.budget,
      importance: medium,
      commute: { minutes: c.minutes, destinationNames: [c.dest] },
    });
    expect(result.total).toBe(c.total);
    expect(result.label).toBe(c.label);
    expect(result.criteriaMet).toBe(c.met);
    expect(result.criteria.map((x) => [x.score, x.reason])).toEqual(c.criteria);
    expect(result.criteria.map((x) => x.key)).toEqual(["budget", "commute", "quiet", "traffic"]);
    expect(result.criteria.every((x) => x.importance === "medium")).toBe(true);
  });
});

describe("evaluateRoom rules", () => {
  const commute = { minutes: 10, destinationNames: ["ĐH Bách Khoa"] };

  it("weights criteria by importance (low 1, medium 2, high 3)", () => {
    const base = { budget: 4000000, commute };
    const budgetHigh = evaluateRoom(room(rid(11)), {
      ...base,
      importance: { ...medium, budget: "high" },
    });
    const budgetLow = evaluateRoom(room(rid(11)), {
      ...base,
      importance: { ...medium, budget: "low" },
    });
    // room 11 is far over budget, so caring more about budget lowers the total
    expect(budgetHigh.total).toBeLessThan(budgetLow.total);
    expect(budgetHigh.criteria[0]?.importance).toBe("high");
  });

  it("skips the commute criterion when there is no destination", () => {
    const result = evaluateRoom(room(rid(1)), {
      budget: 4000000,
      importance: medium,
      commute: null,
    });
    expect(result.criteria.map((c) => c.key)).toEqual(["budget", "quiet", "traffic"]);
    // weights are taken over the three remaining criteria only
    const budgetRaw = 10 - ((3800000 / 4000000 - 0.8) / 0.2) * 2;
    expect(result.total).toBe(Math.round((100 * (2 * budgetRaw + 2 * 6 + 2 * 5)) / 60));
  });

  it("describes several destinations with the averaged minutes", () => {
    const result = evaluateRoom(room(rid(1)), {
      budget: 4000000,
      importance: medium,
      commute: { minutes: 14.4, destinationNames: ["A", "B"] },
    });
    expect(result.criteria[1]?.reason).toBe("14 phút xe máy trung bình đến 2 điểm đến");
  });

  it("clamps scores to 0..10", () => {
    const cheap = evaluateRoom(room(rid(1)), { budget: 40000000, importance: medium, commute });
    expect(cheap.criteria[0]?.score).toBe(10);
    const far = evaluateRoom(room(rid(1)), {
      budget: 4000000,
      importance: medium,
      commute: { minutes: 90, destinationNames: ["Xa"] },
    });
    expect(far.criteria[1]?.score).toBe(0);
  });
});

describe("matchLabel", () => {
  it("uses the contract thresholds", () => {
    expect(matchLabel(100)).toBe("Rất phù hợp");
    expect(matchLabel(85)).toBe("Rất phù hợp");
    expect(matchLabel(84)).toBe("Phù hợp");
    expect(matchLabel(70)).toBe("Phù hợp");
    expect(matchLabel(69)).toBe("Tạm được");
    expect(matchLabel(0)).toBe("Tạm được");
  });
});
