import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { DestinationDialog } from "@/components/destination/DestinationDialog";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { LoginRequiredDialog } from "@/components/rooms/LoginRequiredDialog";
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
import { ScoreSection } from "@/features/room-details/components/ScoreSection";
import { SummaryAside } from "@/features/room-details/components/SummaryAside";
import { TitleBlock } from "@/features/room-details/components/TitleBlock";
import { RoomMapDialog } from "@/features/map/components/RoomMapDialog";
import { useRoomWithDetails } from "@/hooks/useRooms";
import { useCompare } from "@/hooks/useStores";
import { roomId } from "@/lib/roomId";
import {
  BROWSE_BUDGET,
  changeDestinations,
  createSearch,
  findDestination,
  toDestination,
} from "@/services/searchApi";
import { useToast } from "@/hooks/useToast";
import { copyToClipboard } from "@/lib/clipboard";
import type { Evaluation } from "@/types/preferences";
import type { Commute, Place, Room, RoomDetails } from "@/types/room";
import styles from "./RoomDetailsPage.module.css";

export function RoomDetailsPage() {
  const params = useParams();
  const navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const searchId = query.get("searchId");
  const id = roomId(params.id ?? "");
  const { resource, reload } = useRoomWithDetails(id, searchId);

  return (
    <div className={`wrap ${styles.page}`}>
      {resource.status === "loading" ? (
        <DetailsSkeleton />
      ) : resource.status === "error" || resource.data.kind !== "available" ? (
        <div className={styles.notFound}>
          <h1 className="sr-only">Không tìm thấy phòng</h1>
          <EmptyState
            icon="home_work"
            message={
              resource.status === "error"
                ? "Chưa tải được chi tiết phòng."
                : resource.data.kind === "rented"
                  ? "Phòng này đã được thuê."
                  : "Không tìm thấy phòng này. Có thể tin đăng đã được gỡ."
            }
            actionLabel={resource.status === "error" ? "Tải lại" : "Quay lại tìm phòng"}
            onAction={
              resource.status === "error" ? reload : () => navigate(ROUTES.searchSnapshot(searchId))
            }
          />
        </div>
      ) : (
        <RoomDetailsContent
          {...resource.data}
          searchId={searchId}
          onSearchChange={(next) => {
            if (next === searchId) reload();
            else setQuery({ searchId: next }, { replace: true });
          }}
        />
      )}
    </div>
  );
}

type DialogKind = "destination" | "login" | "map" | null;

function RoomDetailsContent({
  room,
  details,
  evaluation,
  commute,
  destination,
  searchId,
  onSearchChange,
}: {
  room: Room;
  details: RoomDetails;
  evaluation: Evaluation | null;
  commute: Commute | null;
  destination: Place | null;
  searchId: string | null;
  onSearchChange: (id: string) => void;
}) {
  const { notify } = useToast();
  const compare = useCompare();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [phoneVisible, setPhoneVisible] = useState(false);

  const compared = compare.has(room.id);
  const score = evaluation?.total;
  const close = () => setDialog(null);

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

  const [changingDestination, setChangingDestination] = useState(false);
  const setDestinationWithToast = async (name: string) => {
    if (changingDestination) return;
    setChangingDestination(true);
    try {
      const place = await findDestination(name);
      if (!place) {
        notify("Chưa tìm thấy địa điểm.");
        return;
      }
      const updated = searchId
        ? await changeDestinations(searchId, place)
        : await createSearch({ budget: BROWSE_BUDGET, destinations: [toDestination(place)] });
      onSearchChange(updated.searchId);
      notify("Đã đặt điểm đến");
    } catch {
      notify("Chưa cập nhật được điểm đến. Vui lòng thử lại.");
    } finally {
      setChangingDestination(false);
    }
  };

  const actions = {
    onSave: () => setDialog("login"),
    onToggleCompare: toggleCompare,
    onOpenMap: () => setDialog("map"),
  };

  return (
    <>
      <div className={styles.back}>
        <Breadcrumbs
          items={[
            { label: "Trang chủ", to: ROUTES.home },
            { label: "Tìm phòng", to: ROUTES.searchSnapshot(searchId) },
            { label: room.name },
          ]}
        />
        <Link to={ROUTES.searchSnapshot(searchId)} className={styles.backLink}>
          <Icon name="arrow_back" />
          Quay lại kết quả
        </Link>
      </div>
      <div className={styles.gallery}>
        <RoomDetailsPhoto src={room.images[0]} />
      </div>
      <div className={styles.layout}>
        <div>
          <div className={styles.titleWrap}>
            <TitleBlock
              room={room}
              details={details}
              onShare={() => copy(window.location.href, "Đã sao chép liên kết")}
            />
          </div>
          <DetailSection title="Phân tích AI">
            <ScoreSection evaluation={evaluation} />
          </DetailSection>
          <DetailSection title="Thời gian di chuyển">
            <CommuteSection
              room={room}
              destination={destination}
              commute={commute}
              onSetDestination={setDestinationWithToast}
              onOpenDestinationDialog={() => setDialog("destination")}
            />
          </DetailSection>
          <DetailSection title="Tiện nghi">
            <AmenitiesList amenities={details.amenities} />
          </DetailSection>
          <DetailSection title="Chi phí hằng tháng">
            <FeesTable details={details} />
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
          destination={destination}
          commute={commute}
          score={score}
          compared={compared}
          phoneVisible={phoneVisible}
          onRevealPhone={() => setPhoneVisible(true)}
          {...actions}
        />
      </div>
      <MobileActionBar room={room} score={score} compared={compared} {...actions} />

      <DestinationDialog
        open={dialog === "destination"}
        initialValue={destination?.n ?? ""}
        description="Homie sẽ tính thời gian di chuyển từ mỗi phòng đến nơi này."
        onClose={close}
        onConfirm={(name) => {
          setDestinationWithToast(name);
          close();
        }}
      />
      {dialog === "map" && (
        <RoomMapDialog
          room={room}
          destination={destination}
          commute={commute}
          nearby={details.nearby}
          onClose={close}
          onSetDestination={setDestinationWithToast}
        />
      )}
      <LoginRequiredDialog open={dialog === "login"} onClose={close} />
    </>
  );
}
