/**
 * `npm run gemini:models -w @homie/api`: lists the Flash models your key can use for
 * generateContent and checks which of them answer the search prompt with valid JSON.
 */
import { loadConfig } from "../config/env.js";
import { HttpGeminiClient } from "../infrastructure/clients/gemini.client.js";
import { buildQueryPrompt, QUERY_JSON_SCHEMA } from "../modules/nlp/gemini-parser.js";

const NOT_TEXT = /preview|exp|image|tts|audio|live|embedding|robotics|computer/i;
const MAX_PROBES = 6;
const SAMPLE = "phòng từ 3 đến 5 triệu gần ĐH Bách Khoa";

async function main(): Promise<void> {
  const config = loadConfig();
  if (!config.geminiApiKey) {
    console.error("Set GEMINI_API_KEY in apps/api/.env first.");
    process.exit(1);
  }
  const client = (model: string) =>
    new HttpGeminiClient(config.geminiApiKey as string, model, config.geminiTimeoutMs);

  const all = await client(config.geminiModel).listGenerateContentModels();
  const flash = all.filter((name) => name.includes("flash") && !NOT_TEXT.test(name));
  // Newest first, "lite" before the full model of the same version.
  flash.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  console.log(`Flash text models with generateContent (${flash.length}):`);
  for (const name of flash) console.log(`  ${name}`);

  const configured = config.geminiModel;
  console.log(
    `\nGEMINI_MODEL=${configured}: ${all.includes(configured) ? "listed" : "NOT listed"}`,
  );

  const candidates = [...new Set([...(all.includes(configured) ? [configured] : []), ...flash])];
  console.log(`\nJSON check on up to ${MAX_PROBES} models:`);
  for (const model of candidates.slice(0, MAX_PROBES)) {
    const started = performance.now();
    try {
      const text = await client(model).generateText(buildQueryPrompt(SAMPLE), {
        jsonSchema: QUERY_JSON_SCHEMA,
      });
      const answer = JSON.parse(text) as { minPrice?: number; maxPrice?: number };
      const right = answer.minPrice === 3_000_000 && answer.maxPrice === 5_000_000;
      const ms = Math.round(performance.now() - started);
      console.log(`  ${model}: JSON ok, prices ${right ? "right" : "WRONG"}, ${ms} ms`);
    } catch (error) {
      console.log(`  ${model}: failed (${error instanceof Error ? error.message : String(error)})`);
    }
  }
  console.log("\nPut the chosen name in GEMINI_MODEL in apps/api/.env.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
