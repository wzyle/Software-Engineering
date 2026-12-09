import { useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { DestinationBar } from "@/components/destination/DestinationBar";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { SEARCH_PLACES } from "@/data/places";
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

export function SearchPage() {
  const page = useSearchPage();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const narrow = useMediaQuery("(max-width: 719px)");

  const { filtersApi, compare } = page;
  const loading = page.status === "loading";
  const filterCount = countFilters(filtersApi.filters);
  const selectedRooms = compare.ids.flatMap((id) => {
    const item = [...page.list, ...page.nearItems].find(({ room }) => room.id === id);
    return item ? [item.room] : [];
  });
  const hasDestination = page.destinations.length > 0;

  const analyze = () => {
    page.setSheetOpen(false);
    page.analyze();
  };

  const renderCard = (
    { room, commutes, evaluation }: (typeof page.list)[number],
    near?: (typeof page.nearItems)[number]["near"],
  ) => (
    <ResultCard
      key={room.id}
      room={room}
      commutes={commutes}
      score={evaluation?.total}
      searchId={page.snapshot?.searchId}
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
        <SearchBox value={page.query} onChange={page.setQuery} onSubmit={page.submit} />
        <div className={styles.chips}>
          <DestinationBar
            destinations={page.destinations}
            options={SEARCH_PLACES}
            disabled={loading}
            onChange={page.changeDestination}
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
            status={page.analysisStatus}
            prefs={page.prefs}
            searchId={page.snapshot?.searchId}
            destinationName={page.destinationNames}
            hasApplied={Boolean(page.snapshot?.analyzed)}
            fresh={page.fresh}
            top={page.topRooms}
            nearCount={page.nearItems.length}
            onAnalyze={analyze}
            onEditCriteria={() => page.setSheetOpen(true)}
            onCompareTop={() => {
              if (page.compareTopRooms()) {
                navigate(ROUTES.compareSearch(page.snapshot?.searchId, params));
              }
            }}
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
                message={page.errorMessage}
                actionLabel="Tải lại"
                actionVariant="secondary"
                onAction={page.retry}
              />
            ) : page.list.length > 0 ? (
              page.list.map((room) => renderCard(room))
            ) : (
              <EmptyState
                icon="search_off"
                message="Không tìm thấy phòng phù hợp. Thử đổi khu vực, tăng ngân sách hoặc bỏ bớt bộ lọc nhé."
                actionLabel="Bỏ bớt bộ lọc"
                actionVariant="secondary"
                onAction={() => {
                  page.setQuery("");
                  filtersApi.clear();
                }}
              />
            )}
          </div>
          {page.nearItems.length > 0 && (
            <NearGroup>{page.nearItems.map((item) => renderCard(item, item.near))}</NearGroup>
          )}
        </section>
      </div>

      <CompareBar
        rooms={selectedRooms}
        onRemove={compare.toggle}
        onClear={compare.clear}
        onView={() => navigate(ROUTES.compareSearch(page.snapshot?.searchId, params))}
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
