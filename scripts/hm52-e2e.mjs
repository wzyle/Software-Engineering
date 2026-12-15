// Run the existing PA5 coverage suite with an offline Overpass fixture.
// The HTTP boundary stays real, including query parsing and distance filtering.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
const server = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const match = new URLSearchParams(body).get("data")?.match(/around:1000,([\d.-]+),([\d.-]+)/);
  if (!match) {
    res.writeHead(400).end();
    return;
  }
  const lat = Number(match[1]),
    lon = Number(match[2]);
  const elements = [
    { shop: "supermarket" },
    { leisure: "fitness_centre" },
    { amenity: "restaurant" },
    { amenity: "cafe" },
    { amenity: "gym" },
    { amenity: "library" },
  ].map((tags, index) => ({
    type: "node",
    id: index + 1,
    lat: lat + (index === 4 ? 0.02 : index / 10000),
    lon,
    tags: { ...tags, name: "Example " + index },
  }));
  res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ elements }));
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const child = spawn(process.execPath, ["scripts/e2e-cov.mjs"], {
    stdio: "inherit",
    env: {
      ...process.env,
      DATA_SOURCE: "memory",
      GEMINI_API_KEY: "",
      OVERPASS_URL: "http://127.0.0.1:" + server.address().port,
    },
  });
  const [code] = await once(child, "exit");
  process.exitCode = code ?? 1;
} finally {
  server.close();
}
