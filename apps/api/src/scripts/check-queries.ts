/**
 * `npm run check:queries -w @homie/api`: runs the agreed sentences through the configured parser
 * and says for each one which path answered (Gemini or the rule-based fallback), how long it took
 * and whether the result is the expected one. `--rules` forces the rule-based parser.
 */
import { createLogger } from "../common/logger.js";
import { loadConfig } from "../config/env.js";
import type { ParsedQuery } from "../domain/search.js";
import { createClients } from "../infrastructure/clients/index.js";
import { GeminiQueryParser } from "../modules/nlp/gemini-parser.js";
import { QUERY_CASES, type QueryCase } from "../modules/nlp/query-cases.js";
import type { QueryParser } from "../modules/nlp/query-parser.js";
import { parseQueryByRules, RuleBasedQueryParser } from "../modules/nlp/rule-based-parser.js";

const summarize = (parsed: ParsedQuery): QueryCase["expected"] => ({
  min: parsed.priceRange?.min ?? null,
  max: parsed.budget,
  district: parsed.district,
  amenities: parsed.amenities,
  roomType: parsed.roomType,
  minArea: parsed.minArea ?? null,
  destinations: (parsed.destinations ?? []).map((d) => d.name),
});

async function main(): Promise<void> {
  const config = loadConfig();
  const gemini = process.argv.includes("--rules") ? undefined : createClients(config).gemini;
  let fellBack = false;
  const fallback: QueryParser = {
    parse: async (query) => {
      fellBack = true;
      return new RuleBasedQueryParser().parse(query);
    },
  };
  const parser: QueryParser = gemini
    ? new GeminiQueryParser(gemini, fallback, createLogger("warn"))
    : new RuleBasedQueryParser();
  console.log(gemini ? `Parser: Gemini (${config.geminiModel})` : "Parser: rule-based only");

  let failures = 0;
  for (const { query, expected } of QUERY_CASES) {
    fellBack = false;
    const started = performance.now();
    const actual = summarize(await parser.parse(query));
    const ms = Math.round(performance.now() - started);
    const path = gemini && !fellBack ? "gemini" : "rules";
    const same = JSON.stringify(actual) === JSON.stringify(expected);
    const wrongPath = Boolean(gemini) && fellBack;
    if (!same || wrongPath) failures++;
    console.log(`${same && !wrongPath ? "PASS" : "FAIL"} [${path}, ${ms} ms] ${query}`);
    if (!same) {
      console.log(`  expected ${JSON.stringify(expected)}`);
      console.log(`  actual   ${JSON.stringify(actual)}`);
    }
  }

  const nonsense = await parser.parse("asdfgh qwerty");
  const empty =
    JSON.stringify(summarize(nonsense)) === JSON.stringify(summarize(parseQueryByRules("")));
  if (!empty) failures++;
  console.log(`${empty ? "PASS" : "FAIL"} asdfgh qwerty -> nothing understood (API answers 422)`);

  console.log(failures === 0 ? "All sentences pass." : `${failures} sentence(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
