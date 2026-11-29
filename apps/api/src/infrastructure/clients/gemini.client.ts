import { z } from "zod";
import { ExternalServiceError, fetchJson, type FetchFn } from "../../common/http.js";

export interface GenerateOptions {
  /** Asks for a JSON answer that follows this JSON Schema. */
  jsonSchema?: Record<string, unknown>;
}

export interface GeminiClient {
  /** Returns the model's text answer. Throws ExternalServiceError on failure or an empty answer. */
  generateText(prompt: string, options?: GenerateOptions): Promise<string>;
}

const generateContentResponse = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })) }),
      }),
    )
    .default([]),
});

const modelListResponse = z.object({
  models: z
    .array(
      z.object({
        name: z.string(),
        supportedGenerationMethods: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  nextPageToken: z.string().optional(),
});

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/** Server trouble and dropped connections are worth one more try; timeouts and quota are not. */
const RETRYABLE = /HTTP (500|502|503|504)$|request failed$/;
const RETRY_DELAY_MS = 400;

export class HttpGeminiClient implements GeminiClient {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly timeoutMs: number,
    private readonly fetchFn: FetchFn = fetch,
    private readonly retryDelayMs: number = RETRY_DELAY_MS,
  ) {}

  async generateText(prompt: string, options: GenerateOptions = {}): Promise<string> {
    try {
      return await this.withRetry(() => this.request(prompt, options.jsonSchema));
    } catch (error) {
      // A model may reject the schema field. The prompt describes the shape too, and every
      // answer is validated, so ask once more for plain JSON.
      if (options.jsonSchema && error instanceof Error && error.message.endsWith("HTTP 400")) {
        return this.withRetry(() => this.request(prompt, null));
      }
      throw error;
    }
  }

  /** Names (without "models/") of the models that support generateContent. */
  async listGenerateContentModels(): Promise<string[]> {
    const names: string[] = [];
    let pageToken: string | undefined;
    do {
      const query = new URLSearchParams({ pageSize: "1000", ...(pageToken && { pageToken }) });
      const body = await fetchJson(
        "gemini",
        this.fetchFn,
        `${ENDPOINT}?${query.toString()}`,
        { headers: { "x-goog-api-key": this.apiKey } },
        this.timeoutMs,
      );
      const page = modelListResponse.parse(body);
      for (const model of page.models) {
        if (model.supportedGenerationMethods.includes("generateContent")) {
          names.push(model.name.replace(/^models\//, ""));
        }
      }
      pageToken = page.nextPageToken;
    } while (pageToken);
    return names;
  }

  private async withRetry<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      if (!(error instanceof ExternalServiceError) || !RETRYABLE.test(error.message)) throw error;
      await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs));
      return call();
    }
  }

  /** `jsonSchema`: a schema, null for JSON without a schema, undefined for plain text. */
  private async request(
    prompt: string,
    jsonSchema: Record<string, unknown> | null | undefined,
  ): Promise<string> {
    const body = await fetchJson(
      "gemini",
      this.fetchFn,
      `${ENDPOINT}/${encodeURIComponent(this.model)}:generateContent`,
      {
        method: "POST",
        // The key goes in a header so it never appears in a URL, a log line or an error message.
        headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            ...(jsonSchema !== undefined && { responseMimeType: "application/json" }),
            ...(jsonSchema && { responseJsonSchema: jsonSchema }),
          },
        }),
      },
      this.timeoutMs,
    );
    const parsed = generateContentResponse.safeParse(body);
    const text = parsed.success
      ? parsed.data.candidates[0]?.content.parts.map((part) => part.text ?? "").join("")
      : undefined;
    if (!text?.trim()) throw new ExternalServiceError("gemini", "empty answer");
    return text;
  }
}
