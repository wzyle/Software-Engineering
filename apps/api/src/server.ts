import express from "express";

const host = "127.0.0.1";
const port = 3000;
const app = express();

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.listen(port, host).once("listening", () => {
  console.log(`Homie API listening at http://${host}:${port}`);
});
