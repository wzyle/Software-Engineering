import { z } from "zod";
import { ExternalServiceError, fetchJson, type FetchFn } from "../../common/http.js";

export interface GeminiClient {
  /** Returns the model's text answer. Throws ExternalServiceError on failure or an empty answer. */
  generateText(prompt: string): Promise<string>;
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

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

export class HttpGeminiClient implements GeminiClient {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly timeoutMs: number,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  async generateText(prompt: string): Promise<string> {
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
          generationConfig: { temperature: 0.2 },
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
