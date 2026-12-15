import { useAccount } from "@/features/auth/useAccount";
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
