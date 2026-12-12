import type {
  Account,
  AccountRepository,
  SavedRoom,
  StoredSession,
} from "../account.repository.js";

export class MemoryAccounts implements AccountRepository {
  private users = new Map<string, Account>();
  private sessions = new Map<string, StoredSession>();
  private favorites = new Map<string, SavedRoom>();

  async create(user: Account) {
    if (this.findEmail(user.email)) return false;
    this.users.set(user._id, user);
    return true;
  }

  private findEmail(email: string) {
    return [...this.users.values()].find((user) => user.email === email) ?? null;
  }

  async byEmail(email: string) {
    return this.findEmail(email);
  }
  async byId(id: string) {
    return this.users.get(id) ?? null;
  }

  async addSession(session: StoredSession) {
    this.sessions.set(session.tokenHash, session);
  }
  async session(hash: string) {
    return this.sessions.get(hash) ?? null;
  }
  async revoke(hash: string, now: Date) {
    const session = this.sessions.get(hash);
    if (session) session.revokedAt = now;
  }
  async changePassword(user: Account, passwordHash: string, now: Date) {
    if (this.users.get(user._id)?.version !== user.version) return false;
    this.users.set(user._id, { ...user, passwordHash, version: user.version + 1 });
    for (const session of this.sessions.values()) {
      if (session.userId === user._id && !session.revokedAt) session.revokedAt = now;
    }
    return true;
  }

  async save(entry: SavedRoom) {
    const key = entry.userId + ":" + entry.roomId;
    if (!this.favorites.has(key)) this.favorites.set(key, entry);
  }
  async unsave(userId: string, roomId: string) {
    this.favorites.delete(userId + ":" + roomId);
  }
  async saved(userId: string) {
    return [...this.favorites.values()]
      .filter((entry) => entry.userId === userId)
      .sort((a, b) => b.savedAt.getTime() - a.savedAt.getTime());
  }
}
