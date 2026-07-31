import { ArrowLeft, Bookmark, Building2, CalendarCheck, MapPin, MessageSquare, Search, Send, Ticket, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Layout } from "../components/Layout.jsx";
import { ExpoFloor } from "../components/ExpoFloor.jsx";
import { EventDetailsLoader, InlineLoader } from "../components/Loaders.jsx";
import { Toast } from "../components/Toast.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useRealtime } from "../hooks/useRealtime.js";
import { api } from "../lib/api.js";
import { keepLoaderVisible } from "../lib/loading.js";
import { Link, useParams } from "../lib/router.jsx";

export function EventDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("program");
  const [query, setQuery] = useState("");
  const [bookmarks, setBookmarks] = useState(new Set());
  const [busyBookmarks, setBusyBookmarks] = useState(new Set());
  const [toast, setToast] = useState(null);
  const [message, setMessage] = useState("");
  const [messageTarget, setMessageTarget] = useState(null);
  const [sending, setSending] = useState(false);
  const [applying, setApplying] = useState(false);
  const [showApplication, setShowApplication] = useState(false);
  const [applicationForm, setApplicationForm] = useState({ company: "", category: "", documents: "" });

  const load = async () => {
    const startedAt = performance.now();
    let result;
    let nextBookmarks;
    try {
      result = await api(`/events/${id}`);
      if (user) {
        const regs = await api(`/events/${id}/my-registrations`).catch(() => ({ registrations: [] }));
        nextBookmarks = new Set(regs.registrations.filter((item) => item.type === "bookmark").map((item) => item.sessionId));
      }
    } finally {
      await keepLoaderVisible(startedAt);
    }
    setData(result);
    if (nextBookmarks) setBookmarks(nextBookmarks);
  };
  useEffect(() => { load().catch((error) => setToast({ type: "error", message: error.message })); }, [id, user?.id]);
  useRealtime(user?.id, () => load().catch(() => {}));

  const filteredExhibitors = useMemo(() => (data?.exhibitors || []).filter((item) =>
    `${item.company} ${item.category} ${(item.products || []).join(" ")}`.toLowerCase().includes(query.toLowerCase())
  ), [data, query]);

  const action = async (callback) => {
    try { const result = await callback(); setToast({ message: result.message || "Done" }); return result; }
    catch (error) { setToast({ type: "error", message: error.message }); }
  };

  const toggleBookmark = async (session) => {
    if (!user) return setToast({ type: "error", message: "Sign in to bookmark sessions" });
    if (busyBookmarks.has(session.id)) return;
    setBusyBookmarks((current) => new Set(current).add(session.id));
    try {
      const result = await action(() => api(`/events/${id}/sessions/${session.id}/bookmark`, { method: "POST" }));
      if (result) setBookmarks((current) => {
        const next = new Set(current);
        result.bookmarked ? next.add(session.id) : next.delete(session.id);
        return next;
      });
    } finally {
      setBusyBookmarks((current) => {
        const next = new Set(current);
        next.delete(session.id);
        return next;
      });
    }
  };

  const sendMessage = async () => {
    setSending(true);
    try {
      const result = await action(() => api("/messages", {
        method: "POST",
        body: { toUserId: messageTarget?.userId || data.event.organizerId, eventId: id, body: message }
      }));
      if (result) { setMessage(""); setMessageTarget(null); }
    } finally {
      setSending(false);
    }
  };

  const applyToExhibit = async () => {
    setApplying(true);
    try {
      const result = await action(() => api(`/events/${id}/applications`, {
        method: "POST",
        body: {
          company: applicationForm.company || undefined,
          category: applicationForm.category || undefined,
          documents: applicationForm.documents.split(",").map((item) => item.trim()).filter(Boolean)
        }
      }));
      if (result) setShowApplication(false);
    } finally {
      setApplying(false);
    }
  };

  if (!data) return <Layout><EventDetailsLoader /></Layout>;
  const { event, sessions, booths } = data;

  return (
    <Layout>
      <Toast toast={toast} onClose={() => setToast(null)} />
      <section className="event-hero">
        <div className="event-hero-art"><div className="orb orb-one" /><div className="orb orb-two" /></div>
        <div className="event-hero-content">
          <Link to="/" className="back-link"><ArrowLeft size={17} /> All expos</Link>
          <span className="event-category">{event.category || "Expo"} · {event.status}</span>
          <h1>{event.title}</h1><p>{event.description}</p>
          <div className="event-facts"><span><CalendarCheck /> {new Date(event.date).toLocaleDateString("en", { dateStyle: "long" })}</span><span><MapPin /> {event.location}</span><span><Users /> {event.capacity?.toLocaleString() || "Open"} capacity</span></div>
          {user?.role === "exhibitor"
            ? <button className="button" onClick={() => setShowApplication((value) => !value)}><Building2 /> Apply to exhibit</button>
            : <button className="button" onClick={() => user ? action(() => api(`/events/${id}/register`, { method: "POST" })) : location.assign("/login")}><Ticket /> Reserve your pass</button>}
        </div>
      </section>
      {showApplication && <section className="application-strip"><div><span className="kicker">Exhibitor application</span><h2>Bring your company to {event.title}</h2><p>Add your company details and references to the required documents. Your saved profile is used when fields are left blank.</p></div><form onSubmit={(e) => { e.preventDefault(); applyToExhibit(); }}><label>Company<input value={applicationForm.company} onChange={(e) => setApplicationForm({ ...applicationForm, company: e.target.value })} /></label><label>Category<input value={applicationForm.category} onChange={(e) => setApplicationForm({ ...applicationForm, category: e.target.value })} /></label><label className="wide">Required document names or URLs (comma separated)<input required value={applicationForm.documents} onChange={(e) => setApplicationForm({ ...applicationForm, documents: e.target.value })} placeholder="Company registration.pdf, tax-certificate.pdf" /></label><button className="button" disabled={applying}>{applying ? <InlineLoader label="Submitting application" /> : "Submit application"}</button></form></section>}
      <div className="event-tabs" role="tablist">
        {["program", "exhibitors", "floor plan", "connect"].map((item) => <button key={item} role="tab" aria-selected={tab === item} onClick={() => setTab(item)}>{item}</button>)}
      </div>
      <section className="event-content">
        {tab === "program" && <div>
          <div className="content-heading"><div><span className="kicker">Build your day</span><h2>Program & sessions</h2></div><p>Save the moments you do not want to miss. Schedule updates appear here live.</p></div>
          <div className="schedule-list">{sessions.map((session, index) => <article className="session-row" key={session.id}>
            <time>{new Date(session.startsAt).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}<small>{new Date(session.startsAt).toLocaleDateString("en", { weekday: "short" })}</small></time>
            <div className="session-index">{String(index + 1).padStart(2, "0")}</div>
            <div><span className="session-topic">{session.topic}</span><h3>{session.title}</h3><p>{session.speaker} · {session.location}</p></div>
            <button className={bookmarks.has(session.id) ? "bookmark active" : "bookmark"} disabled={busyBookmarks.has(session.id)} aria-busy={busyBookmarks.has(session.id)} onClick={() => toggleBookmark(session)} aria-label={`${bookmarks.has(session.id) ? "Remove bookmark" : "Bookmark"} ${index === 0 ? "keynote" : session.title}`}>{busyBookmarks.has(session.id) ? <i className="bookmark-spinner" aria-hidden="true" /> : <Bookmark />}</button>
          </article>)}</div>
        </div>}
        {tab === "exhibitors" && <div>
          <div className="content-heading"><div><span className="kicker">Meet the makers</span><h2>Exhibitor directory</h2></div><label className="search-field"><Search /><input placeholder="Search companies or products" value={query} onChange={(e) => setQuery(e.target.value)} /></label></div>
          <div className="exhibitor-grid">{filteredExhibitors.length ? filteredExhibitors.map((profile) => <article key={profile.id}><div className="company-monogram">{profile.company.slice(0, 2).toUpperCase()}</div><span>{profile.category}</span><h3>{profile.company}</h3><p>{profile.description}</p><div className="tag-row">{profile.products?.map((product) => <small key={product}>{product}</small>)}</div>{user ? <button className="text-action" onClick={() => { setMessageTarget(profile); setMessage(`I would like to request a meeting with ${profile.company}.`); setTab("connect"); }}>Request a meeting <Send /></button> : <Link to="/login">Sign in to connect <Send /></Link>}</article>) : <div className="empty-state"><Building2 /><h3>No exhibitors match yet</h3><p>Try a broader keyword or return after organizer approvals.</p></div>}</div>
        </div>}
        {tab === "floor plan" && <div><div className="content-heading"><div><span className="kicker">Find your way</span><h2>Interactive floor plan</h2></div><p>Booth availability and allocations update in real time.</p></div><ExpoFloor booths={booths} canReserve={user?.role === "exhibitor"} onReserve={(booth) => action(() => api(`/booths/${booth.id}`, { method: "PATCH", body: {} }).then((result) => { load(); return result; }))} /></div>}
        {tab === "connect" && <div className="connect-panel"><div><span className="kicker">Start a conversation</span><h2>{messageTarget ? `Connect with ${messageTarget.company}` : "Ask the expo team"}</h2><p>{messageTarget ? "Send a direct meeting request or product question to this exhibitor." : "Questions about access, sessions or your booth? Send the organizer a direct note."}</p>{messageTarget && <button className="text-action" onClick={() => { setMessageTarget(null); setMessage(""); }}>Message organizer instead</button>}</div>{user ? <form onSubmit={(e) => { e.preventDefault(); sendMessage(); }}><label>Your message<textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help?" required /></label><button className="button" disabled={sending}>{sending ? <InlineLoader label="Sending message" /> : <><Send /> Send message</>}</button></form> : <div className="empty-state"><MessageSquare /><h3>Sign in to start a conversation</h3><Link className="button button-small" to="/login">Sign in</Link></div>}</div>}
      </section>
    </Layout>
  );
}
