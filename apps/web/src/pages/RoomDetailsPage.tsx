import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
import { GalleryMosaic } from "@/features/room-details/components/GalleryMosaic";
import { LocationSection } from "@/features/room-details/components/LocationSection";
import { MobileActionBar } from "@/features/room-details/components/MobileActionBar";
import { ScoreSection } from "@/features/room-details/components/ScoreSection";
import { SummaryAside } from "@/features/room-details/components/SummaryAside";
import { TitleBlock } from "@/features/room-details/components/TitleBlock";
import { RoomMapDialog } from "@/features/map/components/RoomMapDialog";
import { useRooms, useRoomWithDetails } from "@/hooks/useRooms";
import { useScoring } from "@/hooks/useScoring";
import { useCompare, useDestination } from "@/hooks/useStores";
import { useToast } from "@/hooks/useToast";
import { copyToClipboard } from "@/lib/clipboard";
import type { Room, RoomDetails } from "@/types/room";
import styles from "./RoomDetailsPage.module.css";

export function RoomDetailsPage() {
  const params = useParams();
  const navigate = useNavigate();
  const id = Number(params.id);
  const resource = useRoomWithDetails(id);

  return (
    <div className={`wrap ${styles.page}`}>
      {resource.status === "loading" ? (
        <DetailsSkeleton />
      ) : resource.status === "error" || resource.data === null ? (
        <div className={styles.notFound}>
          <h1 className="sr-only">Không tìm thấy phòng</h1>
          <EmptyState
            icon="home_work"
            message="Không tìm thấy phòng này. Có thể tin đăng đã được gỡ."
            actionLabel="Quay lại tìm phòng"
            onAction={() => navigate(ROUTES.search)}
          />
        </div>
      ) : (
        <RoomDetailsContent room={resource.data.room} details={resource.data.details} />
      )}
    </div>
  );
}

type DialogKind = "destination" | "login" | "map" | null;

function RoomDetailsContent({ room, details }: { room: Room; details: RoomDetails }) {
  const { notify } = useToast();
  const { resource } = useRooms();
  const allRooms = resource.status === "ready" ? resource.data : [];
  const scoring = useScoring(allRooms);
  const compare = useCompare();
  const [, setDestination] = useDestination();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [phoneVisible, setPhoneVisible] = useState(false);

  const compared = compare.has(room.id);
  const score = scoring.evaluate(room)?.total;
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

  const setDestinationWithToast = (name: string) => {
    setDestination(name);
    notify("Đã đặt điểm đến");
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
            { label: "Tìm phòng", to: ROUTES.search },
            { label: room.name },
          ]}
        />
        <Link to={ROUTES.search} className={styles.backLink}>
          <Icon name="arrow_back" />
          Quay lại kết quả
        </Link>
      </div>
      <div className={styles.gallery}>
        <GalleryMosaic captions={details.captions} photoCount={details.photoCount} />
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
            <ScoreSection room={room} scoring={scoring} />
          </DetailSection>
          <DetailSection title="Thời gian di chuyển">
            <CommuteSection
              room={room}
              destination={scoring.destination}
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
              destination={scoring.destination}
              onOpenMap={() => setDialog("map")}
              onCopyAddress={() => copy(details.address, "Đã sao chép địa chỉ")}
            />
          </DetailSection>
        </div>
        <SummaryAside
          room={room}
          details={details}
          destination={scoring.destination}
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
        initialValue={scoring.destinationName ?? ""}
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
          destination={scoring.destination}
          nearby={details.nearby}
          onClose={close}
          onSetDestination={setDestinationWithToast}
        />
      )}
      <LoginRequiredDialog open={dialog === "login"} onClose={close} />
    </>
  );
}
