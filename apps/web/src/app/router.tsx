import { AccountPage } from "@/features/auth/AccountPages";
import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { EditListingRoute, SubmitListingRoute } from "@/features/listings/ListingRoutes";
import { ComparePage } from "@/pages/ComparePage";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { RoomDetailsPage } from "@/pages/RoomDetailsPage";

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
      { path: ROUTES.password, element: <AccountPage page="password" /> },
      { path: ROUTES.saved, element: <AccountPage page="saved" /> },
      { path: ROUTES.listings, element: <AccountPage page="listings" /> },
      { path: ROUTES.myListings, element: <AccountPage page="listings" /> },
      { path: ROUTES.submitListing, element: <SubmitListingRoute /> },
      { path: "/tin-cua-toi/:id/sua", element: <EditListingRoute /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
