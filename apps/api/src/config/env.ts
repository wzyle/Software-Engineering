import { z } from "zod";
import type { CloudinaryConfig } from "../modules/listings/listing-photos.js";

export interface AppConfig {
  port: number;
  host: string;
  dataSource: "memory" | "mongo";
  mongoUri: string | undefined;
  mongoDbName: string;
  corsOrigins: string[];
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  geminiApiKey: string | undefined;
  geminiModel: string;
  geminiTimeoutMs: number;
  mapboxToken: string | undefined;
  cloudinary?: CloudinaryConfig;
  /** undefined when NOMINATIM_URL is "off" */
  nominatimUrl: string | undefined;
  overpassUrl: string | undefined;
  overpassFallbackUrl?: string;
  routingUrl: string | undefined;
  routingFootUrl: string | undefined;
  routingMinIntervalMs: number;
  externalTimeoutMs: number;
}

const schema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    HOST: z.string().min(1).default("127.0.0.1"),
    DATA_SOURCE: z.enum(["memory", "mongo"]).default("memory"),
    MONGODB_URI: z.string().min(1).optional(),
    MONGODB_DB_NAME: z.string().min(1).default("homie"),
    CORS_ORIGIN: z.string().default("http://localhost:5173,http://127.0.0.1:5173"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    GEMINI_API_KEY: z.string().min(1).optional(),
    GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
    GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(12000),
    MAPBOX_TOKEN: z.string().min(1).optional(),
    CLOUDINARY_CLOUD_NAME: z
      .string()
      .regex(/^[a-z0-9_-]+$/i)
      .optional(),
    CLOUDINARY_API_KEY: z.string().min(1).optional(),
    CLOUDINARY_API_SECRET: z.string().min(1).optional(),
    NOMINATIM_URL: z
      .union([z.literal("off"), z.url()])
      .default("https://nominatim.openstreetmap.org"),
    OVERPASS_URL: z
      .union([z.literal("off"), z.url()])
      .default("https://overpass-api.de/api/interpreter"),
    OVERPASS_FALLBACK_URL: z.union([z.literal("off"), z.url()]).optional(),
    ROUTING_URL: z.url().optional(),
    ROUTING_FOOT_URL: z.url().optional(),
    ROUTING_MIN_INTERVAL_MS: z.coerce.number().int().min(0).max(60000).default(1000),
    EXTERNAL_TIMEOUT_MS: z.coerce.number().int().min(100).max(30000).default(4000),
  })
  .refine((env) => env.DATA_SOURCE !== "mongo" || env.MONGODB_URI, {
    path: ["MONGODB_URI"],
    message: "is required when DATA_SOURCE=mongo",
  });

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

/** Treats empty strings (as in `KEY=` lines of a .env file) as "not set". */
function withoutEmptyValues(env: NodeJS.ProcessEnv): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    if (value !== undefined && value.trim() !== "") result[key] = value.trim();
  }
  return result;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = schema.safeParse(withoutEmptyValues(env));
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    throw new ConfigError(`Invalid environment configuration:\n${details}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    host: e.HOST,
    dataSource: e.DATA_SOURCE,
    mongoUri: e.MONGODB_URI,
    mongoDbName: e.MONGODB_DB_NAME,
    corsOrigins: e.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    logLevel: e.LOG_LEVEL,
    geminiApiKey: e.GEMINI_API_KEY,
    geminiModel: e.GEMINI_MODEL,
    geminiTimeoutMs: e.GEMINI_TIMEOUT_MS,
    mapboxToken: e.MAPBOX_TOKEN,
    ...(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET
      ? {
          cloudinary: {
            cloudName: e.CLOUDINARY_CLOUD_NAME,
            apiKey: e.CLOUDINARY_API_KEY,
            apiSecret: e.CLOUDINARY_API_SECRET,
          },
        }
      : {}),
    nominatimUrl: e.NOMINATIM_URL === "off" ? undefined : e.NOMINATIM_URL,
    overpassUrl: e.OVERPASS_URL === "off" ? undefined : e.OVERPASS_URL,
    // A custom primary may be private. Never forward its queries elsewhere by default.
    overpassFallbackUrl:
      e.OVERPASS_FALLBACK_URL === "off"
        ? undefined
        : (e.OVERPASS_FALLBACK_URL ??
          (e.OVERPASS_URL === "https://overpass-api.de/api/interpreter"
            ? "https://maps.vk.com/osm/tools/overpass/api/interpreter"
            : undefined)),
    routingUrl: e.ROUTING_URL,
    routingFootUrl: e.ROUTING_FOOT_URL,
    routingMinIntervalMs: e.ROUTING_MIN_INTERVAL_MS,
    externalTimeoutMs: e.EXTERNAL_TIMEOUT_MS,
  };
}
