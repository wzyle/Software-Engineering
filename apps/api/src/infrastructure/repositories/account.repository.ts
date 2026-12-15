import type { UserRole } from "../../common/require-auth.js";

export interface Account {
  _id: string;
  fullName: string;
  email: string;
  role: UserRole;
  passwordHash: string;
  version: number;
  createdAt: Date;
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  version: number;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface AccountRepository {
  create(user: Account): Promise<boolean>;
  byEmail(email: string): Promise<Account | null>;
  byId(id: string): Promise<Account | null>;
  addSession(session: StoredSession): Promise<void>;
  session(hash: string): Promise<StoredSession | null>;
  revoke(hash: string, now: Date): Promise<void>;
  changePassword(user: Account, passwordHash: string, now: Date): Promise<boolean>;
}
