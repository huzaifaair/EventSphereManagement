import { Orbit } from "lucide-react";
import { useEffect, useState } from "react";
import { subscribeApiActivity } from "../lib/api.js";

export function NetworkActivityLoader() {
  const [pending, setPending] = useState(0);
  useEffect(() => subscribeApiActivity(setPending), []);
  if (!pending) return null;
  return <div className="network-loader" role="status" aria-label="Synchronizing EventSphere data" aria-live="polite"><i /></div>;
}

export function RouteTransitionLoader({ active }) {
  if (!active) return null;
  return (
    <div className="route-loader" role="status" aria-live="polite" aria-busy="true">
      <div className="route-loader-mark" aria-hidden="true"><Orbit /><i /></div>
      <strong>Preparing your workspace</strong>
      <span>Loading the latest EventSphere data…</span>
    </div>
  );
}
