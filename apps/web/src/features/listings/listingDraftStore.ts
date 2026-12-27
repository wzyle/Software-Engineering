import { ROOM_TYPE_LABELS } from "@/lib/roomDetails";
import { EMPTY_LISTING, type ListingDraft } from "./listingDraft";

/**
 * Unsent "Đăng phòng" form kept in localStorage, one entry per account ("guest" before sign-in),
 * so leaving the page or reloading does not lose what was typed. Photos are not kept: a File
 * cannot be stored here, and uploads are only made when the listing is sent.
 */
export interface StoredListingDraft {
  draft: ListingDraft;
  description: string;
  savedAt: number;
}

export const GUEST_DRAFT = "guest";
const PREFIX = "homie-listing-draft:";
/** Older drafts are dropped, the room has most likely been posted or rented by then. */
export const DRAFT_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 5000) : "");

function parseDraft(raw: unknown): ListingDraft | null {
  if (!isRecord(raw)) return null;
  const draft = { ...EMPTY_LISTING };
  for (const key of Object.keys(EMPTY_LISTING) as (keyof ListingDraft)[]) {
    if (key === "amenities" || key === "location" || key === "roomType") continue;
    draft[key] = text(raw[key]);
  }
  draft.amenities = Array.isArray(raw.amenities)
    ? raw.amenities.filter((item): item is string => typeof item === "string")
    : [];
  draft.roomType =
    typeof raw.roomType === "string" && raw.roomType in ROOM_TYPE_LABELS
      ? (raw.roomType as ListingDraft["roomType"])
      : "";
  const { location } = raw;
  draft.location =
    isRecord(location) && Number.isFinite(location.lat) && Number.isFinite(location.lng)
      ? { lat: location.lat as number, lng: location.lng as number }
      : null;
  return draft;
}

/** True when nothing was typed, so there is nothing worth keeping. */
export function isEmptyDraft(draft: ListingDraft, description: string) {
  return (
    !description.trim() &&
    !draft.location &&
    !draft.amenities.length &&
    (Object.keys(EMPTY_LISTING) as (keyof ListingDraft)[]).every(
      (key) => typeof draft[key] !== "string" || !(draft[key] as string).trim(),
    )
  );
}

export function readListingDraft(owner: string, now = Date.now()): StoredListingDraft | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw: unknown = JSON.parse(store.getItem(PREFIX + owner) ?? "null");
    if (!isRecord(raw) || typeof raw.savedAt !== "number") return null;
    const draft = parseDraft(raw.draft);
    if (!draft || now - raw.savedAt > DRAFT_MAX_AGE_MS) {
      store.removeItem(PREFIX + owner);
      return null;
    }
    return { draft, description: text(raw.description), savedAt: raw.savedAt };
  } catch {
    return null;
  }
}

export function clearListingDraft(owner: string) {
  try {
    storage()?.removeItem(PREFIX + owner);
  } catch {
    // Storage is optional, the form still works without it.
  }
}

/** Saves the draft, or removes it when the form is empty. Returns the time saved, if any. */
export function writeListingDraft(owner: string, draft: ListingDraft, description: string) {
  if (isEmptyDraft(draft, description)) {
    clearListingDraft(owner);
    return null;
  }
  const savedAt = Date.now();
  try {
    storage()?.setItem(PREFIX + owner, JSON.stringify({ draft, description, savedAt }));
    return savedAt;
  } catch {
    // Full or blocked storage: keep working without a draft.
    return null;
  }
}
