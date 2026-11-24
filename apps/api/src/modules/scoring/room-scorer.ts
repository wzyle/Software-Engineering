import type { Commute } from "../../domain/commute.js";
import type { Evaluation } from "../../domain/evaluation.js";
import type { Room } from "../../domain/room.js";
import type { Destination, Importance } from "../../domain/search.js";
import type { CommuteService } from "../commute/commute.service.js";
import { weightedMotorbikeMinutes } from "../commute/weighted-minutes.js";
import { evaluateRoom } from "./evaluate.js";

export interface ScoringContext {
  budget: number;
  importance: Importance;
  destinations: readonly Destination[];
}

export interface ScoredRoom {
  room: Room;
  commutes: Commute[];
  /** Priority-weighted motorbike minutes, null without destinations */
  minutes: number | null;
  evaluation: Evaluation;
}

/** Computes commutes and an evaluation for rooms against a search. Shared by search, details and compare. */
export class RoomScorer {
  constructor(private readonly commute: CommuteService) {}

  async scoreRooms(rooms: readonly Room[], context: ScoringContext): Promise<ScoredRoom[]> {
    const commutesByRoom = await this.commute.commutesForRooms(rooms, context.destinations);
    return rooms.map((room) => {
      const commutes = commutesByRoom.get(room.id) ?? [];
      const minutes = weightedMotorbikeMinutes(commutes, context.destinations);
      const evaluation = evaluateRoom(room, {
        budget: context.budget,
        importance: context.importance,
        commute:
          minutes === null
            ? null
            : { minutes, destinationNames: context.destinations.map((d) => d.name) },
      });
      return { room, commutes, minutes, evaluation };
    });
  }
}
