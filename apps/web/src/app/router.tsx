import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { ComparePage } from "@/pages/ComparePage";
import { HomePage } from "@/pages/HomePage";
import { MyListingsPage } from "@/pages/MyListingsPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { RoomDetailsPage } from "@/pages/RoomDetailsPage";
import { SavedRoomsPage } from "@/pages/SavedRoomsPage";
import { SearchPage } from "@/pages/SearchPage";
import { ROUTES } from "./routes";

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: ROUTES.home, element: <HomePage /> },
      { path: ROUTES.search, element: <SearchPage /> },
      { path: "/phong/:id", element: <RoomDetailsPage /> },
      { path: ROUTES.compare, element: <ComparePage /> },
      { path: ROUTES.saved, element: <SavedRoomsPage /> },
      { path: ROUTES.myListings, element: <MyListingsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);