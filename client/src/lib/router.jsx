import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

const RouterContext = createContext(null);
const currentLocation = () => `${window.location.pathname}${window.location.search}${window.location.hash}`;
const scrollToCurrentHash = () => {
  const hash = window.location.hash.slice(1);
  if (!hash) return;
  const target = document.getElementById(decodeURIComponent(hash));
  target?.scrollIntoView({ behavior: "smooth", block: "start" });
};

export function RouterProvider({ children }) {
  const [location, setLocation] = useState(currentLocation);
  const [transitioning, setTransitioning] = useState(false);
  const transitionTimer = useRef(null);
  const beginTransition = () => {
    setTransitioning(true);
    window.clearTimeout(transitionTimer.current);
    transitionTimer.current = window.setTimeout(() => setTransitioning(false), 900);
  };
  useEffect(() => {
    const update = () => { beginTransition(); setLocation(currentLocation()); };
    window.addEventListener("popstate", update);
    return () => {
      window.removeEventListener("popstate", update);
      window.clearTimeout(transitionTimer.current);
    };
  }, []);
  useEffect(() => {
    if (!window.location.hash) return;
    const frame = window.requestAnimationFrame(scrollToCurrentHash);
    return () => window.cancelAnimationFrame(frame);
  }, [location]);
  const navigate = (to, options = {}) => {
    const locationChanged = to !== currentLocation();
    if (locationChanged) beginTransition();
    window.history[options.replace ? "replaceState" : "pushState"]({}, "", to);
    setLocation(currentLocation());
    if (to.includes("#")) {
      if (!locationChanged) window.requestAnimationFrame(scrollToCurrentHash);
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };
  const value = useMemo(() => ({ location, pathname: window.location.pathname, navigate, transitioning }), [location, transitioning]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter() {
  return useContext(RouterContext);
}

export function useNavigate() {
  return useRouter().navigate;
}

export function Link({ to, children, onClick, ...props }) {
  const { navigate } = useRouter();
  return <a href={to} {...props} onClick={(event) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  }}>{children}</a>;
}

export function NavLink({ to, children, className = "", ...props }) {
  const { pathname } = useRouter();
  const target = to.split(/[?#]/)[0] || "/";
  const hashIndex = to.indexOf("#");
  const targetHash = hashIndex >= 0 ? to.slice(hashIndex) : "";
  const active = pathname === target && (!targetHash || window.location.hash === targetHash);
  return <Link to={to} className={`${className}${active ? " active" : ""}`.trim()} {...props}>{children}</Link>;
}

export function Navigate({ to, replace = false }) {
  const navigate = useNavigate();
  useEffect(() => { navigate(to, { replace }); }, [to, replace]);
  return null;
}

export function useParams() {
  const { pathname } = useRouter();
  const eventMatch = pathname.match(/^\/events\/([^/]+)$/);
  return eventMatch ? { id: decodeURIComponent(eventMatch[1]) } : {};
}
