import type { Commute } from "../../domain/commute.js";
import type { Evaluation } from "../../domain/evaluation.js";
import type { Room } from "../../domain/room.js";
import type { Destination, Importance } from "../../domain/search.js";
import type { CommuteService } from "../commute/commute.service.js";
import { weightedMotorbikeMinutes } from "../commute/weighted-minutes.js";
import { evaluateRoom } from "./evaluate.js";

export interface ScoringContext {
  /** null means no price limit */
  budget: number | null;
  importance: Importance;
  destinations: readonly Destination[];
  /** Whether the user asked for the analysis (Phân tích). */
  analyze: boolean;
}

export interface ScoredRoom {
  room: Room;
  commutes: Commute[];
  /** Priority-weighted motorbike minutes, null without destinations */
  minutes: number | null;
  /** null unless the search is analyzed and has both a budget and a destination */
  evaluation: Evaluation | null;
}

/** True when scoring is possible: the user asked for it and a budget and a destination are known. */
export function canAnalyze(context: ScoringContext): boolean {
  return context.analyze && context.budget !== null && context.destinations.length > 0;
}

/** Computes commutes for rooms and, when the search can be analyzed, an evaluation for each. */
export class RoomScorer {
  constructor(private readonly commute: CommuteService) {}

  async scoreRooms(rooms: readonly Room[], context: ScoringContext): Promise<ScoredRoom[]> {
    const commutesByRoom = await this.commute.commutesForRooms(rooms, context.destinations);
    const budget = context.budget;
    const analyzable = canAnalyze(context);

    return rooms.map((room) => {
      const commutes = commutesByRoom.get(room.id) ?? [];
      const minutes = weightedMotorbikeMinutes(commutes, context.destinations);
      const evaluation =
        analyzable && budget !== null && minutes !== null
          ? evaluateRoom(room, {
              budget,
              importance: context.importance,
              commute: { minutes, destinationNames: context.destinations.map((d) => d.name) },
            })
          : null;
      return { room, commutes, minutes, evaluation };
    });
  }
}
