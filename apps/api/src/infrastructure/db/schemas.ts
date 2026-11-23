import { Schema, type Connection, type Model } from "mongoose";

/** GeoJSON Point, coordinates are [lng, lat]. */
export interface GeoPointDoc {
  type: "Point";
  coordinates: [number, number];
}

export interface RoomDoc {
  _id: string;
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
  fees: { electricity: number; water: number; internet: number; parking: number };
  depositMonths: number;
  pros: string;
  cons: string;
  noiseScore: number;
  trafficScore: number;
  host: { name: string; phone: string; zalo: string };
  source: { name: string; url: string };
  images: Array<{ url: string; order: number }>;
  status: string;
  trustScore: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SearchDoc {
  _id: string;
  userId?: string;
  query: string;
  parsed: {
    budget: number | null;
    district: string[];
    amenities: string[];
    roomType: string | null;
  };
  budget: number;
  importance: { budget: string; commute: string; quiet: string; traffic: string };
  destinations: Array<{ name: string; address: string; location: GeoPointDoc; priority: number }>;
  resultRoomIds: string[];
  createdAt: Date;
}

export interface CommuteCacheDoc {
  roomId: string;
  destinationKey: string;
  distanceKm: number;
  motorbikeMin: number;
  motorbikeKm: number;
  walkingMin: number;
  busMin: number;
  busRoute: string;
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
      _id: { type: String, required: true },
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
      fees: {
        electricity: Number,
        water: Number,
        internet: Number,
        parking: Number,
      },
      depositMonths: Number,
      pros: String,
      cons: String,
      noiseScore: { type: Number, min: 0, max: 10 },
      trafficScore: { type: Number, min: 0, max: 10 },
      host: { name: String, phone: String, zalo: String },
      source: { name: String, url: String },
      images: [{ url: String, order: Number, _id: false }],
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

export function createSearchSchema(): Schema<SearchDoc> {
  return new Schema<SearchDoc>(
    {
      _id: { type: String, required: true },
      userId: String,
      query: { type: String, required: true },
      parsed: {
        budget: { type: Number, default: null },
        district: [String],
        amenities: [String],
        roomType: { type: String, default: null },
      },
      budget: { type: Number, required: true },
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
      resultRoomIds: [String],
      createdAt: { type: Date, required: true },
    },
    { collection: "searches", versionKey: false },
  );
}

export function createCommuteCacheSchema(): Schema<CommuteCacheDoc> {
  const schema = new Schema<CommuteCacheDoc>(
    {
      roomId: { type: String, required: true },
      destinationKey: { type: String, required: true },
      distanceKm: Number,
      motorbikeMin: Number,
      motorbikeKm: Number,
      walkingMin: Number,
      busMin: Number,
      busRoute: String,
      metroMin: { type: Number, default: null },
      metroStation: { type: String, default: null },
      computedAt: { type: Date, required: true },
    },
    { collection: "commuteCache", versionKey: false },
  );
  schema.index({ roomId: 1, destinationKey: 1 }, { unique: true });
  return schema;
}

export interface Models {
  rooms: Model<RoomDoc>;
  searches: Model<SearchDoc>;
  commuteCache: Model<CommuteCacheDoc>;
}

/** Models are bound to one connection, so nothing is registered globally. */
export function createModels(connection: Connection): Models {
  return {
    rooms: connection.model<RoomDoc>("Room", createRoomSchema()),
    searches: connection.model<SearchDoc>("Search", createSearchSchema()),
    commuteCache: connection.model<CommuteCacheDoc>("CommuteCache", createCommuteCacheSchema()),
  };
}
