import { useCallback, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { DestinationDialog } from "@/components/destination/DestinationDialog";
import { DestinationNotice } from "@/components/destination/DestinationNotice";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { AiSummary } from "@/features/compare/components/AiSummary";
import { PickSavedDialog } from "@/features/compare/components/PickSavedDialog";
import { RoomColumn } from "@/features/compare/components/RoomColumn";
import { ViewModeSwitch, type ViewMode } from "@/features/compare/components/ViewModeSwitch";
import { CompareMapDialog } from "@/features/map/components/CompareMapDialog";
import { useResource } from "@/hooks/useResource";
import { useCompare } from "@/hooks/useStores";
import { useToast } from "@/hooks/useToast";
import { lastSearchStore, MAX_COMPARE_ROOMS } from "@/services/browserStores";
import {
  ApiError,
  BROWSE_BUDGET,
  changeDestinations,
  compareRooms,
  createSearch,
  findDestination,
  fromDestination,
  readSearch,
  toCommute,
  toDestination,
  toEvaluation,
  toRoom,
  type CompareResponse,
} from "@/services/searchApi";
import styles from "./ComparePage.module.css";

const UNAVAILABLE = {
  RENTED: "Đã được thuê",
  REMOVED: "Tin đăng đã gỡ",
  NOT_FOUND: "Không còn tồn tại",
};

export function ComparePage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [params, setParams] = useSearchParams();
  const routeSearchId = params.get("searchId");
  const compare = useCompare();
  const [mode, setMode] = useState<ViewMode>("all");
  const [dialog, setDialog] = useState<"destination" | "pick" | null>(null);
  const [map, setMap] = useState<{ focusId: string | null } | null>(null);
  const [changingDestination, setChangingDestination] = useState(false);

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
      let result: CompareResponse | null = null;
      let outside: string[] = [];
      if (ids.length >= 2) {
        if (snapshot) {
          try {
            result = await compareRooms(snapshot.searchId, ids, signal);
          } catch (error) {
            if (routeSearchId || !(error instanceof ApiError) || error.status !== 422) throw error;
          }
        }
        if (!result) {
          snapshot = await createSearch(
            { budget: BROWSE_BUDGET, destinations: snapshot?.destinations ?? [] },
            signal,
          );
          const present = new Set(snapshot.results.map(({ room }) => room.id));
          const available = ids.filter((id) => present.has(id));
          outside = ids.filter((id) => !present.has(id));
          if (available.length >= 2)
            result = await compareRooms(snapshot.searchId, available, signal);
        }
      } else if (!snapshot && ids.length === 1) {
        snapshot = await createSearch({ budget: BROWSE_BUDGET }, signal);
      }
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
  const destination = snapshot?.destinations[0] ? fromDestination(snapshot.destinations[0]) : null;
  const allRooms = [...(snapshot?.results ?? []), ...(snapshot?.nearMatches ?? [])].map(
    ({ room }) => toRoom(room),
  );
  const items = (data?.result?.rooms ?? []).map((item) => ({
    room: toRoom(item.room),
    evaluation: toEvaluation(item.evaluation),
    commute: toCommute(item.commutes[0]),
  }));
  const rooms = items.map(({ room }) => room);
  const summary = data?.result?.summary ?? null;
  const unavailable = [
    ...(data?.result?.unavailableRooms ?? []).map(({ roomId, reason }) => ({
      id: roomId,
      message: UNAVAILABLE[reason],
    })),
    ...(data?.outside ?? []).map((id) => ({ id, message: "Phòng không còn trong danh sách" })),
  ];

  const changeMode = (next: ViewMode) => {
    setMode(next);
    if (next !== "all")
      document.querySelector(`[data-sec="${next}"]`)?.scrollIntoView({ behavior: "smooth" });
  };

  const setDestination = async (name: string) => {
    if (changingDestination || resource.status === "loading") return;
    setChangingDestination(true);
    try {
      const place = await findDestination(name);
      if (!place) {
        notify("Chưa tìm thấy địa điểm.");
        return;
      }
      const updated = snapshot
        ? await changeDestinations(snapshot.searchId, place)
        : await createSearch({ budget: BROWSE_BUDGET, destinations: [toDestination(place)] });
      if (updated.searchId === routeSearchId) reload();
      else setParams({ searchId: updated.searchId }, { replace: true });
      notify("Đã đặt điểm đến");
    } catch {
      notify("Chưa cập nhật được điểm đến. Vui lòng thử lại.");
    } finally {
      setChangingDestination(false);
    }
  };

  const searchLink = ROUTES.searchSnapshot(routeSearchId);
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
          <DestinationNotice
            destination={destination?.n ?? null}
            onSet={() => setDialog("destination")}
          />
        </div>
        <div className={styles.headActions}>
          <Button
            variant="secondary"
            iconLeft="bookmark"
            disabled={!snapshot}
            onClick={() => setDialog("pick")}
          >
            Thêm phòng từ đã lưu
          </Button>
          {rooms.length > 0 && (
            <Button variant="secondary" iconLeft="map" onClick={() => setMap({ focusId: null })}>
              Xem bản đồ
            </Button>
          )}
          {compare.ids.length > 0 && (
            <Button variant="tertiary" iconLeft="delete" onClick={compare.clear}>
              Xóa tất cả
            </Button>
          )}
        </div>
      </div>
      {unavailable.length > 0 && (
        <ul role="status" className="text-small">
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
      )}
      {resource.status === "error" ? (
        <EmptyState
          icon="cloud_off"
          message="Chưa tải được kết quả so sánh."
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
              {items.map(({ room, evaluation, commute }) => (
                <RoomColumn
                  key={room.id}
                  room={room}
                  destination={destination}
                  mode={mode}
                  tags={[
                    ...(summary?.bestPrice === room.id ? ["Rẻ nhất"] : []),
                    ...(summary?.bestCommute === room.id ? ["Gần nhất"] : []),
                  ]}
                  evaluation={evaluation}
                  commute={commute}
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
            <p role="status">Còn một phòng khả dụng trong lượt so sánh.</p>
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
      <DestinationDialog
        open={dialog === "destination"}
        initialValue={destination?.n ?? ""}
        onClose={() => setDialog(null)}
        onConfirm={(name) => {
          void setDestination(name);
          setDialog(null);
        }}
      />
      <PickSavedDialog
        open={dialog === "pick"}
        rooms={allRooms}
        selectedIds={compare.ids}
        onToggle={compare.toggle}
        onClose={() => setDialog(null)}
      />
      {map && rooms.length > 0 && (
        <CompareMapDialog
          rooms={rooms}
          destination={destination}
          focusId={map.focusId}
          commutes={new Map(items.map(({ room, commute }) => [room.id, commute]))}
          onClose={() => setMap(null)}
          onSetDestination={setDestination}
        />
      )}
    </main>
  );
}
