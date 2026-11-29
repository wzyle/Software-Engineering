import { useCallback, useEffect, useRef, useState } from "react";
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
  destinationsStore,
  appliedStore,
  preferencesStore,
  rememberSearch,
} from "@/services/browserStores";
import {
  API_IMPORTANCE,
  changeDestinations,
  createSearch,
  fromDestination,
  mentionedPlaces,
  readSearch,
  suggestPlaces,
  toCommutes,
  toEvaluation,
  toRoom,
  type CreateSearchInput,
  type SearchResponse,
} from "@/services/searchApi";
import { ApiError, errorMessage } from "@/lib/apiError";
import {
  addDestination,
  applyChange,
  DESTINATIONS_FULL_MESSAGE,
  destinationKey,
  destinationNames,
  mergeFromQuery,
  rememberChange,
  type DestinationChange,
  type TripDestination,
} from "@/lib/destinations";
import { findPlace } from "@/lib/findPlace";
import { isAnalysisFresh } from "@/lib/scoring";
import type { Preferences } from "@/types/preferences";
import type { AnalysisStatus, SearchFilters, SortKey } from "@/types/search";
import type { SearchDialogKind } from "../components/SearchDialogs";
import { filtersForAnalysis, followSearch, startSentenceSearch } from "../priorityBudget";
import { buildSearchBody, filtersFromParsed, readFilters } from "../searchRequest";
import { useSearchFilters } from "./useSearchFilters";

type Command =
  | { kind: "read"; id: string; query: string; filters: SearchFilters | null }
  | {
      kind: "create";
      body: CreateSearchInput;
      query: string;
      filters: SearchFilters | null;
      /** Places of the query the user removed: they are not added again for this query. */
      dismissed: readonly string[];
      preferences?: Preferences;
      /** A destination named in the page address (?destination=). */
      initialDestination?: string;
    }
  | {
      kind: "destination";
      previous: SearchResponse;
      destinations: readonly TripDestination[];
      query: string;
      filters: SearchFilters | null;
    };

interface Loaded {
  snapshot: SearchResponse | null;
  error: unknown;
  /** Things the user should be told about, although the search worked. */
  notices: string[];
}

const toTrip = (snapshot: SearchResponse | null) =>
  snapshot?.destinations.map(fromDestination) ?? [];

/** Runs a new search, then adds the places of the query next to the destinations already chosen. */
async function runCreate(
  command: Extract<Command, { kind: "create" }>,
  signal: AbortSignal,
): Promise<Loaded> {
  const notices: string[] = [];
  let body = command.body;

  if (command.initialDestination) {
    const name = command.initialDestination;
    const { place } = await findPlace(name, suggestPlaces, signal);
    if (place) {
      const added = addDestination(destinationsStore.getSnapshot(), place);
      if (added.ok) destinationsStore.set(added.list);
      body = {
        ...body,
        destinations: destinationsStore.getSnapshot().map((item) => ({
          name: item.n,
          address: item.a,
          lat: item.lat,
          lng: item.lng,
          priority: item.priority,
        })),
      };
    } else notices.push(`Chưa tìm thấy điểm đến “${name}”. Kết quả không tính đến điểm này.`);
  }

  let snapshot = await createSearch(body, signal);
  const merged = mergeFromQuery(
    toTrip(snapshot),
    mentionedPlaces(snapshot.parsed),
    command.dismissed,
  );
  if (merged.skipped.length) {
    notices.push(
      `${DESTINATIONS_FULL_MESSAGE} Chưa thêm: ${merged.skipped.map((p) => p.n).join(", ")}.`,
    );
  }
  if (merged.added.length) snapshot = await changeDestinations(snapshot.searchId, merged.list);
  return { snapshot, error: null, notices };
}

export function useSearchPage() {
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [sort, setSort] = useState<SortKey>("match");
  const [sheetOpen, setSheetOpen] = useState(hash === "#prefs");
  const [dialog, setDialog] = useState<SearchDialogKind>(null);
  const [dismissed, setDismissed] = useState<readonly string[]>([]);
  const [command, setCommand] = useState<Command>(() => {
    const query = params.get("q") ?? "";
    const id = params.get("searchId");
    const filters = readFilters(params.get("filters"));
    if (id) return { kind: "read", id, query, filters };
    const chosen = destinationsStore.getSnapshot();
    return {
      kind: "create",
      query,
      filters: null,
      dismissed: [],
      initialDestination: params.get("destination") ?? undefined,
      body: buildSearchBody({
        text: query,
        filters: null,
        priorityBudget: null,
        analyze: false,
        destinations: chosen.length ? chosen : undefined,
      }),
    };
  });
  const [prefs] = usePreferences();
  const applied = useAppliedPreferences();
  const compare = useCompare();
  const { notify } = useToast();

  const load = useCallback(
    async (signal: AbortSignal): Promise<Loaded> => {
      try {
        if (command.kind === "create") return await runCreate(command, signal);
        const snapshot =
          command.kind === "read"
            ? await readSearch(command.id, signal)
            : await changeDestinations(command.previous.searchId, command.destinations);
        return { snapshot, error: null, notices: [] };
      } catch (error) {
        return {
          snapshot: command.kind === "destination" ? command.previous : null,
          error,
          notices: [],
        };
      }
    },
    [command],
  );
  const { resource, reload } = useResource(
    JSON.stringify(
      command.kind === "destination"
        ? [command.kind, command.previous.searchId, command.destinations]
        : command,
    ),
    load,
  );
  const settled = resource.status === "ready" ? resource.data : null;
  const snapshot = settled?.snapshot ?? (command.kind === "destination" ? command.previous : null);
  const destinations = toTrip(snapshot);
  const filters = command.filters ?? filtersFromParsed(snapshot?.parsed);
  const announced = useRef<Loaded | null>(null);

  // Opening the page with a sentence (from the home page or a link) is a new sentence search.
  const openedWithSentence = useRef(command.kind === "create" && Boolean(command.query.trim()));
  useEffect(() => {
    if (!openedWithSentence.current) return;
    openedWithSentence.current = false;
    preferencesStore.set(startSentenceSearch(preferencesStore.getSnapshot()));
  }, []);

  useEffect(() => {
    if (!settled) return;
    const messages = [...settled.notices];
    const first = announced.current !== settled;
    announced.current = settled;
    if (settled.error && command.kind === "destination") {
      if (first) notify(errorMessage(settled.error, "Chưa cập nhật được điểm đến. Thử lại nhé."));
      return;
    }
    if (!settled.snapshot) return;
    const saved = settled.snapshot;
    lastSearchStore.set(saved.searchId);
    const permitted = new Set([...saved.results, ...saved.nearMatches].map(({ room }) => room.id));
    const selected = compareStore.getSnapshot();
    const retained = selected.filter((id) => permitted.has(id));
    if (command.kind !== "read" && retained.length !== selected.length) {
      compareStore.set(retained);
      messages.push(
        `Đã bỏ ${selected.length - retained.length} phòng khỏi so sánh vì không còn trong kết quả mới.`,
      );
    }
    // Only for a result that just arrived, and not for one that only changed the destinations.
    if (first && command.kind !== "destination") {
      preferencesStore.set(followSearch(preferencesStore.getSnapshot(), saved.parsed));
    }
    const key = destinationKey(saved.destinations.map(fromDestination));
    if (command.kind === "create" && command.preferences) {
      applyPreferences(command.preferences, key);
    } else if (command.kind === "destination" && saved.analyzed) {
      const prior = appliedStore.getSnapshot();
      if (prior && prior.destination !== key) applyPreferences(prior, key);
    }
    if (first && messages.length) notify(messages.join(" "));
    const next = new URLSearchParams({ searchId: saved.searchId, q: command.query });
    if (command.filters) next.set("filters", JSON.stringify(command.filters));
    if (params.toString() !== next.toString()) setParams(next, { replace: true });
  }, [settled, command, params, setParams, notify]);

  /**
   * Starts a new search. With `manualFilters` the chips describe every condition, so the ones read
   * from the sentence are kept when one of them is changed.
   */
  function create(text: string, manualFilters: SearchFilters | null, analyze = false) {
    // Removed places stay removed for as long as the sentence does not change.
    const stillDismissed = text === command.query ? dismissed : [];
    setDismissed(stillDismissed);
    const chosen = destinationsStore.getSnapshot();
    const useCurrent = analyze || manualFilters !== null;
    const toSend = useCurrent
      ? destinations
      : chosen.length || stillDismissed.length
        ? chosen
        : undefined;
    const body = buildSearchBody({
      text,
      filters: manualFilters,
      priorityBudget: prefs.budget,
      analyze,
      destinations: toSend,
      importance: {
        budget: API_IMPORTANCE[prefs.importance.budget],
        commute: API_IMPORTANCE[prefs.importance.commute],
        quiet: API_IMPORTANCE[prefs.importance.quiet],
        traffic: API_IMPORTANCE[prefs.importance.traffic],
      },
    });
    setCommand({
      kind: "create",
      body,
      query: text,
      filters: manualFilters,
      // With chips or Phân tích the list on screen is sent as it is.
      dismissed: useCurrent ? mentionedNames() : stillDismissed,
      preferences: analyze ? prefs : undefined,
    });
  }

  /** Names the current query mentions: not to be re-added when the list on screen is resent. */
  function mentionedNames() {
    return [...dismissed, ...(snapshot?.parsed.destinations.map((p) => p.name) ?? [])];
  }

  function changeDestination(change: DestinationChange) {
    if (!snapshot || resource.status === "loading") return;
    const next = applyChange(destinations, change);
    destinationsStore.set(rememberChange(destinationsStore.getSnapshot(), next, change));
    if (change.kind === "remove") setDismissed((list) => [...list, change.name]);
    if (change.kind === "add") {
      setDismissed((list) => list.filter((name) => name !== change.place.n));
    }
    setCommand({
      kind: "destination",
      previous: snapshot,
      destinations: next,
      query: command.query,
      filters: command.filters,
    });
  }

  // "Bỏ bớt bộ lọc" and "Xóa" also clear the sentence the filters came from.
  const filtersApi = useSearchFilters(filters, (next) => create(command.query, next));
  const toItem = (item: SearchResponse["results"][number]) => ({
    room: toRoom(item.room),
    evaluation: toEvaluation(item.evaluation),
    commutes: toCommutes(destinations, item.commutes),
  });
  const results = (snapshot?.results ?? []).map(toItem);
  const nearItems = (snapshot?.nearMatches ?? []).map((item) => ({
    ...toItem(item),
    near: { over: item.overBudget, closer: item.closerByMinutes },
  }));
  const topRooms = results
    .flatMap(({ room, evaluation }) => (evaluation ? [{ room, evaluation }] : []))
    .slice(0, 3);
  /** Priority-weighted motorbike minutes, as the API scores them. */
  const averageMinutes = ({ commutes }: (typeof results)[number]) => {
    const weight = commutes.reduce((sum, c) => sum + c.destination.priority, 0);
    return weight
      ? commutes.reduce((sum, c) => sum + c.destination.priority * c.commute.moto.min, 0) / weight
      : Infinity;
  };
  const list =
    sort === "match"
      ? results
      : [...results].sort((a, b) =>
          sort === "price"
            ? a.room.price - b.room.price
            : averageMinutes(a) - averageMinutes(b) || a.room.price - b.room.price,
        );
  const status =
    resource.status === "ready" && settled?.error && !snapshot ? "error" : resource.status;
  const analysisStatus: AnalysisStatus =
    resource.status === "loading" && command.kind === "create" && command.body.analyze
      ? "loading"
      : snapshot?.analyzed
        ? "done"
        : "idle";
  const currentKey = destinationKey(destinations);
  const fresh =
    Boolean(snapshot?.analyzed) && (!applied || isAnalysisFresh(currentKey, prefs, applied));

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
    destinations,
    destinationNames: destinations.length ? destinationNames(destinations) : null,
    changeDestination,
    analysisStatus,
    fresh,
    topRooms,
    nearItems,
    list,
    errorMessage: errorMessage(settled?.error, "Chưa tải được danh sách phòng. Thử lại nhé."),
    retry:
      settled?.error instanceof ApiError && settled.error.status === 404
        ? () => create(query, null)
        : reload,
    submit() {
      rememberSearch(query);
      if (query.trim() !== command.query.trim()) {
        preferencesStore.set(startSentenceSearch(preferencesStore.getSnapshot()));
      }
      create(query, null);
    },
    analyze: () => create(command.query, filtersForAnalysis(command.filters, prefs.budget), true),
    toggleCompare(id: string) {
      if (compare.toggle(id) === "full") setDialog("max");
    },
    /** Compares exactly the suggested rooms, replacing the earlier selection. */
    compareTopRooms() {
      if (topRooms.length < 2) return false;
      compare.setIds(topRooms.map((top) => top.room.id));
      return true;
    },
  };
}
