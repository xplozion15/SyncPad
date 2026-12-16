import { createBrowserRouter } from "react-router";
import { SignInPage } from "../pages/SignInPage";
import { SignUpPage } from "../pages/SignUpPage";
import { HomePage } from "../pages/HomePage";
import { AppLayout } from "../components/AppLayout";
import { RoomPage } from "../pages/RoomPage";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [{ index: true, element: <HomePage /> }, { path: "room/:roomId", element: <RoomPage /> }],
  },
  { path: "/sign-in", element: <SignInPage /> },
  { path: "/sign-up", element: <SignUpPage /> },
]);

export { router };
