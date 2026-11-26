import { useCallback, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useResource } from "@/hooks/useResource";
import {
  useCompare,
  usePreferences,
  useAppliedPreferences,
  applyPreferences,
} from "@/hooks/useStores";
import { useToast } from "@/hooks/useToast";
import {
  compareStore,
  lastSearchStore,
  destinationStore,
  appliedStore,
  preferencesStore,
} from "@/services/browserStores";
import {
  API_IMPORTANCE,
  ApiError,
  BROWSE_BUDGET,
  changeDestinations,
  createSearch,
  findDestination,
  fromDestination,
  readSearch,
  toDestination,
  toEvaluation,
  toRoom,
  type CreateSearchInput,
  type SearchResponse,
} from "@/services/searchApi";
import { isAnalysisFresh } from "@/lib/scoring";
import type { Preferences } from "@/types/preferences";
import type { Place } from "@/types/room";
import type { AnalysisStatus, SearchFilters, SortKey } from "@/types/search";
import type { SearchDialogKind } from "../components/SearchDialogs";
import { AMENITIES, DEFAULT_QUERY, DISTRICTS, EMPTY_FILTERS } from "../constants";
import { useSearchFilters } from "./useSearchFilters";

type Command =
  | { kind: "read"; id: string; query: string; filters: SearchFilters | null }
  | {
      kind: "create";
      body: CreateSearchInput;
      query: string;
      filters: SearchFilters | null;
      preferences?: Preferences;
      initialDestination?: string;
    }
  | {
      kind: "destination";
      previous: SearchResponse;
      place: Place | null;
      query: string;
      filters: SearchFilters | null;
    };

async function resolveDestination(name: string, signal?: AbortSignal): Promise<Place> {
  const place = await findDestination(name, signal);
  if (!place) throw new ApiError(422, "DESTINATION_NOT_FOUND");
  return place;
}

function readFilters(value: string | null): SearchFilters | null {
  if (!value) return null;
  try {
    const filters = JSON.parse(value) as Partial<SearchFilters>;
    return {
      price: typeof filters.price === "number" && filters.price > 0 ? filters.price : null,
      area: typeof filters.area === "number" && filters.area > 0 ? filters.area : null,
      districts: DISTRICTS.filter(
        (item) => Array.isArray(filters.districts) && filters.districts.includes(item),
      ),
      amenities: AMENITIES.filter(
        (item) => Array.isArray(filters.amenities) && filters.amenities.includes(item),
      ),
    };
  } catch {
    return null;
  }
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Chưa tải được danh sách phòng. Thử lại nhé.";
  if (error.code === "QUERY_NOT_UNDERSTOOD")
    return "Chưa hiểu yêu cầu tìm phòng. Thử nhập ngân sách, khu vực hoặc tiện nghi.";
  if (error.code === "DESTINATION_NOT_FOUND") return "Chưa tìm thấy điểm đến.";
  if (error.status === 404) return "Lượt tìm này không còn tồn tại. Hãy tạo lượt tìm mới.";
  return "Chưa tải được danh sách phòng. Thử lại nhé.";
}

function parsedFilters(snapshot: SearchResponse | null): SearchFilters {
  if (!snapshot) return EMPTY_FILTERS;
  return {
    price: snapshot.parsed.budget === null ? null : snapshot.parsed.budget / 1e6,
    districts: DISTRICTS.filter((item) => snapshot.parsed.district.includes(item)),
    amenities: AMENITIES.filter((item) => snapshot.parsed.amenities.includes(item)),
    area: null,
  };
}

export function useSearchPage() {
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const [query, setQuery] = useState(params.get("q") ?? DEFAULT_QUERY);
  const [sort, setSort] = useState<SortKey>("match");
  const [sheetOpen, setSheetOpen] = useState(hash === "#prefs");
  const [dialog, setDialog] = useState<SearchDialogKind>(null);
  const [command, setCommand] = useState<Command>(() => {
    const query = params.get("q") ?? DEFAULT_QUERY;
    const id = params.get("searchId");
    return id
      ? { kind: "read", id, query, filters: readFilters(params.get("filters")) }
      : {
          kind: "create",
          query,
          filters: null,
          initialDestination: params.get("destination") ?? undefined,
          body: query.trim() ? { query } : { budget: BROWSE_BUDGET },
        };
  });
  const [prefs] = usePreferences();
  const applied = useAppliedPreferences();
  const compare = useCompare();
  const { notify } = useToast();

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const snapshot =
          command.kind === "read"
            ? await readSearch(command.id, signal)
            : command.kind === "destination"
              ? await changeDestinations(command.previous.searchId, command.place)
              : await createSearch(
                  {
                    ...command.body,
                    ...(command.initialDestination
                      ? {
                          destinations: [
                            toDestination(
                              await resolveDestination(command.initialDestination, signal),
                            ),
                          ],
                        }
                      : {}),
                  },
                  signal,
                );
        return { snapshot, error: null };
      } catch (error) {
        return { snapshot: command.kind === "destination" ? command.previous : null, error };
      }
    },
    [command],
  );
  const { resource, reload } = useResource(
    JSON.stringify(
      command.kind === "destination"
        ? [command.kind, command.previous.searchId, command.place]
        : command,
    ),
    load,
  );
  const settled = resource.status === "ready" ? resource.data : null;
  const snapshot = settled?.snapshot ?? (command.kind === "destination" ? command.previous : null);
  const destination = snapshot?.destinations[0] ? fromDestination(snapshot.destinations[0]) : null;
  const filters = command.filters ?? parsedFilters(snapshot);

  useEffect(() => {
    if (!settled) return;
    if (settled.error && command.kind === "destination") {
      notify("Chưa cập nhật được điểm đến. Vui lòng thử lại.");
      return;
    }
    if (!settled.snapshot) return;
    const saved = settled.snapshot;
    lastSearchStore.set(saved.searchId);
    destinationStore.set(saved.destinations[0]?.name ?? null);
    const permitted = new Set([...saved.results, ...saved.nearMatches].map(({ room }) => room.id));
    const selected = compareStore.getSnapshot();
    const retained = selected.filter((id) => permitted.has(id));
    if (command.kind !== "read" && retained.length !== selected.length) compareStore.set(retained);
    const storedPrefs = preferencesStore.getSnapshot();
    const suggestedBudget = command.filters?.price
      ? command.filters.price * 1e6
      : saved.parsed.budget;
    if (suggestedBudget && storedPrefs.budget === null) {
      preferencesStore.set({ ...storedPrefs, budget: suggestedBudget });
    }
    if (command.kind === "create" && command.preferences) {
      applyPreferences(command.preferences, saved.destinations[0]?.name ?? null);
    } else if (command.kind === "destination" && saved.analyzed) {
      const prior = appliedStore.getSnapshot();
      if (prior && prior.destination !== (saved.destinations[0]?.name ?? null)) {
        applyPreferences(prior, saved.destinations[0]?.name ?? null);
      }
    }
    const next = new URLSearchParams({ searchId: saved.searchId, q: command.query });
    if (command.filters) next.set("filters", JSON.stringify(command.filters));
    if (params.toString() !== next.toString()) setParams(next, { replace: true });
  }, [settled, command, params, setParams, notify]);

  function create(text: string, manualFilters: SearchFilters | null, analyze = false) {
    const budget =
      (analyze ? prefs.budget : null) ?? (manualFilters?.price ? manualFilters.price * 1e6 : null);
    const body: CreateSearchInput = {
      query: manualFilters ? null : text.trim() || null,
      budget: budget ?? (manualFilters || !text.trim() ? BROWSE_BUDGET : null),
      filters: manualFilters
        ? {
            districts: manualFilters.districts,
            minArea: manualFilters.area,
            amenities: manualFilters.amenities,
          }
        : undefined,
      destinations: destination ? [toDestination(destination)] : [],
      analyze,
      importance: {
        budget: API_IMPORTANCE[prefs.importance.budget],
        commute: API_IMPORTANCE[prefs.importance.commute],
        quiet: API_IMPORTANCE[prefs.importance.quiet],
        traffic: API_IMPORTANCE[prefs.importance.traffic],
      },
    };
    setCommand({
      kind: "create",
      body,
      query: text,
      filters: manualFilters,
      preferences: analyze ? prefs : undefined,
    });
  }

  const filtersApi = useSearchFilters(filters, (next) => create(command.query, next));
  const results = (snapshot?.results ?? []).map((item) => ({
    room: toRoom(item.room),
    evaluation: toEvaluation(item.evaluation),
    commute: item.commutes[0]?.motorbike.minutes ?? null,
  }));
  const nearItems = (snapshot?.nearMatches ?? []).map((item) => ({
    room: toRoom(item.room),
    evaluation: toEvaluation(item.evaluation),
    commute: item.commutes[0]?.motorbike.minutes ?? null,
    near: { over: item.overBudget, closer: item.closerByMinutes },
  }));
  const topRooms = results
    .flatMap(({ room, evaluation }) => (evaluation ? [{ room, evaluation }] : []))
    .slice(0, 3);
  const list =
    sort === "match"
      ? results
      : [...results].sort((a, b) =>
          sort === "price"
            ? a.room.price - b.room.price
            : (a.commute ?? Infinity) - (b.commute ?? Infinity) || a.room.price - b.room.price,
        );
  const status =
    resource.status === "ready" && settled?.error && !snapshot ? "error" : resource.status;
  const analysisStatus: AnalysisStatus =
    resource.status === "loading" && command.kind === "create" && command.body.analyze
      ? "loading"
      : snapshot?.analyzed
        ? "done"
        : "idle";
  const destinationName = destination?.n ?? null;
  const fresh =
    Boolean(snapshot?.analyzed) && (!applied || isAnalysisFresh(destinationName, prefs, applied));

  return {
    status,
    reload,
    snapshot,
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
    prefs,
    destinationName,
    analysisStatus,
    fresh,
    topRooms,
    nearItems,
    list,
    errorMessage: errorMessage(settled?.error),
    retry:
      settled?.error instanceof ApiError && settled.error.status === 404
        ? () => create(query, null)
        : reload,
    submit: () => create(query, null),
    analyze: () => create(command.query, command.filters, true),
    async setDestination(name: string | null) {
      if (!snapshot || resource.status === "loading") return;
      try {
        const place = name ? await findDestination(name) : null;
        if (name && !place) {
          notify("Chưa tìm thấy địa điểm.");
          return;
        }
        setCommand({
          kind: "destination",
          previous: snapshot,
          place,
          query: command.query,
          filters: command.filters,
        });
      } catch {
        notify("Chưa tải được địa điểm. Vui lòng thử lại.");
      }
    },
    toggleCompare(id: string) {
      if (compare.toggle(id) === "full") setDialog("max");
    },
    compareTopRooms() {
      if (!compare.addMany(topRooms.map((top) => top.room.id))) setDialog("max");
    },
  };
}
