import { NearbySection } from "@/features/room-details/components/NearbySection";
import { useContext } from "react";
import { AccountContext } from "@/features/auth/useAccount";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { AmenitiesList } from "@/features/room-details/components/AmenitiesList";
import { CommuteSection } from "@/features/room-details/components/CommuteSection";
import { DetailSection } from "@/features/room-details/components/DetailSection";
import { DetailsSkeleton } from "@/features/room-details/components/DetailsSkeleton";
import { FeesTable } from "@/features/room-details/components/FeesTable";
import { RoomDetailsPhoto } from "@/features/room-details/components/RoomDetailsPhoto";
import { LocationSection } from "@/features/room-details/components/LocationSection";
import { MobileActionBar } from "@/features/room-details/components/MobileActionBar";
import { ReportListing } from "@/features/room-details/components/ReportListing";
import { ScoreSection } from "@/features/room-details/components/ScoreSection";
import { SummaryAside } from "@/features/room-details/components/SummaryAside";
import { TitleBlock } from "@/features/room-details/components/TitleBlock";
import { RoomMapDialog } from "@/features/map/components/RoomMapDialog";
import { useRoomWithDetails } from "@/hooks/useRooms";
import { useSavedRooms } from "@/hooks/useSavedRooms";
import { useCompare } from "@/hooks/useStores";
import { roomId } from "@/lib/roomId";
import { useTripDestinations } from "@/hooks/useTripDestinations";
import { useToast } from "@/hooks/useToast";
import { errorMessage } from "@/lib/apiError";
import { copyToClipboard } from "@/lib/clipboard";
import { applyChange, DESTINATIONS_FULL_MESSAGE, addDestination } from "@/lib/destinations";
import type { TripDestination } from "@/lib/destinations";
import type { DestinationCommute } from "@/services/searchApi";
import type { Evaluation } from "@/types/preferences";
import type { Room, RoomDetails } from "@/types/room";
import styles from "./RoomDetailsPage.module.css";

export function RoomDetailsPage() {
  const params = useParams();
  const navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const searchId = query.get("searchId");
  const id = roomId(params.id ?? "");
  const { resource, reload } = useRoomWithDetails(id, searchId);

  if (resource.status === "ready" && resource.data.kind === "available") {
    return (
      <RoomDetailsContent
        {...resource.data}
        searchId={searchId}
        onSearchChange={(next) => {
          if (next === searchId) reload();
          else
            setQuery((prev) => ({ ...Object.fromEntries(prev), searchId: next }), {
              replace: true,
            });
        }}
      />
    );
  }

  return (
    <div className={`wrap ${styles.page}`}>
      {resource.status === "loading" ? (
        <DetailsSkeleton />
      ) : (
        <div className={styles.notFound}>
          <h1 className="sr-only">Không tìm thấy phòng</h1>
          <EmptyState
            icon="home_work"
            message={
              resource.status === "error"
                ? errorMessage(resource.error, "Chưa tải được chi tiết phòng.")
                : resource.data.kind === "rented"
                  ? "Phòng này đã được thuê."
                  : "Không tìm thấy phòng này. Có thể tin đăng đã được gỡ."
            }
            actionLabel={resource.status === "error" ? "Tải lại" : "Quay lại tìm phòng"}
            onAction={
              resource.status === "error"
                ? reload
                : () => navigate(ROUTES.searchSnapshot(searchId, query))
            }
          />
        </div>
      )}
    </div>
  );
}

type DialogKind = "map" | "report" | null;

function RoomDetailsContent({
  room,
  details,
  evaluation,
  commutes,
  destinations,
  searchId,
  onSearchChange,
}: {
  room: Room;
  details: RoomDetails;
  evaluation: Evaluation | null;
  commutes: readonly DestinationCommute[];
  destinations: readonly TripDestination[];
  searchId: string | null;
  onSearchChange: (id: string) => void;
}) {
  const { notify } = useToast();
  const [query] = useSearchParams();
  const compare = useCompare();
  const account = useContext(AccountContext);
  const { token, isSaved, toggle } = useSavedRooms();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [reportAfterLogin, setReportAfterLogin] = useState(false);
  const [phoneVisible, setPhoneVisible] = useState(false);

  const compared = compare.has(room.id);
  const score = evaluation?.total;
  const close = () => setDialog(null);

  // A guest who went to log in gets the report form back, once no other dialog is open.
  if (token && reportAfterLogin && dialog === null) {
    setReportAfterLogin(false);
    setDialog("report");
  }

  const toggleCompare = () => {
    const result = compare.toggle(room.id);
    notify(
      result === "added"
        ? "Đã thêm vào so sánh"
        : result === "removed"
          ? "Đã bỏ khỏi so sánh"
          : "Chỉ so sánh tối đa 4 phòng",
    );
  };

  const copy = async (text: string, success: string) => {
    notify(
      (await copyToClipboard(text))
        ? success
        : "Không sao chép được, hãy chọn và sao chép thủ công",
    );
  };

  const trip = useTripDestinations(searchId, destinations, onSearchChange);
  const destination = destinations[0] ?? null;

  const actions = {
    saved: isSaved(room.id),
    onSave: () => toggle(room.id),
    onToggleCompare: toggleCompare,
    onOpenMap: () => setDialog("map"),
  };

  const content = (
    <div className={`wrap ${styles.page}`}>
      <div className={styles.back}>
        <Breadcrumbs
          items={[
            { label: "Trang chủ", to: ROUTES.home },
            { label: "Tìm phòng", to: ROUTES.searchSnapshot(searchId, query) },
            { label: room.name },
          ]}
        />
        <Link to={ROUTES.searchSnapshot(searchId, query)} className={styles.backLink}>
          <Icon name="arrow_back" />
          Quay lại kết quả
        </Link>
      </div>
      <div className={styles.gallery}>
        <RoomDetailsPhoto key={room.id} images={room.images} />
      </div>
      <div className={styles.layout}>
        <div>
          <div className={styles.titleWrap}>
            <TitleBlock
              room={room}
              details={details}
              onShare={() => copy(window.location.href, "Đã sao chép liên kết")}
              onReport={() => {
                setReportAfterLogin(false);
                setDialog("report");
              }}
            />
          </div>
          <DetailSection title="Chấm điểm phù hợp">
            <ScoreSection evaluation={evaluation} />
          </DetailSection>
          <DetailSection title="Thời gian di chuyển">
            <CommuteSection
              destinations={destinations}
              commutes={commutes}
              busy={trip.busy}
              onChange={(change) => void trip.save(applyChange(destinations, change), change)}
            />
          </DetailSection>
          <DetailSection title="Tiện nghi">
            <AmenitiesList amenities={details.amenities} />
          </DetailSection>
          {details.rules.length > 0 && (
            <DetailSection title="Nội quy">
              <ul>
                {details.rules.map((rule, index) => (
                  <li key={index}>{rule}</li>
                ))}
              </ul>
            </DetailSection>
          )}
          <DetailSection title="Chi phí hằng tháng">
            <FeesTable details={details} />
          </DetailSection>
          <DetailSection title="Tiện ích quanh phòng">
            <NearbySection roomId={room.id} />
          </DetailSection>
          <DetailSection title="Vị trí">
            <LocationSection
              room={room}
              details={details}
              destination={destination}
              onOpenMap={() => setDialog("map")}
              onCopyAddress={() => copy(details.address, "Đã sao chép địa chỉ")}
            />
          </DetailSection>
        </div>
        <SummaryAside
          room={room}
          details={details}
          commutes={commutes}
          score={score}
          compared={compared}
          phoneVisible={phoneVisible}
          onRevealPhone={() => setPhoneVisible(true)}
          {...actions}
        />
      </div>
    </div>
  );

  return (
    <>
      {content}
      <MobileActionBar room={room} score={score} compared={compared} {...actions} />

      {dialog === "map" && (
        <RoomMapDialog
          room={room}
          commutes={commutes}
          onClose={close}
          onAddDestination={(place) => {
            const result = addDestination(destinations, place);
            if (result.ok) void trip.save(result.list, { kind: "add", place });
            else if (result.reason === "full") notify(DESTINATIONS_FULL_MESSAGE);
          }}
        />
      )}
      {dialog === "report" && (
        <ReportListing
          roomId={room.id}
          onClose={close}
          onLogin={() => {
            account?.open("login");
            setReportAfterLogin(true);
            close();
          }}
        />
      )}
    </>
  );
}
