import { useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useRooms } from "@/hooks/useRooms";
import { useScoring } from "@/hooks/useScoring";
import { useAppliedPreferences, useCompare } from "@/hooks/useStores";
import { estimateCommute } from "@/lib/commute";
import type { Room } from "@/types/room";
import type { SortKey } from "@/types/search";
import type { SearchDialogKind } from "../components/SearchDialogs";
import { DEFAULT_QUERY } from "../constants";
import { filterAndSortRooms } from "../utils";
import { useAnalysis } from "./useAnalysis";
import { useSearchFilters } from "./useSearchFilters";

const TOP_COUNT = 3;

/** All state and derived data for the results page. */
export function useSearchPage() {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const { resource, reload } = useRooms();
  const allRooms = useMemo(() => (resource.status === "ready" ? resource.data : []), [resource]);

  const [query, setQuery] = useState(params.get("q") ?? DEFAULT_QUERY);
  const [sort, setSort] = useState<SortKey>("match");
  const [sheetOpen, setSheetOpen] = useState(hash === "#prefs");
  const [dialog, setDialog] = useState<SearchDialogKind>(null);

  const filtersApi = useSearchFilters();
  const compare = useCompare();
  const scoring = useScoring(allRooms);
  const hasApplied = useAppliedPreferences() !== null;
  const analysis = useAnalysis(scoring.prefs, scoring.destinationName);

  const { filters } = filtersApi;
  const list = useMemo(
    () => filterAndSortRooms(allRooms, filters, sort, scoring),
    [allRooms, filters, sort, scoring],
  );

  const topRooms = useMemo(
    () =>
      filterAndSortRooms(allRooms, filters, "match", scoring)
        .slice(0, TOP_COUNT)
        .flatMap((room) => {
          const evaluation = scoring.evaluate(room);
          return evaluation ? [{ room, evaluation }] : [];
        }),
    [allRooms, filters, scoring],
  );

  const nearItems = useMemo(() => {
    if (resource.status !== "ready") return [];
    const candidates = filterAndSortRooms(
      allRooms,
      { ...filters, price: null },
      "match",
      scoring,
    ).filter((room) => !list.includes(room));
    return scoring.nearGroup(candidates);
  }, [resource.status, allRooms, filters, scoring, list]);

  const commuteMinutes = (room: Room): number | null =>
    scoring.destination ? estimateCommute(room, scoring.destination).moto.min : null;

  const toggleCompare = (id: number) => {
    if (compare.toggle(id) === "full") setDialog("max");
  };

  const compareTopRooms = () => {
    const complete = compare.addMany(topRooms.map((top) => top.room.id));
    if (!complete) setDialog("max");
  };

  return {
    status: resource.status,
    reload,
    allRooms,
    query,
    setQuery,
    sort,
    setSort,
    sheetOpen,
    setSheetOpen,
    dialog,
    setDialog,
    filtersApi,
    compare,
    scoring,
    hasApplied,
    analysis,
    list,
    topRooms,
    nearItems,
    commuteMinutes,
    toggleCompare,
    compareTopRooms,
  };
}
