import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { ListingForm } from "@/features/listings/ListingForm";
import styles from "@/features/listings/ListingForm.module.css";
import { getOwnListing, updateListing, type OwnListing } from "@/features/listings/listingApi";
import { draftFromRoom } from "@/features/listings/listingDraft";
import { useListingSave, type ListingSession } from "@/features/listings/useListingSave";
import { useToast } from "@/hooks/useToast";
import { ApiError } from "@/lib/apiError";

interface Props {
  roomId: string;
  session?: ListingSession | null;
  onSignInRequired?: () => void;
  onSessionExpired?: (token: string) => void;
}

type Load = { state: "loading" } | { state: "failed"; message: string } | OwnListing;

/** UC2.12: the owner edits a published listing with the same form used to post it. */
export function EditListingPage({ roomId, session, onSignInRequired, onSessionExpired }: Props) {
  const navigate = useNavigate();
  const { notify } = useToast();
  const token = session?.user.role === "LISTING_PROVIDER" ? session.accessToken : null;
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<Load>({ state: "loading" });
  // The account callbacks change identity on every render. Read the latest without refetching.
  const expired = useRef(onSessionExpired);
  useEffect(() => {
    expired.current = onSessionExpired;
  });
  const { error, needsPin, save } = useListingSave({
    session,
    onSignInRequired,
    onSessionExpired,
    action: "lưu thay đổi",
    send: async (fields, images, accessToken) => {
      // No pin in the form means it was removed: null makes the server place it from the address.
      const location = fields.location ?? null;
      await updateListing(
        roomId,
        { ...fields, sourceUrl: fields.sourceUrl ?? null, location, images },
        accessToken,
      );
      notify("Đã cập nhật tin đăng");
      void navigate(ROUTES.myListings, { replace: true });
    },
  });

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    getOwnListing(roomId, token, controller.signal)
      .then(setLoad)
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) expired.current?.(token);
        setLoad({
          state: "failed",
          message:
            err instanceof ApiError && err.status === 404
              ? "Không tìm thấy tin này trong danh sách tin của bạn."
              : "Chưa tải được tin. Vui lòng thử lại.",
        });
      });
    return () => controller.abort();
  }, [roomId, token, attempt]);

  if (!token)
    return (
      <div className={styles.page}>
        <EmptyState
          icon="lock"
          message="Vui lòng đăng nhập bằng tài khoản chủ trọ để sửa tin."
          actionLabel="Đăng nhập"
          onAction={onSignInRequired}
        />
      </div>
    );

  return (
    <div className={styles.page}>
      <Breadcrumbs
        items={[
          { label: "Trang chủ", to: ROUTES.home },
          { label: "Tin đăng của tôi", to: ROUTES.myListings },
          { label: "Sửa tin đăng" },
        ]}
      />
      <h1>Sửa tin đăng</h1>
      {"room" in load && (
        <p className="text-small muted">
          Cập nhật lần cuối: {new Date(load.room.updatedAt).toLocaleDateString("vi-VN")} · Mục có
          dấu <span className={styles.required}>*</span> là bắt buộc.
        </p>
      )}
      {"room" in load ? (
        <ListingForm
          mode="edit"
          initial={draftFromRoom(load.room)}
          initialPhotos={load.images}
          submitLabel="Lưu thay đổi"
          onSubmit={save}
          onCancel={() => void navigate(ROUTES.myListings)}
          submitError={error}
          needsPin={needsPin}
        />
      ) : load.state === "loading" ? (
        <div aria-busy="true">
          <Skeleton height={320} />
        </div>
      ) : (
        <>
          <p role="alert">{load.message}</p>
          <p>
            <Button
              variant="secondary"
              onClick={() => {
                setLoad({ state: "loading" });
                setAttempt((n) => n + 1);
              }}
            >
              Thử lại
            </Button>{" "}
            <Button variant="tertiary" onClick={() => void navigate(ROUTES.myListings)}>
              Về Tin của tôi
            </Button>
          </p>
        </>
      )}
    </div>
  );
}
