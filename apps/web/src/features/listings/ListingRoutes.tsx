import { useParams } from "react-router-dom";
import { useAccount } from "@/features/auth/useAccount";
import { EditListingPage } from "@/pages/EditListingPage";
import { SubmitListingPage } from "@/pages/SubmitListingPage";
import type { ListingSession } from "./useListingSave";

/** Connects the listing pages to the signed-in account. */
function useListingSession() {
  const { user, token, open, expire } = useAccount();
  const session: ListingSession | null =
    user && token ? { accessToken: token, user: { id: user.id, role: user.role } } : null;
  return { session, onSignInRequired: () => open("login"), onSessionExpired: expire };
}

export function SubmitListingRoute() {
  return <SubmitListingPage {...useListingSession()} />;
}

export function EditListingRoute() {
  const { id = "" } = useParams();
  const props = useListingSession();
  // Remount when the account changes so one owner's draft never shows for another.
  return <EditListingPage key={props.session?.accessToken ?? "guest"} roomId={id} {...props} />;
}
