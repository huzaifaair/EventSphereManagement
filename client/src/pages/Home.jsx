import { useEffect, useState } from "react";
import { ArrowRight, BarChart3, CalendarDays, Check, Map, MessageCircle, Radio, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Layout } from "../components/Layout.jsx";
import { EventGridSkeleton } from "../components/Loaders.jsx";
import { api } from "../lib/api.js";
import { keepLoaderVisible } from "../lib/loading.js";
import { Link } from "../lib/router.jsx";

export function Home() {
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");
  const loadEvents = async () => {
    const startedAt = performance.now();
    setEventsLoading(true);
    setEventsError("");
    try {
      const data = await api("/events");
      setEvents(data.events);
    } catch (error) {
      setEventsError(error.message);
    } finally {
      await keepLoaderVisible(startedAt);
      setEventsLoading(false);
    }
  };
  useEffect(() => {
    void loadEvents();
  }, []);
  return (
    <Layout dark>
      <section className="hero">
        <div className="hero-grid" aria-hidden="true" />
        <div className="eyebrow"><Sparkles size={15} /> The modern expo operating system</div>
        <h1>Where ambitious events<br /><span>move as one.</span></h1>
        <p>Plan the floor. Curate the program. Connect every exhibitor and attendee — from one live, beautifully clear workspace.</p>
        <div className="hero-actions">
          <a href="#expos" className="button">Explore expos <ArrowRight size={18} /></a>
          <Link to="/register" className="button button-ghost">Start organizing</Link>
        </div>
        <div className="hero-console">
          <div className="console-top"><span className="live-dot" /> FutureTech Expo / Live overview <span>16–18 Oct</span></div>
          <div className="console-body">
            <div className="console-stat"><span>Registered</span><strong>1,842</strong><small>+18% this week</small></div>
            <div className="console-stat"><span>Booth occupancy</span><strong>86%</strong><small>42 of 49 reserved</small></div>
            <div className="console-stat"><span>Session saves</span><strong>3,106</strong><small>Keynote leads</small></div>
            <div className="pulse-chart" aria-label="Attendee activity chart">
              {[24, 44, 32, 58, 49, 76, 66, 91, 79, 96, 72, 88].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}
            </div>
          </div>
        </div>
      </section>

      <section className="trust-strip">
        <span>ONE SOURCE OF TRUTH FOR</span>
        <strong><Users /> Organizers</strong><strong><Map /> Exhibitors</strong><strong><CalendarDays /> Attendees</strong>
      </section>

      <section className="section" id="expos">
        <div className="section-heading">
          <div><span className="kicker">Upcoming experiences</span><h2>Step inside what’s next.</h2></div>
          <p>Explore the program, find the right exhibitors and build a personal schedule before the doors open.</p>
        </div>
        {eventsLoading ? <EventGridSkeleton /> : eventsError ? (
          <div className="data-state error-state" role="alert">
            <strong>Expos could not be loaded.</strong>
            <p>{eventsError}</p>
            <button className="button button-small" onClick={loadEvents}>Try again</button>
          </div>
        ) : events.length ? <div className="event-grid">
          {events.map((event, index) => (
            <article className="event-card" key={event.id}>
              <div className={`event-art art-${index % 3}`}>
                <span>{event.category || "Technology"}</span>
                <div className="orb orb-one" /><div className="orb orb-two" />
              </div>
              <div className="event-card-body">
                <div className="event-meta"><span>{new Date(event.date).toLocaleDateString("en", { day: "2-digit", month: "short", year: "numeric" })}</span><span>{event.location}</span></div>
                <h3><Link to={`/events/${event.id}`}>{event.title}</Link></h3>
                <p>{event.description}</p>
                <Link className="arrow-link" to={`/events/${event.id}`}>View expo <ArrowRight size={17} /></Link>
              </div>
            </article>
          ))}
        </div> : <div className="data-state"><strong>No published expos yet.</strong><p>New experiences will appear here as soon as organizers publish them.</p></div>}
      </section>

      <section className="section feature-section" id="features">
        <div className="feature-intro">
          <span className="kicker">Designed for momentum</span>
          <h2>Every moving part,<br />perfectly in sync.</h2>
          <p>EventSphere replaces scattered spreadsheets, threads and forms with one shared, real-time operating picture.</p>
          <ul className="check-list"><li><Check /> Role-based, secure access</li><li><Check /> Responsive and accessible</li><li><Check /> Live schedule and booth updates</li></ul>
        </div>
        <div className="feature-grid">
          <article><Radio /><span>01</span><h3>Live operations</h3><p>Publish schedule, floor and event changes everywhere at once.</p></article>
          <article><BarChart3 /><span>02</span><h3>Useful intelligence</h3><p>See registrations, booth traffic and session demand while it matters.</p></article>
          <article><MessageCircle /><span>03</span><h3>Connected people</h3><p>Give organizers, exhibitors and attendees one direct line.</p></article>
          <article><ShieldCheck /><span>04</span><h3>Built on trust</h3><p>Encrypted passwords, clear consent and role-level permissions by default.</p></article>
        </div>
      </section>

      <section className="cta-band"><div><span className="kicker">Your next expo starts here</span><h2>Turn the complexity down.</h2></div><Link to="/register" className="button button-light">Build your event <ArrowRight /></Link></section>
    </Layout>
  );
}
