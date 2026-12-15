import type { Account, StoredSession } from "../repositories/account.repository.js";
import { Schema, type Connection, type Model, type Types } from "mongoose";
import type { Commute } from "../../domain/commute.js";
import type { Evaluation } from "../../domain/evaluation.js";

/** GeoJSON Point, coordinates are [lng, lat]. */
export interface GeoPointDoc {
  type: "Point";
  coordinates: [number, number];
}

export interface RoomDoc {
  _id: Types.ObjectId;
  providerId?: string;
  title: string;
  address: string;
  district: string;
  location: GeoPointDoc;
  price: number;
  area: number;
  dimensions: string;
  roomType: string;
  amenities: string[];
  rules?: string[];
  fees: {
    electricity: number | null;
    water: number | null;
    internet: number | null;
    parking: number | null;
  };
  depositMonths: number | null;
  pros: string;
  cons: string;
  noiseScore: number | null;
  trafficScore: number | null;
  host: { name: string; phone: string | null; zalo: string | null };
  source: { name: string; url: string };
  images: Array<{ url: string; order: number; publicId?: string }>;
  status: string;
  trustScore: number;
  createdAt: Date;
  updatedAt: Date;
}

interface SnapshotItemDoc {
  roomId: Types.ObjectId;
  commutes: Commute[];
  evaluation: Evaluation | null;
}

interface NearSnapshotItemDoc extends SnapshotItemDoc {
  overBudget: number;
  closerByMinutes: number;
}

interface PriceRangeDoc {
  min: number | null;
  max: number | null;
  minInclusive: boolean;
  maxInclusive: boolean;
}

export interface SearchDoc {
  _id: Types.ObjectId;
  userId?: string;
  query: string | null;
  parsed: {
    budget: number | null;
    priceRange?: PriceRangeDoc | null;
    district: string[];
    amenities: string[];
    roomType: string | null;
    minArea?: number | null;
    destinations?: Array<{ name: string; lat: number; lng: number }>;
  };
  budget: number | null;
  priceRange?: PriceRangeDoc | null;
  importance: { budget: string; commute: string; quiet: string; traffic: string };
  destinations: Array<{ name: string; address: string; location: GeoPointDoc; priority: number }>;
  analyzed: boolean;
  filters: {
    districts: string[];
    minArea: number | null;
    amenities: string[];
    roomType: string | null;
  };
  results: SnapshotItemDoc[];
  nearMatches: NearSnapshotItemDoc[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CommuteCacheDoc {
  roomId: Types.ObjectId;
  destinationKey: string;
  distanceKm: number;
  motorbikeMin: number;
  motorbikeKm: number;
  walkingMin: number;
  busMin: number | null;
  busRoute: string | null;
  metroMin: number | null;
  metroStation: string | null;
  computedAt: Date;
}

const pointSchema = new Schema<GeoPointDoc>(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

export function createRoomSchema(): Schema<RoomDoc> {
  const schema = new Schema<RoomDoc>(
    {
      _id: { type: Schema.Types.ObjectId, required: true },
      providerId: String,
      title: { type: String, required: true },
      address: { type: String, required: true },
      district: { type: String, required: true },
      location: { type: pointSchema, required: true },
      price: { type: Number, required: true },
      area: { type: Number, required: true },
      dimensions: String,
      roomType: { type: String, required: true },
      amenities: [String],
      rules: { type: [String], default: undefined },
      fees: {
        electricity: { type: Number, default: null },
        water: { type: Number, default: null },
        internet: { type: Number, default: null },
        parking: { type: Number, default: null },
      },
      depositMonths: { type: Number, default: null },
      pros: String,
      cons: String,
      noiseScore: { type: Number, min: 0, max: 10, default: null },
      trafficScore: { type: Number, min: 0, max: 10, default: null },
      host: {
        name: String,
        phone: { type: String, default: null },
        zalo: { type: String, default: null },
      },
      source: { name: String, url: String },
      images: [{ url: String, order: Number, publicId: String, _id: false }],
      status: { type: String, enum: ["AVAILABLE", "RENTED", "REMOVED"], required: true },
      trustScore: Number,
      createdAt: { type: Date, required: true },
      updatedAt: { type: Date, required: true },
    },
    { collection: "rooms", versionKey: false },
  );
  schema.index({ location: "2dsphere" });
  schema.index({ status: 1, price: 1 });
  return schema;
}

const snapshotItem = {
  roomId: { type: Schema.Types.ObjectId, required: true },
  commutes: { type: Schema.Types.Mixed, default: [] },
  evaluation: { type: Schema.Types.Mixed, default: null },
};

const isRentBound = (value: number | null) => value === null || Number.isSafeInteger(value);

const priceRangeSchema = new Schema<PriceRangeDoc>(
  {
    min: { type: Number, min: 1, validate: isRentBound, default: null },
    max: { type: Number, min: 1, validate: isRentBound, default: null },
    minInclusive: { type: Boolean, required: true },
    maxInclusive: { type: Boolean, required: true },
  },
  { _id: false },
);

export function createSearchSchema(): Schema<SearchDoc> {
  return new Schema<SearchDoc>(
    {
      _id: { type: Schema.Types.ObjectId, required: true },
      userId: String,
      query: { type: String, default: null },
      parsed: {
        budget: { type: Number, default: null },
        priceRange: priceRangeSchema,
        district: [String],
        amenities: [String],
        roomType: { type: String, default: null },
        minArea: { type: Number, default: null },
        destinations: [{ name: String, lat: Number, lng: Number, _id: false }],
      },
      budget: { type: Number, default: null },
      priceRange: priceRangeSchema,
      importance: {
        budget: String,
        commute: String,
        quiet: String,
        traffic: String,
      },
      destinations: [
        {
          name: String,
          address: String,
          location: pointSchema,
          priority: Number,
          _id: false,
        },
      ],
      analyzed: { type: Boolean, default: false },
      filters: {
        districts: [String],
        minArea: { type: Number, default: null },
        amenities: [String],
        roomType: { type: String, default: null },
      },
      results: [{ ...snapshotItem, _id: false }],
      nearMatches: [
        {
          ...snapshotItem,
          overBudget: Number,
          closerByMinutes: Number,
          _id: false,
        },
      ],
      createdAt: { type: Date, required: true },
      updatedAt: { type: Date, required: true },
    },
    { collection: "searches", versionKey: false, minimize: false },
  );
}

export function createCommuteCacheSchema(): Schema<CommuteCacheDoc> {
  const schema = new Schema<CommuteCacheDoc>(
    {
      roomId: { type: Schema.Types.ObjectId, required: true },
      destinationKey: { type: String, required: true },
      distanceKm: Number,
      motorbikeMin: Number,
      motorbikeKm: Number,
      walkingMin: Number,
      busMin: { type: Number, default: null },
      busRoute: { type: String, default: null },
      metroMin: { type: Number, default: null },
      metroStation: { type: String, default: null },
      computedAt: { type: Date, required: true },
    },
    { collection: "commuteCache", versionKey: false },
  );
  schema.index({ roomId: 1, destinationKey: 1 }, { unique: true });
  return schema;
}

export type AccountDoc = Omit<Account, "_id"> & { _id: Types.ObjectId };
export type SessionDoc = Omit<StoredSession, "userId"> & { userId: Types.ObjectId };

const userSchema = new Schema<AccountDoc>(
  {
    _id: { type: Schema.Types.ObjectId, required: true },
    email: { type: String, required: true, unique: true },
    fullName: { type: String, required: true },
    role: { type: String, enum: ["ROOM_SEEKER", "LISTING_PROVIDER"], required: true },
    passwordHash: { type: String, required: true },
    version: { type: Number, required: true },
    createdAt: { type: Date, required: true },
  },
  { collection: "users", versionKey: false },
);

const sessionSchema = new Schema<SessionDoc>(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    version: { type: Number, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
    revokedAt: { type: Date, default: null },
  },
  { collection: "sessions", versionKey: false },
);

export interface SavedRoomDoc {
  userId: string;
  roomId: Types.ObjectId;
  savedAt: Date;
}

export function createSavedRoomSchema(): Schema<SavedRoomDoc> {
  const schema = new Schema<SavedRoomDoc>(
    {
      userId: { type: String, required: true },
      roomId: { type: Schema.Types.ObjectId, required: true },
      savedAt: { type: Date, required: true },
    },
    { collection: "savedRooms", versionKey: false },
  );
  schema.index({ userId: 1, roomId: 1 }, { unique: true });
  return schema;
}

export interface ListingReportDoc {
  _id: Types.ObjectId;
  userId: string;
  roomId: Types.ObjectId;
  reason: string;
  createdAt: Date;
}

/** One document per reporting user. Writing it makes concurrent report transactions conflict. */
export interface ReportLockDoc {
  _id: string;
  seq: number;
}

export function createListingReportSchema(): Schema<ListingReportDoc> {
  const schema = new Schema<ListingReportDoc>(
    {
      _id: { type: Schema.Types.ObjectId, required: true },
      userId: { type: String, required: true },
      roomId: { type: Schema.Types.ObjectId, required: true },
      reason: { type: String, required: true },
      createdAt: { type: Date, required: true },
    },
    { collection: "listingReports", versionKey: false },
  );
  schema.index({ userId: 1, roomId: 1 }, { unique: true });
  schema.index({ userId: 1, createdAt: 1 });
  return schema;
}

export function createReportLockSchema(): Schema<ReportLockDoc> {
  return new Schema<ReportLockDoc>(
    { _id: { type: String, required: true }, seq: { type: Number, required: true } },
    { collection: "reportLocks", versionKey: false },
  );
}

export interface Models {
  users: Model<AccountDoc>;
  sessions: Model<SessionDoc>;
  uploads: Model<UploadDoc>;
  rooms: Model<RoomDoc>;
  searches: Model<SearchDoc>;
  commuteCache: Model<CommuteCacheDoc>;
  savedRooms: Model<SavedRoomDoc>;
  listingReports: Model<ListingReportDoc>;
  reportLocks: Model<ReportLockDoc>;
}

/** Models are bound to one connection, so nothing is registered globally. */
export function createModels(connection: Connection): Models {
  return {
    users: connection.model("User", userSchema),
    sessions: connection.model("Session", sessionSchema),
    uploads: connection.model<UploadDoc>("Upload", createUploadSchema()),
    rooms: connection.model<RoomDoc>("Room", createRoomSchema()),
    searches: connection.model<SearchDoc>("Search", createSearchSchema()),
    commuteCache: connection.model<CommuteCacheDoc>("CommuteCache", createCommuteCacheSchema()),
    savedRooms: connection.model<SavedRoomDoc>("SavedRoom", createSavedRoomSchema()),
    listingReports: connection.model<ListingReportDoc>(
      "ListingReport",
      createListingReportSchema(),
    ),
    reportLocks: connection.model<ReportLockDoc>("ReportLock", createReportLockSchema()),
  };
}

export interface UploadDoc {
  userId: string;
  publicId: string;
  url: string;
  createdAt: Date;
  expiresAt?: Date;
}

export function createUploadSchema(): Schema<UploadDoc> {
  const schema = new Schema<UploadDoc>(
    {
      userId: { type: String, required: true },
      publicId: { type: String, required: true },
      url: { type: String, required: true },
      createdAt: { type: Date, required: true },
      expiresAt: Date,
    },
    { collection: "uploads", versionKey: false },
  );
  schema.index({ publicId: 1 }, { unique: true });
  schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return schema;
}
