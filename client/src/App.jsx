import { Home } from "./pages/Home.jsx";
import { AuthPage } from "./pages/Auth.jsx";
import { Dashboard } from "./pages/Dashboard.jsx";
import { EventDetails } from "./pages/EventDetails.jsx";
import { NetworkActivityLoader, RouteTransitionLoader } from "./components/GlobalLoaders.jsx";
import { Navigate, useRouter } from "./lib/router.jsx";

export function App() {
  const { pathname, transitioning } = useRouter();
  let page;
  if (pathname === "/") page = <Home />;
  else if (pathname === "/login") page = <AuthPage mode="login" />;
  else if (pathname === "/register") page = <AuthPage mode="register" />;
  else if (pathname === "/dashboard") page = <Dashboard />;
  else if (/^\/events\/[^/]+$/.test(pathname)) page = <EventDetails />;
  else page = <Navigate to="/" replace />;
  return <><NetworkActivityLoader /><RouteTransitionLoader active={transitioning} />{page}</>;
}
