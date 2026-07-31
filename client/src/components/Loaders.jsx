import { Orbit } from "lucide-react";

export function InlineLoader({ label = "Working" }) {
  return (
    <span className="inline-loader" role="status" aria-live="polite">
      <i aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function PageLoader({ label = "Opening EventSphere", detail = "Synchronizing the latest event data…" }) {
  return (
    <section className="app-loader" role="status" aria-live="polite" aria-busy="true">
      <div className="loader-orbit" aria-hidden="true">
        <span><Orbit /></span>
        <i />
      </div>
      <strong>{label}</strong>
      <p>{detail}</p>
      <div className="loader-progress" aria-hidden="true"><i /></div>
    </section>
  );
}

function Skeleton({ className = "" }) {
  return <span className={`skeleton ${className}`.trim()} aria-hidden="true" />;
}

export function EventGridSkeleton({ count = 3 }) {
  return (
    <div className="event-grid skeleton-grid" role="status" aria-label="Loading upcoming expos" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <article className="event-card skeleton-card" key={index}>
          <Skeleton className="skeleton-art" />
          <div className="event-card-body">
            <div className="skeleton-row"><Skeleton className="skeleton-short" /><Skeleton className="skeleton-short" /></div>
            <Skeleton className="skeleton-title" />
            <Skeleton className="skeleton-line" />
            <Skeleton className="skeleton-line skeleton-line-small" />
            <Skeleton className="skeleton-action" />
          </div>
        </article>
      ))}
    </div>
  );
}

export function DashboardSkeleton({ role = "workspace" }) {
  return (
    <div className="dashboard-loading" role="status" aria-label={`Loading ${role} data`} aria-busy="true">
      <div className="metric-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <article className="metric-card skeleton-card" key={index}>
            <div><Skeleton className="skeleton-short" /><Skeleton className="skeleton-metric" /><Skeleton className="skeleton-short" /></div>
          </article>
        ))}
      </div>
      <div className="dashboard-grid">
        <article className="panel">
          <Skeleton className="skeleton-short" /><Skeleton className="skeleton-title" />
          {Array.from({ length: 4 }, (_, index) => <Skeleton className="skeleton-panel-row" key={index} />)}
        </article>
        <article className="panel">
          <Skeleton className="skeleton-short" /><Skeleton className="skeleton-title" />
          {Array.from({ length: 3 }, (_, index) => <Skeleton className="skeleton-panel-row" key={index} />)}
        </article>
      </div>
    </div>
  );
}

export function EventDetailsLoader() {
  return (
    <div className="event-detail-loader" role="status" aria-label="Loading expo details" aria-busy="true">
      <section className="event-hero loader-hero">
        <div className="event-hero-content">
          <Skeleton className="skeleton-short" />
          <Skeleton className="skeleton-hero-title" />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line skeleton-line-small" />
          <div className="skeleton-row"><Skeleton className="skeleton-chip" /><Skeleton className="skeleton-chip" /></div>
        </div>
        <div className="event-hero-art"><div className="loader-orbit loader-orbit-large"><span><Orbit /></span><i /></div></div>
      </section>
      <section className="event-content">
        <Skeleton className="skeleton-short" /><Skeleton className="skeleton-title" />
        {Array.from({ length: 3 }, (_, index) => <Skeleton className="skeleton-session" key={index} />)}
      </section>
    </div>
  );
}
