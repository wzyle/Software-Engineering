import { createContext, useContext } from "react";
import type { Session } from "../../../../api/src/modules/auth/auth.service";

export type AccountView = "login" | "register";
export type { SavedRoomDto as SavedItem } from "@/hooks/useSavedRooms";
export interface PasswordChange {
  currentPassword: string;
  newPassword: string;
  passwordConfirmation: string;
}
interface AccountActions {
  busy: boolean;
  logout: () => Promise<void>;
  changePassword: (input: PasswordChange) => Promise<void>;
  token: string | null;
  user: Session["user"] | null;
  open: (view: AccountView) => void;
  /** Signs out locally after the API rejected this token, and asks to sign in again. */
  expire: (token: string) => void;
  isSaved: (id: string) => boolean;
  toggleSave: (id: string) => void;
}

export const AccountContext = createContext<AccountActions | null>(null);
export function useAccount() {
  const account = useContext(AccountContext);
  if (!account) throw new Error("AccountProvider missing");
  return account;
}
