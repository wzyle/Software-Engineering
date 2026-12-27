import { useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { ListingForm } from "@/features/listings/ListingForm";
import styles from "@/features/listings/ListingForm.module.css";
import { createListing } from "@/features/listings/listingApi";
import { clearListingDraft, GUEST_DRAFT } from "@/features/listings/listingDraftStore";
import { useListingSave, type ListingSession } from "@/features/listings/useListingSave";
import { useToast } from "@/hooks/useToast";

interface Props {
  session?: ListingSession | null;
  onSignInRequired?: () => void;
  onSessionExpired?: (token: string) => void;
}

export function SubmitListingPage({ session, onSignInRequired, onSessionExpired }: Props) {
  const navigate = useNavigate();
  const { key } = useLocation();
  const { notify } = useToast();
  const draftOwner = session?.user.id ?? GUEST_DRAFT;
  const { error, needsPin, save } = useListingSave({
    session,
    onSignInRequired,
    onSessionExpired,
    action: "đăng tin",
    send: async (fields, images, token) => {
      await createListing({ ...fields, images }, token);
      clearListingDraft(draftOwner);
      notify("Đã đăng tin");
      void navigate(ROUTES.myListings, { replace: true });
    },
  });

  return (
    <div className={styles.page}>
      <Breadcrumbs
        items={[
          { label: "Trang chủ", to: ROUTES.home },
          { label: "Tin đăng của tôi", to: ROUTES.myListings },
          { label: "Đăng phòng" },
        ]}
      />
      <h1>Đăng phòng</h1>
      <p className="text-small muted">
        Mục có dấu <span className={styles.required}>*</span> là bắt buộc.
      </p>
      {!session && onSignInRequired && (
        <p>
          <Button variant="secondary" onClick={onSignInRequired}>
            Đăng nhập để đăng tin
          </Button>
        </p>
      )}
      <ListingForm
        submitLabel="Đăng tin"
        onSubmit={save}
        onCancel={() =>
          key === "default" ? void navigate(ROUTES.home, { replace: true }) : void navigate(-1)
        }
        submitError={error}
        needsPin={needsPin}
        draftOwner={draftOwner}
      />
    </div>
  );
}
