import { isObjectId, toObjectId } from "./mappers.js";
import type { AccountDoc, Models, SavedRoomDoc, SessionDoc } from "../../db/schemas.js";
import type {
  Account,
  AccountRepository,
  SavedRoom,
  StoredSession,
} from "../account.repository.js";

function toAccount(doc: AccountDoc | null): Account | null {
  return doc && { ...doc, _id: doc._id.toHexString() };
}

export class MongoAccounts implements AccountRepository {
  constructor(private models: Models) {}

  async create(user: Account) {
    try {
      await this.models.users.create({ ...user, _id: toObjectId(user._id) });
      return true;
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === 11000) return false;
      throw error;
    }
  }
  async byEmail(email: string) {
    return toAccount(await this.models.users.findOne({ email }).lean<AccountDoc>());
  }
  async byId(id: string) {
    return toAccount(await this.models.users.findById(id).lean<AccountDoc>());
  }
  async addSession(session: StoredSession) {
    await this.models.sessions.create({ ...session, userId: toObjectId(session.userId) });
  }
  async session(tokenHash: string) {
    const doc = await this.models.sessions.findOne({ tokenHash }).lean<SessionDoc>();
    return doc && { ...doc, userId: doc.userId.toHexString() };
  }
  async revoke(tokenHash: string, now: Date) {
    await this.models.sessions.updateOne(
      { tokenHash, revokedAt: null },
      { $set: { revokedAt: now } },
    );
  }
  async changePassword(user: Account, passwordHash: string, now: Date) {
    // The version check invalidates even concurrent logins made with the old password.
    const result = await this.models.users.updateOne(
      { _id: user._id, version: user.version },
      { $set: { passwordHash }, $inc: { version: 1 } },
    );
    if (!result.modifiedCount) return false;
    await this.models.sessions.updateMany(
      { userId: user._id, version: user.version, revokedAt: null },
      { $set: { revokedAt: now } },
    );
    return true;
  }

  async save(entry: SavedRoom) {
    const { userId, roomId } = entry;
    await this.models.savedRooms.updateOne(
      { userId, roomId },
      { $setOnInsert: entry },
      { upsert: true },
    );
  }
  async unsave(userId: string, roomId: string) {
    if (!isObjectId(roomId)) return;
    await this.models.savedRooms.deleteOne({ userId, roomId });
  }
  async saved(userId: string) {
    const docs = await this.models.savedRooms
      .find({ userId })
      .sort({ savedAt: -1 })
      .lean<SavedRoomDoc[]>();
    return docs.map((doc) => ({ userId, roomId: doc.roomId.toHexString(), savedAt: doc.savedAt }));
  }
}
