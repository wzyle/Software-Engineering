import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { DestinationDialog } from "@/components/destination/DestinationDialog";
import { DestinationNotice } from "@/components/destination/DestinationNotice";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PreferencePrompt } from "@/components/rooms/PreferencePrompt";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { AiSummary } from "@/features/compare/components/AiSummary";
import { PickSavedDialog } from "@/features/compare/components/PickSavedDialog";
import { RoomColumn } from "@/features/compare/components/RoomColumn";
import { ViewModeSwitch, type ViewMode } from "@/features/compare/components/ViewModeSwitch";
import { getHighlightTags } from "@/features/compare/compareTags";
import { CompareMapDialog } from "@/features/map/components/CompareMapDialog";
import { useRooms } from "@/hooks/useRooms";
import { useScoring } from "@/hooks/useScoring";
import { useCompare, useDestination } from "@/hooks/useStores";
import { useToast } from "@/hooks/useToast";
import { MAX_COMPARE_ROOMS } from "@/services/browserStores";
import type { Evaluation } from "@/types/preferences";
import styles from "./ComparePage.module.css";

type Dialog = "destination" | "pick" | null;

export function ComparePage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { resource } = useRooms();
  const allRooms = useMemo(() => (resource.status === "ready" ? resource.data : []), [resource]);
  const scoring = useScoring(allRooms);
  const compare = useCompare();
  const [, setDestination] = useDestination();

  const [mode, setMode] = useState<ViewMode>("all");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [map, setMap] = useState<{ open: boolean; focusId: number | null }>({
    open: false,
    focusId: null,
  });

  const rooms = compare.ids.flatMap((id) => {
    const room = allRooms.find((r) => r.id === id);
    return room ? [room] : [];
  });
  const evaluations = rooms.map((room) => scoring.evaluate(room));
  const scoredEvaluations = evaluations.filter((e): e is Evaluation => e !== null);
  const scored = rooms.length >= 2 && scoredEvaluations.length === rooms.length;
  const maxTotal = scored ? Math.max(...scoredEvaluations.map((e) => e.total)) : 0;

  useEffect(() => {
    if (mode === "all") return;
    const el = document.querySelector(`[data-sec="${mode}"]`);
    if (el) {
      window.scrollTo({
        top: el.getBoundingClientRect().top + window.scrollY - 132,
        behavior: "smooth",
      });
    }
  }, [mode]);

  const remove = (id: number) => {
    compare.toggle(id);
    notify("Đã bỏ phòng khỏi so sánh");
  };
  const setDestinationWithToast = (name: string) => {
    setDestination(name);
    notify("Đã đặt điểm đến");
  };

  const loading = resource.status === "loading";
  const hasEnoughRooms = rooms.length >= 2;

  return (
    <main className={`wrap ${styles.page}`}>
      <Breadcrumbs
        items={[
          { label: "Trang chủ", to: ROUTES.home },
          { label: "Tìm phòng", to: ROUTES.search },
          { label: "So sánh phòng" },
        ]}
      />
      <div className={styles.head}>
        <div className={styles.headText}>
          <Link to={ROUTES.search} className={styles.back}>
            <Icon name="arrow_back" />
            Quay lại tìm kiếm
          </Link>
          <h1 className={styles.h1}>So sánh phòng</h1>
          <DestinationNotice
            destination={scoring.destinationName}
            onSet={() => setDialog("destination")}
          />
        </div>
        <div className={styles.headActions}>
          <Button variant="secondary" iconLeft="bookmark" onClick={() => setDialog("pick")}>
            Thêm phòng từ đã lưu
          </Button>
          {rooms.length > 0 && (
            <Button
              variant="secondary"
              iconLeft="map"
              onClick={() => setMap({ open: true, focusId: null })}
            >
              Xem bản đồ
            </Button>
          )}
          {rooms.length > 0 && (
            <Button
              variant="tertiary"
              iconLeft="delete"
              onClick={() => {
                compare.clear();
                notify("Đã xóa tất cả phòng khỏi so sánh");
              }}
            >
              Xóa tất cả
            </Button>
          )}
        </div>
      </div>

      {loading && compare.ids.length > 0 ? (
        <div className={styles.skeleton} role="status" aria-label="Đang tải phòng so sánh">
          {compare.ids.map((id) => (
            <Skeleton key={id} variant="block" height={520} />
          ))}
        </div>
      ) : hasEnoughRooms ? (
        <>
          <div className={styles.modeRow}>
            <ViewModeSwitch value={mode} onChange={setMode} />
            <span className="text-small muted">
              {rooms.length}/{MAX_COMPARE_ROOMS} phòng
            </span>
          </div>
          <div className={styles.scroll}>
            <div
              className={styles.grid}
              style={
                {
                  "--n": rooms.length,
                  "--rows": scored ? 7 : 6,
                } as React.CSSProperties
              }
            >
              {rooms.map((room, index) => {
                const evaluation = evaluations[index] ?? null;
                return (
                  <RoomColumn
                    key={room.id}
                    room={room}
                    tags={getHighlightTags(room, rooms, scoring.destination)}
                    destination={scoring.destination}
                    mode={mode}
                    evaluation={scored ? evaluation : null}
                    tradeoff={scored && evaluation ? scoring.tradeoff(room, evaluation) : null}
                    recommended={scored && evaluation?.total === maxTotal}
                    onRemove={remove}
                    onOpenMap={(id) => setMap({ open: true, focusId: id })}
                  />
                );
              })}
            </div>
          </div>
          {scored ? (
            <AiSummary rooms={rooms} evaluations={scoredEvaluations} />
          ) : (
            <div className={styles.prompt}>
              <PreferencePrompt />
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon="compare_arrows"
          message="Chọn ít nhất 2 phòng để so sánh."
          actionLabel="Tìm phòng"
          onAction={() => navigate(ROUTES.search)}
        />
      )}

      <DestinationDialog
        open={dialog === "destination"}
        initialValue={scoring.destinationName ?? ""}
        description="Homie sẽ tính thời gian di chuyển từ mỗi phòng đến nơi này."
        onClose={() => setDialog(null)}
        onConfirm={(name) => {
          setDestinationWithToast(name);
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
      {map.open && (
        <CompareMapDialog
          rooms={rooms}
          destination={scoring.destination}
          focusId={map.focusId}
          onClose={() => setMap({ open: false, focusId: null })}
          onSetDestination={setDestinationWithToast}
        />
      )}
    </main>
  );
}
