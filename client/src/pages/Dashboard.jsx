import { Activity, ArrowUpRight, Bell, BookOpen, Building2, CalendarDays, Check, ChevronRight, CircleUserRound, ClipboardCheck, Download, LayoutDashboard, Map, MessageSquare, Pencil, Plus, Search, Star, Trash2, Users, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Layout } from "../components/Layout.jsx";
import { ExpoFloor } from "../components/ExpoFloor.jsx";
import { DashboardSkeleton, InlineLoader, PageLoader } from "../components/Loaders.jsx";
import { Toast } from "../components/Toast.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useRealtime } from "../hooks/useRealtime.js";
import { api, downloadApi } from "../lib/api.js";
import { keepLoaderVisible } from "../lib/loading.js";
import { Link, Navigate } from "../lib/router.jsx";

const tabsByRole = {
  organizer: [
    ["overview", LayoutDashboard], ["events", CalendarDays], ["applications", ClipboardCheck],
    ["schedule", BookOpen], ["booths", Map], ["feedback", MessageSquare]
  ],
  exhibitor: [["overview", LayoutDashboard], ["profile", CircleUserRound], ["booths", Map], ["messages", MessageSquare]],
  attendee: [["overview", LayoutDashboard], ["schedule", BookOpen], ["notifications", Bell], ["feedback", Star]]
};

function Metric({ label, value, note, icon: Icon }) {
  return <article className="metric-card"><div><span>{label}</span><strong>{value}</strong><small>{note}</small></div><Icon /></article>;
}

export function Dashboard() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState("overview");
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [applications, setApplications] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [details, setDetails] = useState(null);
  const [feedback, setFeedback] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [messages, setMessages] = useState([]);
  const [toast, setToast] = useState(null);
  const [profile, setProfile] = useState(null);
  const [dataLoading, setDataLoading] = useState(true);

  const load = async () => {
    const startedAt = performance.now();
    setDataLoading(true);
    try {
      const eventData = await api(`/events${user?.role === "organizer" ? "?includeDrafts=true" : ""}`);
      setEvents(eventData.events);
      const event = selectedEvent || eventData.events[0];
      if (!event) return;
      setSelectedEvent(event);
      setDetails(await api(`/events/${event.id}`));
      if (user.role === "organizer") {
        const [appData, analyticsData, feedbackData] = await Promise.all([
          api(`/applications?eventId=${event.id}`), api(`/events/${event.id}/analytics`), api("/feedback")
        ]);
        setApplications(appData.applications); setAnalytics(analyticsData.analytics); setFeedback(feedbackData.feedback);
      }
      if (user.role === "exhibitor") {
        const [profileData, messageData] = await Promise.all([api("/profiles/me"), api("/messages")]);
        setProfile(profileData.profile);
        setMessages(messageData.messages);
      }
      if (user.role === "attendee") setNotifications((await api("/notifications")).notifications);
    } finally {
      await keepLoaderVisible(startedAt);
      setDataLoading(false);
    }
  };
  useEffect(() => { if (user) load().catch((error) => setToast({ type: "error", message: error.message })); }, [user?.id]);
  useEffect(() => { if (selectedEvent && user) load().catch(() => {}); }, [selectedEvent?.id]);
  useRealtime(user?.id, () => load().catch(() => {}));

  const act = async (callback) => {
    try { const result = await callback(); setToast({ message: result?.message || "Changes saved" }); await load(); return result ?? null; }
    catch (error) { setToast({ type: "error", message: error.message }); return undefined; }
  };
  const event = selectedEvent;
  const roleTitle = user?.role === "organizer" ? "Command center" : user?.role === "exhibitor" ? "Exhibitor workspace" : "My expo journey";
  const popularMax = Math.max(...(analytics?.sessionPopularity || []).map((item) => item.bookmarks), 1);
  const tabs = useMemo(() => tabsByRole[user?.role] || [], [user?.role]);

  if (loading) return <PageLoader label="Restoring your workspace" detail="Checking your secure EventSphere session…" />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <Layout>
      <Toast toast={toast} onClose={() => setToast(null)} />
      <section className="dashboard-shell">
        <aside className="dashboard-sidebar">
          <div><span className="sidebar-label">{user.role} workspace</span><nav>{tabs.map(([name, Icon]) => <button key={name} className={tab === name ? "active" : ""} onClick={() => setTab(name)}><Icon /> {name}<ChevronRight /></button>)}</nav></div>
          <div className="sidebar-help"><MessageSquare /><strong>Need support?</strong><p>Message the EventSphere operations team.</p><button>Open support</button></div>
        </aside>
        <div className="dashboard-main">
          <header className="dashboard-heading">
            <div><span className="kicker">{new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}</span><h1>{roleTitle}</h1><p>Welcome back, {user.name.split(" ")[0]}. Here’s what is moving right now.</p></div>
            <div className="heading-actions">{events.length > 0 && <select aria-label="Selected expo" value={event?.id || ""} onChange={(e) => setSelectedEvent(events.find((item) => item.id === e.target.value))}>{events.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select>}{user.role === "organizer" && event && <button className="button button-small button-secondary" onClick={() => act(() => downloadApi(`/events/${event.id}/analytics/report`))}><Download /> Report</button>}{user.role === "organizer" && <button className="button button-small" onClick={() => setTab("events")}><Plus /> New expo</button>}</div>
          </header>

          {dataLoading ? <DashboardSkeleton role={user.role} /> : tab === "overview" && <>
            {user.role === "organizer" && <div className="metric-grid"><Metric label="Registered attendees" value={analytics?.attendees ?? "—"} note="Confirmed passes" icon={Users} /><Metric label="Booth occupancy" value={`${analytics?.boothOccupancy ?? 0}%`} note={`${analytics?.boothTraffic ?? 0} total visits`} icon={Map} /><Metric label="Applications" value={analytics?.exhibitorApplications ?? "—"} note={`${analytics?.approvedExhibitors ?? 0} approved`} icon={ClipboardCheck} /><Metric label="Average rating" value={analytics?.averageRating || "—"} note="Attendee feedback" icon={Star} /></div>}
            {user.role === "exhibitor" && <div className="metric-grid"><Metric label="Company profile" value={profile?.company || "Set up"} note={profile?.category || "Add category"} icon={Building2} /><Metric label="Booth" value={details?.booths.find((item) => item.exhibitorId === user.id)?.code || "Choose"} note="FutureTech Expo" icon={Map} /><Metric label="Products" value={profile?.products?.length || 0} note="Showcase items" icon={Activity} /></div>}
            {user.role === "attendee" && <div className="metric-grid"><Metric label="Upcoming expos" value={events.length} note="Registered and discoverable" icon={CalendarDays} /><Metric label="Saved sessions" value={details?.sessions.length || 0} note="Explore the live program" icon={BookOpen} /><Metric label="New updates" value={notifications.filter((item) => !item.read).length} note="Schedule and pass alerts" icon={Bell} /></div>}
            <div className="dashboard-grid">
              <article className="panel panel-large">
                <div className="panel-heading"><div><span className="kicker">Next on the calendar</span><h2>{event?.title || "Create your first expo"}</h2></div>{event && <Link to={`/events/${event.id}`}>Open expo <ArrowUpRight /></Link>}</div>
                {event && <div className="event-brief"><div className="event-date"><strong>{new Date(event.date).getDate()}</strong><span>{new Date(event.date).toLocaleDateString("en", { month: "short" })}</span></div><div><strong>{event.theme}</strong><p>{event.location} · {new Date(event.date).toLocaleDateString("en", { dateStyle: "medium" })}</p></div><span className={`status ${event.status}`}>{event.status}</span></div>}
                <div className="mini-schedule">{details?.sessions.slice(0, 3).map((session) => <div key={session.id}><time>{new Date(session.startsAt).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}</time><span><strong>{session.title}</strong><small>{session.speaker} · {session.location}</small></span></div>)}</div>
              </article>
              <article className="panel">
                <div className="panel-heading"><div><span className="kicker">Live pulse</span><h2>{user.role === "organizer" ? "Session demand" : "Expo readiness"}</h2></div><Activity /></div>
                {user.role === "organizer" ? <div className="bar-list">{analytics?.sessionPopularity.map((item) => <div key={item.id}><span>{item.title}</span><div><i style={{ width: `${Math.max(8, (item.bookmarks / popularMax) * 100)}%` }} /></div><strong>{item.bookmarks}</strong></div>)}</div> : <ul className="readiness-list"><li><Check /> Account confirmed</li><li><Check /> Pass available</li><li className={profile ? "" : "muted"}>{profile ? <Check /> : <X />} {user.role === "exhibitor" ? "Company profile complete" : "Personal schedule ready"}</li></ul>}
              </article>
            </div>
          </>}

          {!dataLoading && tab === "applications" && <section className="panel page-panel"><div className="panel-heading"><div><span className="kicker">Exhibitor pipeline</span><h2>Applications</h2></div><label className="search-field small"><Search /><input placeholder="Search applications" /></label></div><div className="table-wrap"><table><thead><tr><th>Company</th><th>Category</th><th>Documents</th><th>Status</th><th>Decision</th></tr></thead><tbody>{applications.map((application) => <tr key={application.id}><td><strong>{application.company}</strong></td><td>{application.category}</td><td>{application.documents?.length || 0} file</td><td><span className={`status ${application.status}`}>{application.status}</span></td><td className="table-actions"><button aria-label={`Approve ${application.company}`} onClick={() => act(() => api(`/applications/${application.id}`, { method: "PATCH", body: { status: "approved" } }))}><Check /></button><button aria-label={`Reject ${application.company}`} onClick={() => act(() => api(`/applications/${application.id}`, { method: "PATCH", body: { status: "rejected" } }))}><X /></button></td></tr>)}</tbody></table></div></section>}

          {!dataLoading && tab === "events" && <EventEditor events={events} onCreate={(body) => act(() => api("/events", { method: "POST", body }))} onUpdate={(id, body) => act(() => api(`/events/${id}`, { method: "PUT", body }))} onDelete={(id) => act(() => api(`/events/${id}`, { method: "DELETE" }))} />}
          {!dataLoading && tab === "schedule" && <ScheduleManager role={user.role} event={event} sessions={details?.sessions || []} onCreate={(body) => act(() => api("/sessions", { method: "POST", body }))} onDelete={(id) => act(() => api(`/sessions/${id}`, { method: "DELETE" }))} />}
          {!dataLoading && tab === "booths" && <BoothManager role={user.role} event={event} booths={details?.booths || []} applications={applications} onCreate={(body) => act(() => api(`/events/${event.id}/booths`, { method: "POST", body }))} onReserve={(booth) => act(() => api(`/booths/${booth.id}`, { method: "PATCH", body: {} }))} onAssign={(boothId, exhibitorId) => act(() => api(`/booths/${boothId}`, { method: "PATCH", body: { status: exhibitorId ? "reserved" : "available", exhibitorId: exhibitorId || null } }))} />}
          {!dataLoading && tab === "profile" && <ProfileEditor profile={profile} onSave={(body) => act(() => api("/profiles/me", { method: "PUT", body }))} />}
          {!dataLoading && tab === "feedback" && (user.role === "organizer" ? <FeedbackList feedback={feedback} /> : <FeedbackForm event={event} onSave={(body) => act(() => api("/feedback", { method: "POST", body }))} />)}
          {!dataLoading && tab === "notifications" && <section className="panel page-panel"><div className="panel-heading"><div><span className="kicker">Stay current</span><h2>Notifications</h2></div></div><div className="notification-list">{notifications.map((item) => <article className={item.read ? "read" : ""} key={item.id}><Bell /><div><strong>{item.message}</strong><small>{new Date(item.createdAt).toLocaleString()}</small></div>{!item.read && <button onClick={() => act(() => api(`/notifications/${item.id}/read`, { method: "PATCH" }))}>Mark read</button>}</article>)}</div></section>}
          {!dataLoading && tab === "messages" && <MessagesPanel messages={messages} userId={user.id} event={event} />}
        </div>
      </section>
    </Layout>
  );
}

const emptyEvent = { title: "", date: "", endDate: "", location: "", description: "", theme: "", category: "", capacity: 500, status: "draft" };

function EventEditor({ events, onCreate, onUpdate, onDelete }) {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyEvent);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const edit = (event) => {
    setEditingId(event.id);
    setForm({ ...emptyEvent, ...event, date: event.date?.slice(0, 10) || "", endDate: event.endDate?.slice(0, 10) || "" });
    setShowForm(true);
  };
  const reset = () => { setEditingId(null); setForm(emptyEvent); setShowForm(false); };
  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const body = {
      title: form.title, date: form.date, endDate: form.endDate || undefined,
      location: form.location, description: form.description, theme: form.theme,
      category: form.category, capacity: Number(form.capacity), status: form.status
    };
    const result = editingId ? await onUpdate(editingId, body) : await onCreate(body);
    setSubmitting(false);
    if (result !== undefined) reset();
  };

  return <section className="panel page-panel">
    <div className="panel-heading"><div><span className="kicker">Expo portfolio</span><h2>Manage events</h2></div><button className="button button-small" onClick={() => { setForm(emptyEvent); setEditingId(null); setShowForm(true); }}><Plus /> New expo</button></div>
    {showForm && <form className="management-form" onSubmit={submit}>
      <div className="form-grid">
        <label>Expo title<input required minLength="3" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
        <label>Theme<input value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })} /></label>
        <label>Start date<input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
        <label>End date<input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label>
        <label>Location<input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label>
        <label>Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label>
        <label>Capacity<input type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></label>
        <label>Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="draft">Draft</option><option value="published">Published</option><option value="cancelled">Cancelled</option></select></label>
        <label className="wide">Description<textarea required minLength="10" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
      </div>
      <div className="form-actions"><button type="button" className="button button-secondary" onClick={reset}>Cancel</button><button className="button" disabled={submitting}>{submitting ? <InlineLoader label="Saving expo" /> : editingId ? "Update expo" : "Create expo"}</button></div>
    </form>}
    <div className="card-list">{events.map((event) => <article key={event.id}><div className="event-date"><strong>{new Date(event.date).getDate()}</strong><span>{new Date(event.date).toLocaleDateString("en", { month: "short" })}</span></div><div><h3>{event.title}</h3><p>{event.location} · {event.theme}</p></div><span className={`status ${event.status}`}>{event.status}</span><div className="row-actions"><button aria-label={`Edit ${event.title}`} onClick={() => edit(event)}><Pencil /></button><button className="danger" aria-label={`Delete ${event.title}`} onClick={() => window.confirm(`Delete ${event.title}?`) && onDelete(event.id)}><Trash2 /></button><Link to={`/events/${event.id}`}>Open <ChevronRight /></Link></div></article>)}</div>
  </section>;
}

function ScheduleManager({ role, event, sessions, onCreate, onDelete }) {
  const initial = { title: "", speaker: "", topic: "", location: "", startsAt: "", endsAt: "", capacity: 100 };
  const [form, setForm] = useState(initial);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const result = await onCreate({ ...form, eventId: event.id, capacity: Number(form.capacity) });
    setSubmitting(false);
    if (result !== undefined) { setForm(initial); setShowForm(false); }
  };
  return <section className="panel page-panel">
    <div className="panel-heading"><div><span className="kicker">Run of show</span><h2>{role === "attendee" ? "My program" : "Schedule management"}</h2></div>{role === "organizer" && <button className="button button-small" onClick={() => setShowForm((value) => !value)}><Plus /> Add session</button>}</div>
    {showForm && <form className="management-form" onSubmit={submit}><div className="form-grid"><label>Session title<input required minLength="3" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label><label>Speaker<input required value={form.speaker} onChange={(e) => setForm({ ...form, speaker: e.target.value })} /></label><label>Topic<input required value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} /></label><label>Location<input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label><label>Starts<input type="datetime-local" required value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label><label>Ends<input type="datetime-local" required value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label><label>Capacity<input type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></label></div><div className="form-actions"><button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="button" disabled={submitting}>{submitting ? <InlineLoader label="Adding session" /> : "Add session"}</button></div></form>}
    <div className="schedule-list compact">{sessions.map((session, index) => <article className="session-row" key={session.id}><time>{new Date(session.startsAt).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}</time><div className="session-index">{String(index + 1).padStart(2, "0")}</div><div><span className="session-topic">{session.topic}</span><h3>{session.title}</h3><p>{session.speaker} · {session.location}</p></div>{role === "organizer" && <button className="icon-button danger" aria-label={`Delete ${session.title}`} onClick={() => window.confirm(`Delete ${session.title}?`) && onDelete(session.id)}><Trash2 /></button>}</article>)}</div>
  </section>;
}

function BoothManager({ role, event, booths, applications, onCreate, onReserve, onAssign }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: "", size: "3x3m", zone: "Main hall", status: "available" });
  const [submitting, setSubmitting] = useState(false);
  const approved = applications.filter((item) => item.status === "approved");
  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const result = await onCreate(form);
    setSubmitting(false);
    if (result !== undefined) { setForm({ code: "", size: "3x3m", zone: "Main hall", status: "available" }); setShowForm(false); }
  };
  return <section className="panel page-panel">
    <div className="panel-heading"><div><span className="kicker">Space planning</span><h2>{role === "exhibitor" ? "Choose your booth" : "Floor & booth allocation"}</h2></div>{role === "organizer" && <button className="button button-small" onClick={() => setShowForm((value) => !value)}><Plus /> Add booth</button>}</div>
    {showForm && <form className="management-form compact-form" onSubmit={submit}><label>Booth code<input required placeholder="A-01" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></label><label>Size<input required value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} /></label><label>Zone<input required value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} /></label><button className="button button-small" disabled={submitting}>{submitting ? <InlineLoader label="Adding booth" /> : "Add booth"}</button></form>}
    <ExpoFloor booths={booths} canReserve={role === "exhibitor"} onReserve={onReserve} />
    {role === "organizer" && <div className="allocation-list"><h3>Booth assignments</h3>{booths.map((booth) => <label key={booth.id}><span><strong>{booth.code}</strong><small>{booth.size} · {booth.zone}</small></span><select aria-label={`Assign ${booth.code}`} value={booth.exhibitorId || ""} onChange={(e) => onAssign(booth.id, e.target.value)}><option value="">Available</option>{approved.map((application) => <option value={application.userId} key={application.id}>{application.company}</option>)}</select></label>)}</div>}
  </section>;
}

function MessagesPanel({ messages, userId, event }) {
  return <section className="panel page-panel"><div className="panel-heading"><div><span className="kicker">Direct line</span><h2>Messages</h2></div></div>{messages.length ? <div className="message-list">{messages.map((message) => <article key={message.id} className={String(message.fromUserId) === String(userId) ? "sent" : "received"}><MessageSquare /><div><strong>{String(message.fromUserId) === String(userId) ? "Sent to expo team" : "From expo team"}</strong><p>{message.body}</p><small>{new Date(message.createdAt).toLocaleString()}</small></div></article>)}</div> : <div className="empty-state"><MessageSquare /><h3>Your conversations live here</h3><p>Open an expo and contact its organizer.</p>{event && <Link className="button button-small" to={`/events/${event.id}`}>Open expo</Link>}</div>}</section>;
}

function ProfileEditor({ profile, onSave }) {
  const [form, setForm] = useState({ company: profile?.company || "", category: profile?.category || "", description: profile?.description || "", products: profile?.products?.join(", ") || "", contact: profile?.contact || "", logo: profile?.logo || "" });
  return <section className="panel page-panel form-panel"><div className="panel-heading"><div><span className="kicker">Your public presence</span><h2>Company profile</h2></div></div><form onSubmit={(e) => { e.preventDefault(); onSave({ ...form, products: form.products.split(",").map((item) => item.trim()).filter(Boolean) }); }}><div className="form-grid"><label>Company name<input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label><label>Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label><label className="wide">Logo URL<input type="url" value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} placeholder="https://company.com/logo.png" /></label><label className="wide">Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><label>Products (comma separated)<input value={form.products} onChange={(e) => setForm({ ...form, products: e.target.value })} /></label><label>Contact email<input type="email" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></label></div><button className="button">Save profile</button></form></section>;
}

function FeedbackForm({ event, onSave }) {
  const [form, setForm] = useState({ rating: 5, category: "experience", message: "" });
  return <section className="panel page-panel form-panel"><div className="panel-heading"><div><span className="kicker">Help us improve</span><h2>Share feedback</h2></div></div><form onSubmit={(e) => { e.preventDefault(); onSave({ ...form, eventId: event?.id }); setForm({ ...form, message: "" }); }}><label>Rating<select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}>{[5,4,3,2,1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select></label><label>Message<textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="What worked, or what should change?" required /></label><button className="button">Send feedback</button></form></section>;
}

function FeedbackList({ feedback }) {
  return <section className="panel page-panel"><div className="panel-heading"><div><span className="kicker">Voice of the floor</span><h2>Feedback & support</h2></div></div><div className="feedback-grid">{feedback.map((item) => <article key={item.id}><div>{Array.from({ length: item.rating }, (_, index) => <Star key={index} fill="currentColor" />)}</div><p>“{item.message}”</p><span>{item.category} · {item.status}</span></article>)}</div></section>;
}
