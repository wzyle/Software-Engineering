import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const healthMessage = {
  checking: "Đang kiểm tra kết nối API…",
  connected: "Đã kết nối với API.",
  unavailable: "Chưa kết nối được với API. Hãy chạy backend rồi tải lại trang.",
};

function App() {
  const [health, setHealth] = useState<keyof typeof healthMessage>("checking");

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch("/health", { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`GET /health returned ${response.status}`);
        }

        const payload: unknown = await response.json();
        if (
          typeof payload !== "object" ||
          payload === null ||
          !("status" in payload) ||
          payload.status !== "ok"
        ) {
          throw new Error("Unexpected /health response");
        }

        setHealth("connected");
      } catch {
        if (!controller.signal.aborted) {
          setHealth("unavailable");
        }
      }
    }

    void checkHealth();
    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>Homie PA4</h1>
      <p role="status" data-state={health}>{healthMessage[health]}</p>
    </main>
  );
}

const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing application root");
}

createRoot(root).render(<App />);
