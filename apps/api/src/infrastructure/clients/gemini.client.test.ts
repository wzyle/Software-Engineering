import { describe, expect, it, vi } from "vitest";
import type { FetchFn } from "../../common/http.js";
import { HttpGeminiClient } from "./gemini.client.js";

const ok = (text: string) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }));
const status = (code: number) => new Response("{}", { status: code });

function client(...answers: Array<Response | Error>) {
  const fetchFn = vi.fn<FetchFn>();
  for (const answer of answers) {
    if (answer instanceof Error) fetchFn.mockRejectedValueOnce(answer);
    else fetchFn.mockResolvedValueOnce(answer);
  }
  return { fetchFn, gemini: new HttpGeminiClient("test-key", "test-model", 1000, fetchFn, 0) };
}

const sentConfig = (fetchFn: ReturnType<typeof client>["fetchFn"], call: number) =>
  JSON.parse(String(fetchFn.mock.calls[call]?.[1]?.body)).generationConfig;

describe("HttpGeminiClient", () => {
  it("asks for JSON with the schema, keeping the key out of the URL", async () => {
    const { fetchFn, gemini } = client(ok("{}"));
    await gemini.generateText("p", { jsonSchema: { type: "object" } });
    expect(String(fetchFn.mock.calls[0]?.[0])).not.toContain("test-key");
    expect(sentConfig(fetchFn, 0)).toMatchObject({
      responseMimeType: "application/json",
      responseJsonSchema: { type: "object" },
    });
  });

  it("retries once after a server error or a dropped connection", async () => {
    for (const first of [status(503), new TypeError("socket closed")]) {
      const { fetchFn, gemini } = client(first, ok("xong"));
      await expect(gemini.generateText("p")).resolves.toBe("xong");
      expect(fetchFn).toHaveBeenCalledTimes(2);
    }
  });

  it("gives up after the second failure", async () => {
    const { fetchFn, gemini } = client(status(500), status(500));
    await expect(gemini.generateText("p")).rejects.toThrow("HTTP 500");
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("does not retry a timeout or an exhausted quota", async () => {
    const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" });
    for (const [answer, message] of [
      [timeout, "timed out"],
      [status(429), "HTTP 429"],
    ] as const) {
      const { fetchFn, gemini } = client(answer);
      await expect(gemini.generateText("p")).rejects.toThrow(message);
      expect(fetchFn).toHaveBeenCalledTimes(1);
    }
  });

  it("asks again without the schema when the model rejects it", async () => {
    const { fetchFn, gemini } = client(status(400), ok("{}"));
    await gemini.generateText("p", { jsonSchema: { type: "object" } });
    expect(sentConfig(fetchFn, 1)).not.toHaveProperty("responseJsonSchema");
    expect(sentConfig(fetchFn, 1)).toHaveProperty("responseMimeType");
  });

  it("lists only the models that support generateContent, across pages", async () => {
    const page = (models: object[], nextPageToken?: string) =>
      new Response(JSON.stringify({ models, nextPageToken }));
    const generate = ["generateContent"];
    const { gemini } = client(
      page([{ name: "models/a-flash", supportedGenerationMethods: generate }], "next"),
      page([
        { name: "models/embed", supportedGenerationMethods: ["embedContent"] },
        { name: "models/b-flash", supportedGenerationMethods: generate },
      ]),
    );
    await expect(gemini.listGenerateContentModels()).resolves.toEqual(["a-flash", "b-flash"]);
  });
});
