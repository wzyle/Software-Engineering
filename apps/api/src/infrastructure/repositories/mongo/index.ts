import { MongoAccounts } from "./accounts.js";
import { newId } from "../../../common/ids.js";
import type { Room, RoomStatus } from "../../../domain/room.js";
import type { Search } from "../../../domain/search.js";
import type {
  CommuteCacheDoc,
  Models,
  RoomDoc,
  SavedRoomDoc,
  SearchDoc,
} from "../../db/schemas.js";
import type { CachedCommute, CommuteCacheRepository } from "../commute-cache.repository.js";
import type { Repositories } from "../index.js";
import type {
  ListingReport,
  ReportOutcome,
  ReportRepository,
  ReportRules,
} from "../report.repository.js";
import type { RemoveRoomResult, RoomRepository } from "../room.repository.js";
import type { SavedRoom, SavedRoomRepository } from "../saved-room.repository.js";
import type { SearchRepository } from "../search.repository.js";
import { MongoListingRepository } from "./listing.js";
import {
  cacheToDoc,
  docToCache,
  docToRoom,
  docToSearch,
  isObjectId,
  roomToDoc,
  searchToDoc,
  toObjectId,
} from "./mappers.js";

class MongoRoomRepository implements RoomRepository {
  constructor(private readonly model: Models["rooms"]) {}

  async findAll(filter?: { status?: RoomStatus }): Promise<Room[]> {
    const docs = await this.model
      .find(filter?.status ? { status: filter.status } : {})
      .lean<RoomDoc[]>()
      .exec();
    return docs.map(docToRoom);
  }

  async findById(id: string): Promise<Room | null> {
    if (!isObjectId(id)) return null;
    const doc = await this.model.findById(id).lean<RoomDoc>().exec();
    return doc ? docToRoom(doc) : null;
  }

  async findByIds(ids: readonly string[]): Promise<Room[]> {
    const docs = await this.model
      .find({ _id: { $in: ids.filter(isObjectId).map(toObjectId) } })
      .lean<RoomDoc[]>()
      .exec();
    const byId = new Map(docs.map((doc) => [doc._id.toHexString(), docToRoom(doc)]));
    return ids.flatMap((id) => {
      const room = byId.get(id);
      return room ? [room] : [];
    });
  }

  async findByProviderId(providerId: string): Promise<Room[]> {
    const docs = await this.model
      .find({ providerId, status: { $ne: "REMOVED" } })
      .sort({ createdAt: -1 })
      .lean<RoomDoc[]>()
      .exec();
    return docs.map(docToRoom);
  }

  async removeByProvider(
    id: string,
    providerId: string,
    now = new Date(),
  ): Promise<RemoveRoomResult> {
    if (!isObjectId(id)) return "not_found";
    const doc = await this.model
      .findOne({ _id: toObjectId(id), providerId })
      .lean<RoomDoc>()
      .exec();
    if (!doc) return "not_found";
    if (doc.status === "REMOVED") return "already_removed";
    await this.model
      .updateOne({ _id: doc._id, providerId }, { $set: { status: "REMOVED", updatedAt: now } })
      .exec();
    return "removed";
  }

  async upsertBySourceUrl(
    input: Omit<Room, "id"> & { id?: string },
  ): Promise<"inserted" | "updated"> {
    const id = input.id ?? newId();
    const doc = roomToDoc({ ...input, id });
    const { _id, status, trustScore, createdAt, providerId, ...scrapedFields } = doc;

    const result = await this.model
      .updateOne(
        { "source.url": input.source.url },
        {
          $set: scrapedFields,
          $setOnInsert: {
            _id,
            ...(providerId && { providerId }),
            status,
            trustScore,
            createdAt,
          },
        },
        { upsert: true },
      )
      .exec();

    return result.upsertedCount > 0 ? "inserted" : "updated";
  }
}

class MongoSearchRepository implements SearchRepository {
  constructor(private readonly model: Models["searches"]) {}

  async save(search: Search): Promise<void> {
    const doc = searchToDoc(search);
    await this.model.replaceOne({ _id: doc._id }, doc, { upsert: true }).exec();
  }

  async findById(id: string): Promise<Search | null> {
    if (!isObjectId(id)) return null;
    const doc = await this.model.findById(id).lean<SearchDoc>().exec();
    return doc ? docToSearch(doc) : null;
  }
}

class MongoCommuteCacheRepository implements CommuteCacheRepository {
  constructor(private readonly model: Models["commuteCache"]) {}

  async find(roomId: string, destinationKey: string): Promise<CachedCommute | null> {
    if (!isObjectId(roomId)) return null;
    const doc = await this.model
      .findOne({ roomId: toObjectId(roomId), destinationKey })
      .lean<CommuteCacheDoc>()
      .exec();
    return doc ? docToCache(doc) : null;
  }

  async save(entry: CachedCommute): Promise<void> {
    await this.model
      .replaceOne(
        { roomId: toObjectId(entry.roomId), destinationKey: entry.destinationKey },
        cacheToDoc(entry),
        { upsert: true },
      )
      .exec();
  }
}

class MongoSavedRoomRepository implements SavedRoomRepository {
  constructor(private readonly model: Models["savedRooms"]) {}

  async save({ userId, roomId, savedAt }: SavedRoom): Promise<void> {
    await this.model
      .updateOne(
        { userId, roomId: toObjectId(roomId) },
        { $setOnInsert: { savedAt } },
        { upsert: true },
      )
      .exec();
  }

  async remove(userId: string, roomId: string): Promise<void> {
    if (!isObjectId(roomId)) return;
    await this.model.deleteOne({ userId, roomId: toObjectId(roomId) }).exec();
  }

  async listByUser(userId: string): Promise<SavedRoom[]> {
    const docs = await this.model
      .find({ userId })
      .sort({ savedAt: -1 })
      .lean<SavedRoomDoc[]>()
      .exec();
    return docs.map((doc) => ({ userId, roomId: doc.roomId.toHexString(), savedAt: doc.savedAt }));
  }
}

/** Uses a transaction, so the server must be a replica set (Atlas is one). */
class MongoReportRepository implements ReportRepository {
  constructor(private readonly models: Models) {}

  async submit(report: ListingReport, rules: ReportRules): Promise<ReportOutcome> {
    const { listingReports, reportLocks, rooms } = this.models;
    const { userId } = report;
    const roomId = toObjectId(report.roomId);
    // Created outside the transaction: a concurrent first insert inside it would fail, not retry.
    await reportLocks
      .updateOne({ _id: userId }, { $setOnInsert: { seq: 0 } }, { upsert: true })
      .exec();
    const session = await listingReports.db.startSession();
    let outcome: ReportOutcome = "ACCEPTED";
    try {
      await session.withTransaction(async () => {
        // The trustScore update below writes this room, so a concurrent status change
        // makes the transaction retry and read the new status.
        const room = await rooms
          .findById(roomId, { status: 1 })
          .session(session)
          .lean<Pick<RoomDoc, "status">>()
          .exec();
        if (!room || room.status === "REMOVED") {
          outcome = "NOT_FOUND";
          return;
        }
        if (room.status === "RENTED") {
          outcome = "RENTED";
          return;
        }
        await reportLocks.updateOne({ _id: userId }, { $inc: { seq: 1 } }, { session }).exec();
        if (await listingReports.exists({ userId, roomId }).session(session).exec()) {
          outcome = "DUPLICATE";
          return;
        }
        const recent = await listingReports
          .countDocuments({ userId, createdAt: { $gt: rules.since } })
          .session(session)
          .exec();
        if (recent >= rules.max) {
          outcome = "LIMIT";
          return;
        }
        outcome = "ACCEPTED";
        const { id, reason, createdAt } = report;
        await listingReports.create([{ _id: toObjectId(id), userId, roomId, reason, createdAt }], {
          session,
        });
        await rooms
          .updateOne({ _id: roomId }, { $inc: { trustScore: -rules.penalty } }, { session })
          .exec();
      });
    } finally {
      await session.endSession();
    }
    return outcome;
  }
}

export function createMongoRepositories(models: Models): Repositories {
  return {
    accounts: new MongoAccounts(models),
    listings: new MongoListingRepository(models),
    rooms: new MongoRoomRepository(models.rooms),
    searches: new MongoSearchRepository(models.searches),
    commuteCache: new MongoCommuteCacheRepository(models.commuteCache),
    savedRooms: new MongoSavedRoomRepository(models.savedRooms),
    reports: new MongoReportRepository(models),
  };
}
