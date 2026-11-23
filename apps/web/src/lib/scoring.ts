import { ROOM_ENVIRONMENT } from "@/data/rooms";
import type {
  AppliedPreferences,
  Criterion,
  CriterionKey,
  CriterionScore,
  Evaluation,
  ImportanceLevel,
  MatchLabel,
  NearMatch,
  Preferences,
  Tradeoff,
} from "@/types/preferences";
import type { Place, Room } from "@/types/room";
import { estimateCommute } from "./commute";
import { formatNumber, formatVnd } from "./formatters";

export const CRITERIA: readonly Criterion[] = [
  { key: "budget", label: "Ngân sách", icon: "payments" },
  { key: "commute", label: "Di chuyển", icon: "two_wheeler" },
  { key: "quiet", label: "Yên tĩnh", icon: "volume_off" },
  { key: "traffic", label: "Tránh tắc đường cao điểm", icon: "traffic" },
];

export const IMPORTANCE_LEVELS: readonly ImportanceLevel[] = ["Thấp", "Vừa", "Cao"];

const WEIGHT: Record<ImportanceLevel, number> = { Thấp: 1, Vừa: 2, Cao: 3 };

/** Rooms may exceed the budget by at most this ratio to count as a near match. */
const NEAR_MATCH_MAX_OVER = 1.15;

export const DEFAULT_PREFERENCES: Preferences = {
  budget: null,
  importance: { budget: "Vừa", commute: "Vừa", quiet: "Vừa", traffic: "Vừa" },
};

export const SAMPLE_PREFERENCES: Preferences = { ...DEFAULT_PREFERENCES, budget: 4000000 };

/** True when the last analysis ran with exactly the current budget, importance and destination. */
export function isAnalysisFresh(
  destination: string | null,
  prefs: Preferences,
  applied: AppliedPreferences | null,
): boolean {
  return Boolean(
    applied &&
    prefs.budget &&
    destination &&
    applied.destination === destination &&
    applied.budget === prefs.budget &&
    CRITERIA.every((c) => applied.importance[c.key] === prefs.importance[c.key]),
  );
}

const clamp = (x: number) => Math.max(0, Math.min(10, x));

export function matchLabel(total: number): MatchLabel {
  if (total >= 85) return "Rất phù hợp";
  if (total >= 70) return "Phù hợp";
  return "Tạm được";
}

function environmentOf(room: Room): readonly [number, number] {
  return ROOM_ENVIRONMENT[room.id] ?? [5, 5];
}

function rawScore(room: Room, key: CriterionKey, dest: Place, budget: number): number {
  switch (key) {
    case "budget": {
      const ratio = room.price / budget;
      return clamp(
        ratio <= 0.8 ? 10 : ratio <= 1 ? 10 - ((ratio - 0.8) / 0.2) * 2 : 8 - (ratio - 1) * 33.3,
      );
    }
    case "commute": {
      const minutes = estimateCommute(room, dest).moto.min;
      return clamp(10 - ((minutes - 10) / 35) * 10);
    }
    case "quiet":
      return environmentOf(room)[0];
    case "traffic":
      return 10 - environmentOf(room)[1];
  }
}

function reasonFor(
  room: Room,
  key: CriterionKey,
  dest: Place,
  budget: number,
  raw: number,
): string {
  switch (key) {
    case "budget": {
      const diff = budget - room.price;
      return diff >= 0
        ? `Giá ${formatVnd(room.price)}, thấp hơn ngân sách ${formatVnd(diff)}`
        : `Giá ${formatVnd(room.price)}, vượt ngân sách ${formatVnd(-diff)}`;
    }
    case "commute":
      return `${estimateCommute(room, dest).moto.min} phút xe máy đến ${dest.n}`;
    case "quiet":
      return raw >= 7
        ? "Khu vực yên tĩnh, ít tiếng ồn"
        : raw >= 5
          ? "Mức ồn trung bình"
          : "Khu vực khá ồn";
    case "traffic":
      return raw >= 7
        ? "Ít bị tắc đường giờ cao điểm"
        : raw >= 5
          ? "Có lúc đông xe giờ cao điểm"
          : "Thường tắc đường giờ cao điểm";
  }
}

/** Scores a room against the user's preferences. Needs a budget and a destination. */
export function evaluateRoom(room: Room, dest: Place, prefs: Preferences): Evaluation | null {
  const { budget } = prefs;
  if (!budget) return null;

  const criteria: CriterionScore[] = CRITERIA.map((criterion) => {
    const raw = rawScore(room, criterion.key, dest, budget);
    return {
      ...criterion,
      raw,
      score: Math.round(raw),
      importance: prefs.importance[criterion.key],
      reason: reasonFor(room, criterion.key, dest, budget, raw),
    };
  });

  const weightSum = criteria.reduce((sum, c) => sum + WEIGHT[c.importance], 0);
  const weighted = criteria.reduce((sum, c) => sum + WEIGHT[c.importance] * c.raw, 0);
  const total = Math.round((100 * weighted) / (10 * weightSum));

  return {
    total,
    label: matchLabel(total),
    met: criteria.filter((c) => c.score >= 7).length,
    criteria,
  };
}

/**
 * A room is a "near match" when it is up to 15% over budget but much closer to
 * the destination than the average in-budget room.
 */
export function findNearMatch(
  room: Room,
  dest: Place,
  prefs: Preferences,
  allRooms: readonly Room[],
): NearMatch | null {
  const { budget } = prefs;
  if (!budget || room.price <= budget || room.price > budget * NEAR_MATCH_MAX_OVER) return null;

  const inBudget = allRooms.filter((r) => r.price <= budget);
  if (inBudget.length === 0) return null;

  const average =
    inBudget.reduce((sum, r) => sum + estimateCommute(r, dest).moto.min, 0) / inBudget.length;
  const minutes = estimateCommute(room, dest).moto.min;
  if (minutes > average * 0.7) return null;

  return { over: room.price - budget, closer: Math.round(average - minutes) };
}

export interface NearGroupItem {
  room: Room;
  near: NearMatch;
}

/** Up to three near-match rooms from the candidates, closest-first. */
export function buildNearGroup(
  candidates: readonly Room[],
  dest: Place,
  prefs: Preferences,
  allRooms: readonly Room[],
): NearGroupItem[] {
  return candidates
    .map((room) => ({ room, near: findNearMatch(room, dest, prefs, allRooms) }))
    .filter((item): item is NearGroupItem => item.near !== null)
    .sort((a, b) => b.near.closer - a.near.closer)
    .slice(0, 3);
}

const BENEFIT: Record<CriterionKey, (room: Room, dest: Place) => string> = {
  budget: () => "giá thuê nằm trong ngân sách",
  commute: (room, dest) =>
    `quãng đường đến ${dest.n} chỉ khoảng ${estimateCommute(room, dest).moto.min} phút`,
  quiet: () => "khu vực yên tĩnh",
  traffic: () => "ít bị tắc đường giờ cao điểm",
};

const COST: Record<CriterionKey, string> = {
  budget: "giá thuê sát hoặc vượt ngân sách",
  commute: "thời gian di chuyển dài hơn",
  quiet: "khu vực ồn hơn",
  traffic: "dễ gặp tắc đường giờ cao điểm",
};

/** One or two plain-language sentences describing what the user gains and gives up. */
export function describeTradeoff(
  room: Room,
  evaluation: Evaluation,
  dest: Place,
  prefs: Preferences,
  allRooms: readonly Room[],
): Tradeoff {
  const near = findNearMatch(room, dest, prefs, allRooms);
  const sorted = [...evaluation.criteria].sort((a, b) => b.score - a.score);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const sentences: string[] = [];

  if (near) {
    sentences.push(
      `Phòng vượt ngân sách ${formatNumber(near.over)} đ/tháng nhưng gần điểm đến hơn ${near.closer} phút so với trung bình.`,
    );
  } else if (best) {
    sentences.push(`Bạn được lợi: ${BENEFIT[best.key](room, dest)}.`);
  }

  if (worst) {
    sentences.push(
      worst.score >= 8
        ? "Không có điểm yếu rõ rệt theo tiêu chí của bạn."
        : `Bạn đánh đổi: ${COST[worst.key]}.`,
    );
  }
  return { sentences, near };
}
