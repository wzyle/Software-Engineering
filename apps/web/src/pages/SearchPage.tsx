import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { DestinationChip } from "@/components/destination/DestinationChip";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useDestination } from "@/hooks/useStores";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { placeService } from "@/services";
import { AnalysisPanel } from "@/features/search/components/AnalysisPanel";
import { CompareBar } from "@/features/search/components/CompareBar";
import { FilterSheet } from "@/features/search/components/FilterSheet";
import { FilterSidebar } from "@/features/search/components/FilterSidebar";
import { NearGroup } from "@/features/search/components/NearGroup";
import { ResultCard } from "@/features/search/components/ResultCard";
import { ResultCardSkeleton } from "@/features/search/components/ResultCardSkeleton";
import { SearchBox } from "@/features/search/components/SearchBox";
import { SearchDialogs } from "@/features/search/components/SearchDialogs";
import { SortMenu } from "@/features/search/components/SortMenu";
import { countFilters } from "@/features/search/utils";
import { useSearchPage } from "@/features/search/hooks/useSearchPage";
import styles from "./SearchPage.module.css";

const SKELETON_COUNT = 4;
const PLACE_NAMES = placeService.listPlaces().map((place) => place.n);

export function SearchPage() {
  const page = useSearchPage();
  const navigate = useNavigate();
  const [, setDestination] = useDestination();
  const narrow = useMediaQuery("(max-width: 719px)");

  const { filtersApi, scoring, compare, analysis } = page;
  const loading = page.status === "loading";
  const filterCount = countFilters(filtersApi.filters);
  const selectedRooms = compare.ids.flatMap((id) => {
    const room = page.allRooms.find((r) => r.id === id);
    return room ? [room] : [];
  });
  const hasDestination = scoring.destinationName !== null;

  const analyze = () => {
    page.setSheetOpen(false);
    analysis.run();
  };

  const renderCard = (
    room: (typeof page.list)[number],
    near?: (typeof page.nearItems)[number]["near"],
  ) => (
    <ResultCard
      key={room.id}
      room={room}
      commuteMinutes={page.commuteMinutes(room)}
      destinationName={scoring.destinationName}
      score={scoring.evaluate(room)?.total}
      near={near}
      compared={compare.has(room.id)}
      onToggleCompare={() => page.toggleCompare(room.id)}
      onAskLogin={() => page.setDialog("login")}
    />
  );

  return (
    <div
      className={`wrap ${styles.page}`}
      style={{ paddingBottom: compare.ids.length ? (narrow ? 200 : 140) : 64 }}
    >
      <h1 className="sr-only">Kết quả tìm kiếm</h1>
      <div className={styles.top}>
        <SearchBox value={page.query} onChange={page.setQuery} onSubmit={page.reload} />
        <div className={styles.chips}>
          <DestinationChip
            value={scoring.destinationName}
            options={PLACE_NAMES}
            onSelect={setDestination}
            onClear={() => setDestination(null)}
          />
          <span className={styles.mobileFilter}>
            <Button variant="secondary" iconLeft="tune" onClick={() => page.setSheetOpen(true)}>
              {filterCount ? `Bộ lọc (${filterCount})` : "Bộ lọc"}
            </Button>
          </span>
        </div>
      </div>

      <div className={styles.layout}>
        <FilterSidebar api={filtersApi} hasDestination={hasDestination} onAnalyze={analyze} />
        <section>
          <AnalysisPanel
            status={analysis.status}
            step={analysis.step}
            roomCount={page.allRooms.length}
            prefs={scoring.prefs}
            destinationName={scoring.destinationName}
            hasApplied={page.hasApplied}
            fresh={scoring.fresh}
            top={page.topRooms}
            nearCount={page.nearItems.length}
            onAnalyze={analyze}
            onEditCriteria={() => page.setSheetOpen(true)}
            onCompareTop={page.compareTopRooms}
          />
          <div className={styles.toolbar}>
            {loading ? (
              <span className="text-small muted">Đang tìm phòng…</span>
            ) : (
              <span className={styles.count}>{page.list.length} phòng phù hợp</span>
            )}
            <SortMenu value={page.sort} onChange={page.setSort} />
          </div>
          <div className={styles.list} aria-busy={loading}>
            {loading ? (
              Array.from({ length: SKELETON_COUNT }, (_, i) => <ResultCardSkeleton key={i} />)
            ) : page.status === "error" ? (
              <EmptyState
                icon="cloud_off"
                message="Chưa tải được danh sách phòng. Thử lại nhé."
                actionLabel="Tải lại"
                actionVariant="secondary"
                onAction={page.reload}
              />
            ) : page.list.length > 0 ? (
              page.list.map((room) => renderCard(room))
            ) : (
              <EmptyState
                icon="search_off"
                message="Chưa có phòng khớp với tất cả bộ lọc. Thử bỏ bớt bộ lọc hoặc tăng mức giá nhé."
                actionLabel="Bỏ bớt bộ lọc"
                actionVariant="secondary"
                onAction={filtersApi.reset}
              />
            )}
          </div>
          {page.nearItems.length > 0 && (
            <NearGroup>{page.nearItems.map((item) => renderCard(item.room, item.near))}</NearGroup>
          )}
        </section>
      </div>

      <CompareBar
        rooms={selectedRooms}
        onRemove={compare.toggle}
        onClear={compare.clear}
        onView={() => navigate(ROUTES.compare)}
      />
      <SearchDialogs open={page.dialog} onClose={() => page.setDialog(null)} />
      {page.sheetOpen && (
        <FilterSheet
          api={filtersApi}
          hasDestination={hasDestination}
          resultCount={page.list.length}
          onAnalyze={analyze}
          onClose={() => page.setSheetOpen(false)}
        />
      )}
    </div>
  );
}
