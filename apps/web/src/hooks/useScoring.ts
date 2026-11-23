import { useCallback, useMemo } from "react";
import {
  buildNearGroup,
  describeTradeoff,
  evaluateRoom,
  isAnalysisFresh,
  type NearGroupItem,
} from "@/lib/scoring";
import { placeService } from "@/services";
import type { Evaluation, Preferences, Tradeoff } from "@/types/preferences";
import type { Place, Room } from "@/types/room";
import { useAppliedPreferences, useDestination, usePreferences } from "./useStores";

export interface Scoring {
  destinationName: string | null;
  destination: Place | null;
  prefs: Preferences;
  /** True once an analysis ran with the current budget, importance and destination. */
  fresh: boolean;
  evaluate: (room: Room) => Evaluation | null;
  nearGroup: (candidates: readonly Room[]) => NearGroupItem[];
  tradeoff: (room: Room, evaluation: Evaluation) => Tradeoff | null;
}

/** Scores rooms against the saved preferences; every result is null until analysis is fresh. */
export function useScoring(allRooms: readonly Room[]): Scoring {
  const [destinationName] = useDestination();
  const [prefs] = usePreferences();
  const applied = useAppliedPreferences();

  const destination = useMemo(() => placeService.findPlace(destinationName), [destinationName]);
  const fresh = isAnalysisFresh(destinationName, prefs, applied);

  const evaluate = useCallback(
    (room: Room) => (fresh && destination ? evaluateRoom(room, destination, prefs) : null),
    [fresh, destination, prefs],
  );
  const nearGroup = useCallback(
    (candidates: readonly Room[]) =>
      fresh && destination ? buildNearGroup(candidates, destination, prefs, allRooms) : [],
    [fresh, destination, prefs, allRooms],
  );
  const tradeoff = useCallback(
    (room: Room, evaluation: Evaluation) =>
      destination ? describeTradeoff(room, evaluation, destination, prefs, allRooms) : null,
    [destination, prefs, allRooms],
  );

  return useMemo(
    () => ({ destinationName, destination, prefs, fresh, evaluate, nearGroup, tradeoff }),
    [destinationName, destination, prefs, fresh, evaluate, nearGroup, tradeoff],
  );
}
