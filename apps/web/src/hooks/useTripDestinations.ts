import { useState } from "react";
import { errorMessage } from "@/lib/apiError";
import { rememberChange, type DestinationChange, type TripDestination } from "@/lib/destinations";
import { destinationsStore } from "@/services/browserStores";
import {
  BROWSE_BUDGET,
  changeDestinations,
  createSearch,
  toApiDestinations,
} from "@/services/searchApi";
import { useToast } from "./useToast";

/**
 * Saves a changed destination list (PUT on the current search, or a new browse search when the
 * page has none) and remembers the user's choice.
 */
export function useTripDestinations(
  searchId: string | null,
  destinations: readonly TripDestination[],
  onSearchChange: (searchId: string) => void,
) {
  const [busy, setBusy] = useState(false);
  const { notify } = useToast();

  async function save(next: readonly TripDestination[], change: DestinationChange) {
    if (busy) return;
    setBusy(true);
    try {
      const updated = searchId
        ? await changeDestinations(searchId, next)
        : await createSearch({ budget: BROWSE_BUDGET, destinations: toApiDestinations(next) });
      destinationsStore.set(rememberChange(destinationsStore.getSnapshot(), [...next], change));
      onSearchChange(updated.searchId);
      notify("Đã cập nhật điểm đến");
    } catch (error) {
      notify(errorMessage(error, "Chưa cập nhật được điểm đến. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  }

  return { busy, save, destinations };
}
