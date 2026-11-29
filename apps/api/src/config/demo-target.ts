/** Databases that may be used as the shared demo. `homie_test` is never one of them. */
export const DEMO_DB_NAMES = ["homie", "homie_demo", "homie_demo_preview"] as const;
export const DEFAULT_DEMO_DB_NAME = "homie";
export const PREVIEW_DB_NAME = "homie_demo_preview";

export type DemoTarget =
  { ok: true; dbName: string; uri: string } | { ok: false; dbName: string; reason: string };

const value = (env: NodeJS.ProcessEnv, name: string) => env[name]?.trim() || undefined;

/**
 * Which database and connection string the demo uses. The preview database reads
 * HOMIE_DEMO_PREVIEW_MONGODB_URI (or MONGODB_URI); the others read HOMIE_DEMO_MONGODB_URI for the
 * Atlas user homie_demo. The reason never contains a connection string.
 */
export function resolveDemoTarget(
  env: NodeJS.ProcessEnv,
  dbName: string = value(env, "HOMIE_DEMO_DB_NAME") ?? DEFAULT_DEMO_DB_NAME,
): DemoTarget {
  const fail = (reason: string): DemoTarget => ({ ok: false, dbName, reason });
  if (!DEMO_DB_NAMES.some((name) => name === dbName)) {
    return fail(`HOMIE_DEMO_DB_NAME must be one of ${DEMO_DB_NAMES.join(", ")}.`);
  }
  const preview = dbName === PREVIEW_DB_NAME;
  const variable = preview
    ? "HOMIE_DEMO_PREVIEW_MONGODB_URI (or MONGODB_URI)"
    : "HOMIE_DEMO_MONGODB_URI";
  const uri = preview
    ? (value(env, "HOMIE_DEMO_PREVIEW_MONGODB_URI") ?? value(env, "MONGODB_URI"))
    : value(env, "HOMIE_DEMO_MONGODB_URI");
  if (!uri) return fail(`Set ${variable} in apps/api/.env.`);
  if (/<[^>]*password[^>]*>/i.test(uri)) {
    return fail(`${variable} still contains the <password> placeholder.`);
  }
  if (!uri.startsWith("mongodb+srv://")) {
    return fail(`${variable} must be an Atlas connection string (mongodb+srv://, which uses TLS).`);
  }
  if (!preview && !uri.startsWith("mongodb+srv://homie_demo:")) {
    return fail(`${variable} must use the Atlas user homie_demo.`);
  }
  return { ok: true, dbName, uri };
}
