import express from "express";
import { allowRoles, optionalAuth, requireAuth } from "../auth.js";
import { eventSchema, validate } from "../validation.js";

export const eventRouter = express.Router();

const publish = (req, event, action) => {
  req.app.get("io")?.emit("event:update", { eventId: event.id, action, event });
};

eventRouter.get("/", optionalAuth, async (req, res) => {
  const store = req.app.get("store");
  const events = await store.find("events");
  const canSeeDrafts = req.query.includeDrafts === "true" && req.auth?.role === "organizer";
  const visible = canSeeDrafts ? events : events.filter((event) => event.status === "published");
  return res.json({ events: visible.sort((a, b) => new Date(a.date) - new Date(b.date)) });
});

eventRouter.get("/:id", async (req, res) => {
  const store = req.app.get("store");
  const event = await store.findById("events", req.params.id);
  if (!event) return res.status(404).json({ message: "Expo not found" });
  const [sessions, booths, profiles, applications] = await Promise.all([
    store.find("sessions", { eventId: event.id }),
    store.find("booths", { eventId: event.id }),
    store.find("profiles"),
    store.find("applications", { eventId: event.id })
  ]);
  const approvedIds = applications.filter((item) => item.status === "approved").map((item) => String(item.userId));
  const exhibitors = profiles.filter((profile) => approvedIds.includes(String(profile.userId)));
  return res.json({ event, sessions, booths, exhibitors });
});

eventRouter.post("/", ...allowRoles("organizer"), validate(eventSchema), async (req, res) => {
  const event = await req.app.get("store").create("events", {
    ...req.validated,
    date: req.validated.date.toISOString(),
    endDate: req.validated.endDate?.toISOString(),
    organizerId: req.auth.sub
  });
  publish(req, event, "created");
  return res.status(201).json({ event });
});

eventRouter.put("/:id", ...allowRoles("organizer"), async (req, res) => {
  const event = await req.app.get("store").updateById("events", req.params.id, req.body);
  if (!event) return res.status(404).json({ message: "Expo not found" });
  publish(req, event, "updated");
  return res.json({ event });
});

eventRouter.delete("/:id", ...allowRoles("organizer"), async (req, res) => {
  if (!(await req.app.get("store").deleteById("events", req.params.id))) {
    return res.status(404).json({ message: "Expo not found" });
  }
  publish(req, { id: req.params.id }, "deleted");
  return res.status(204).send();
});

eventRouter.post("/:id/register", requireAuth, async (req, res) => {
  const store = req.app.get("store");
  if (!(await store.findById("events", req.params.id))) return res.status(404).json({ message: "Expo not found" });
  const existing = await store.findOne("registrations", { eventId: req.params.id, userId: req.auth.sub, type: "event" });
  if (existing) return res.json({ registration: existing, message: "You are already registered" });
  const registration = await store.create("registrations", {
    eventId: req.params.id, userId: req.auth.sub, type: "event", status: "confirmed"
  });
  await store.create("notifications", {
    userId: req.auth.sub, message: "Your expo registration is confirmed.", type: "registration", read: false
  });
  return res.status(201).json({ registration, message: "Registration confirmed" });
});

eventRouter.post("/:id/sessions/:sessionId/bookmark", requireAuth, async (req, res) => {
  const store = req.app.get("store");
  const existing = await store.findOne("registrations", {
    eventId: req.params.id, sessionId: req.params.sessionId, userId: req.auth.sub, type: "bookmark"
  });
  if (existing) {
    await store.deleteById("registrations", existing.id);
    return res.json({ bookmarked: false, message: "Bookmark removed" });
  }
  const registration = await store.create("registrations", {
    eventId: req.params.id, sessionId: req.params.sessionId, userId: req.auth.sub, type: "bookmark", status: "active"
  });
  await store.create("notifications", {
    userId: req.auth.sub, message: "Session bookmarked. We will remind you before it begins.", type: "reminder", read: false
  });
  return res.status(201).json({ bookmarked: true, registration, message: "Session bookmarked" });
});

eventRouter.get("/:id/my-registrations", requireAuth, async (req, res) => {
  const registrations = await req.app.get("store").find("registrations", { eventId: req.params.id, userId: req.auth.sub });
  return res.json({ registrations });
});
