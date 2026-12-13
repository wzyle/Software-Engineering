import { RouterProvider } from "react-router-dom";
import { SavedRoomsProvider } from "./providers/SavedRoomsProvider";
import { ToastProvider } from "./providers/ToastProvider";
import { router } from "./router";

export function App() {
  return (
    <ToastProvider>
      {/* No login in this build: HM-47 passes the access token here. */}
      <SavedRoomsProvider token={null}>
        <RouterProvider router={router} />
      </SavedRoomsProvider>
    </ToastProvider>
  );
}
