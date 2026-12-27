import { useCallback, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { DestinationBar } from "@/components/destination/DestinationBar";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { SEARCH_PLACES } from "@/data/places";
import { AiSummary } from "@/features/compare/components/AiSummary";
import { PickSavedDialog } from "@/features/compare/components/PickSavedDialog";
import { RoomColumn } from "@/features/compare/components/RoomColumn";
import { ViewModeSwitch, type ViewMode } from "@/features/compare/components/ViewModeSwitch";
import { CompareMapDialog } from "@/features/map/components/CompareMapDialog";
import { useResource } from "@/hooks/useResource";
import { useCompare } from "@/hooks/useStores";
import { useToast } from "@/hooks/useToast";
import { useTripDestinations } from "@/hooks/useTripDestinations";
import { errorMessage } from "@/lib/apiError";
import { addDestination, applyChange, DESTINATIONS_FULL_MESSAGE } from "@/lib/destinations";
import { lastSearchStore, MAX_COMPARE_ROOMS } from "@/services/browserStores";
import {
  ApiError,
  BROWSE_BUDGET,
  compareRooms,
  createSearch,
  fromDestination,
  readSearch,
  toCommutes,
  toEvaluation,
  toRoom,
  type CompareResponse,
  type SearchResponse,
} from "@/services/searchApi";
import styles from "./ComparePage.module.css";

const UNAVAILABLE = {
  RENTED: "Đã được thuê",
  REMOVED: "Tin đăng đã gỡ",
  NOT_FOUND: "Không còn tồn tại",
};

const roomIdsOf = (snapshot: SearchResponse) =>
  new Set([...snapshot.results, ...snapshot.nearMatches].map(({ room }) => room.id));

export function ComparePage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [params, setParams] = useSearchParams();
  const routeSearchId = params.get("searchId");
  const compare = useCompare();
  const [mode, setMode] = useState<ViewMode>("all");
  const [picking, setPicking] = useState(false);
  const [map, setMap] = useState<{ focusId: string | null } | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const ids = compare.ids;
      const contextId = routeSearchId ?? lastSearchStore.getSnapshot();
      let snapshot = contextId
        ? await readSearch(contextId, signal).catch((error: unknown) => {
            if (!routeSearchId && error instanceof ApiError && error.status === 404) return null;
            throw error;
          })
        : null;
      // Without a search in the address, a browse search gives the selected rooms a context.
      const missing = !snapshot || ids.some((id) => !roomIdsOf(snapshot as SearchResponse).has(id));
      if (!routeSearchId && ids.length > 0 && missing) {
        snapshot = await createSearch(
          { budget: BROWSE_BUDGET, destinations: snapshot?.destinations ?? [] },
          signal,
        );
      }
      const present = snapshot ? roomIdsOf(snapshot) : new Set<string>();
      const inside = ids.filter((id) => present.has(id));
      const outside = ids.filter((id) => !present.has(id));
      const result: CompareResponse | null =
        snapshot && inside.length >= 2
          ? await compareRooms(snapshot.searchId, inside, signal)
          : null;
      return { snapshot, result, outside };
    },
    [compare.ids, routeSearchId],
  );
  const { resource, reload } = useResource(
    `compare-${routeSearchId ?? ""}-${compare.ids.join(",")}`,
    load,
  );
  const data = resource.status === "ready" ? resource.data : null;
  const snapshot = data?.snapshot ?? null;
  const destinations = snapshot?.destinations.map(fromDestination) ?? [];
  const allRooms = [...(snapshot?.results ?? []), ...(snapshot?.nearMatches ?? [])].map(
    ({ room }) => toRoom(room),
  );
  const items = (data?.result?.rooms ?? []).map((item) => ({
    room: toRoom(item.room),
    evaluation: toEvaluation(item.evaluation),
    commutes: toCommutes(destinations, item.commutes),
  }));
  const rooms = items.map(({ room }) => room);
  const amenities = [...new Set(rooms.flatMap((room) => room.amen))];
  const summary = data?.result?.summary ?? null;
  const unavailable = [
    ...(data?.result?.unavailableRooms ?? []).map(({ roomId, reason }) => ({
      id: roomId,
      message: UNAVAILABLE[reason],
    })),
    ...(data?.outside ?? []).map((id) => ({ id, message: "Không thuộc lượt tìm này" })),
  ];

  const changeMode = (next: ViewMode) => {
    setMode(next);
    if (next !== "all")
      document.querySelector(`[data-sec="${next}"]`)?.scrollIntoView({ behavior: "smooth" });
  };

  const trip = useTripDestinations(snapshot?.searchId ?? null, destinations, (id) => {
    if (id === routeSearchId) reload();
    else setParams((prev) => ({ ...Object.fromEntries(prev), searchId: id }), { replace: true });
  });
  const busy = trip.busy || resource.status === "loading";

  const searchLink = ROUTES.searchSnapshot(routeSearchId, params);
  return (
    <main className={`wrap ${styles.page}`}>
      <Breadcrumbs
        items={[
          { label: "Trang chủ", to: ROUTES.home },
          { label: "Tìm phòng", to: searchLink },
          { label: "So sánh phòng" },
        ]}
      />
      <div className={styles.head}>
        <div className={styles.headText}>
          <Link to={searchLink} className={styles.back}>
            Quay lại tìm kiếm
          </Link>
          <h1 className={styles.h1}>So sánh phòng</h1>
          <DestinationBar
            destinations={destinations}
            options={SEARCH_PLACES}
            disabled={busy}
            onChange={(change) => void trip.save(applyChange(destinations, change), change)}
          />
        </div>
        <div className={styles.headActions}>
          <Button
            data-test="compare-add"
            variant="secondary"
            iconLeft="add"
            disabled={!snapshot}
            onClick={() => setPicking(true)}
          >
            Thêm phòng
          </Button>
          {rooms.length > 0 && (
            <Button
              data-test="compare-map"
              variant="secondary"
              iconLeft="map"
              onClick={() => setMap({ focusId: null })}
            >
              Xem bản đồ
            </Button>
          )}
          {compare.ids.length > 0 && (
            <Button
              data-test="compare-clear"
              variant="tertiary"
              iconLeft="delete"
              onClick={compare.clear}
            >
              Xóa tất cả
            </Button>
          )}
        </div>
      </div>
      {unavailable.length > 0 && (
        <section role="status" aria-labelledby="unavailable-heading" className="text-small">
          <h2 id="unavailable-heading" className="text-h3">
            Phòng không so sánh được
          </h2>
          <ul>
            {unavailable.map(({ id, message }) => (
              <li key={id}>
                {allRooms.find((room) => room.id === id)?.name ?? `Phòng …${id.slice(-6)}`} ·{" "}
                {message}{" "}
                <Button variant="tertiary" onClick={() => compare.toggle(id)}>
                  Bỏ chọn
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {resource.status === "error" ? (
        <EmptyState
          icon="cloud_off"
          message={errorMessage(resource.error, "Chưa tải được kết quả so sánh.")}
          actionLabel="Tải lại"
          onAction={reload}
        />
      ) : resource.status === "loading" && compare.ids.length > 0 ? (
        <div className={styles.skeleton} role="status" aria-label="Đang tải phòng so sánh">
          {compare.ids.map((id) => (
            <Skeleton key={id} variant="block" height={520} />
          ))}
        </div>
      ) : rooms.length > 0 ? (
        <>
          <div className={styles.modeRow}>
            <ViewModeSwitch value={mode} onChange={changeMode} />
            <span className="text-small muted">
              {rooms.length}/{MAX_COMPARE_ROOMS} phòng
            </span>
          </div>
          <div className={styles.scroll}>
            <div
              className={styles.grid}
              style={{ "--n": rooms.length, "--rows": 6 } as React.CSSProperties}
            >
              {items.map(({ room, evaluation, commutes }) => (
                <RoomColumn
                  key={room.id}
                  room={room}
                  commutes={commutes}
                  amenities={amenities}
                  mode={mode}
                  tags={[
                    ...(summary?.bestPrice === room.id ? ["Rẻ nhất"] : []),
                    ...(summary?.bestCommute === room.id ? ["Gần nhất"] : []),
                  ]}
                  evaluation={evaluation}
                  searchId={snapshot?.searchId}
                  recommended={summary?.bestOverall === room.id}
                  onRemove={compare.toggle}
                  onOpenMap={(id) => setMap({ focusId: id })}
                />
              ))}
            </div>
          </div>
          {summary ? (
            <AiSummary rooms={rooms} summary={summary} />
          ) : (
            <p role="status">
              Chỉ còn một phòng khả dụng nên chưa có kết luận so sánh. Hãy chọn thêm phòng.
            </p>
          )}
        </>
      ) : (
        <EmptyState
          icon="compare_arrows"
          message="Chọn ít nhất 2 phòng khả dụng để so sánh."
          actionLabel="Tìm phòng"
          onAction={() => navigate(searchLink)}
        />
      )}
      <PickSavedDialog
        open={picking}
        rooms={allRooms}
        selectedIds={compare.ids}
        onToggle={compare.toggle}
        onClose={() => setPicking(false)}
      />
      {map && rooms.length > 0 && (
        <CompareMapDialog
          rooms={rooms}
          destinations={destinations}
          focusId={map.focusId}
          commutes={new Map(items.map(({ room, commutes }) => [room.id, commutes]))}
          onClose={() => setMap(null)}
          onAddDestination={(place) => {
            const result = addDestination(destinations, place);
            if (result.ok) void trip.save(result.list, { kind: "add", place });
            else if (result.reason === "full") notify(DESTINATIONS_FULL_MESSAGE);
          }}
        />
      )}
    </main>
  );
}
