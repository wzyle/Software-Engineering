import { RouterProvider } from "react-router-dom";

import { ToastProvider } from "./providers/ToastProvider";
import { router } from "./router";

export function App() {
  return (
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  );
}
