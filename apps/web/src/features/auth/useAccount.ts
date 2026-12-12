import { createContext, useContext } from "react";
import type { Session } from "../../../../api/src/modules/auth/auth.service";

export type AccountView = "login" | "register";
export interface SavedItem {
  roomId: string;
  title: string;
  district: string;
  status: "AVAILABLE" | "RENTED" | "REMOVED";
  price: number;
  area: number;
  thumbnail: string | null;
}

export interface Listing {
  id: string;
  title: string;
  address: string;
  price: number;
  status: "AVAILABLE" | "RENTED";
}
export interface PasswordChange {
  currentPassword: string;
  newPassword: string;
  passwordConfirmation: string;
}
interface AccountActions {
  busy: boolean;
  logout: () => Promise<void>;
  changePassword: (input: PasswordChange) => Promise<void>;
  listings: (signal: AbortSignal) => Promise<Listing[]>;
  items: SavedItem[] | null;
  loadFailed: boolean;
  retry: () => void;
  user: Session["user"] | null;
  open: (view: AccountView) => void;
  isSaved: (id: string) => boolean;
  toggleSave: (id: string) => void;
}

export const AccountContext = createContext<AccountActions | null>(null);
export function useAccount() {
  const account = useContext(AccountContext);
  if (!account) throw new Error("AccountProvider missing");
  return account;
}
