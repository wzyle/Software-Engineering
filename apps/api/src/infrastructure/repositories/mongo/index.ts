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
import type { RoomRepository } from "../room.repository.js";
import type { SavedRoom, SavedRoomRepository } from "../saved-room.repository.js";
import type { SearchRepository } from "../search.repository.js";
import {
  cacheToDoc,
  docToCache,
  docToRoom,
  docToSearch,
  isObjectId,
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

export function createMongoRepositories(models: Models): Repositories {
  return {
    rooms: new MongoRoomRepository(models.rooms),
    searches: new MongoSearchRepository(models.searches),
    commuteCache: new MongoCommuteCacheRepository(models.commuteCache),
    savedRooms: new MongoSavedRoomRepository(models.savedRooms),
  };
}
