import express from "express";
import { z } from "zod";
import { allowRoles, requireAuth } from "../auth.js";
import { validate } from "../validation.js";

export const managementRouter = express.Router();

const sessionSchema = z.object({
  eventId: z.string().min(1),
  title: z.string().min(3),
  speaker: z.string().min(2),
  topic: z.string().min(2),
  location: z.string().min(2),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  capacity: z.coerce.number().positive().optional()
});

managementRouter.post("/sessions", ...allowRoles("organizer"), validate(sessionSchema), async (req, res) => {
  const session = await req.app.get("store").create("sessions", {
    ...req.validated,
    startsAt: req.validated.startsAt.toISOString(),
    endsAt: req.validated.endsAt.toISOString()
  });
  req.app.get("io")?.emit("schedule:update", session);
  return res.status(201).json({ session });
});

managementRouter.put("/sessions/:id", ...allowRoles("organizer"), async (req, res) => {
  const session = await req.app.get("store").updateById("sessions", req.params.id, req.body);
  if (!session) return res.status(404).json({ message: "Session not found" });
  req.app.get("io")?.emit("schedule:update", session);
  return res.json({ session });
});

managementRouter.delete("/sessions/:id", ...allowRoles("organizer"), async (req, res) => {
  const deleted = await req.app.get("store").deleteById("sessions", req.params.id);
  return deleted ? res.status(204).send() : res.status(404).json({ message: "Session not found" });
});

managementRouter.get("/events/:eventId/booths", async (req, res) => {
  const booths = await req.app.get("store").find("booths", { eventId: req.params.eventId });
  return res.json({ booths });
});

managementRouter.post("/events/:eventId/booths", ...allowRoles("organizer"), async (req, res) => {
  const booth = await req.app.get("store").create("booths", {
    ...req.body, eventId: req.params.eventId, status: req.body.status || "available"
  });
  req.app.get("io")?.emit("booth:update", booth);
  return res.status(201).json({ booth });
});

managementRouter.patch("/booths/:id", requireAuth, async (req, res) => {
  const store = req.app.get("store");
  const booth = await store.findById("booths", req.params.id);
  if (!booth) return res.status(404).json({ message: "Booth not found" });
  if (!["organizer", "exhibitor"].includes(req.auth.role)) return res.status(403).json({ message: "Permission denied" });
  if (req.auth.role === "exhibitor" && booth.status !== "available" && String(booth.exhibitorId) !== req.auth.sub) {
    return res.status(409).json({ message: "This booth is no longer available" });
  }
  const updated = await store.updateById("booths", booth.id, req.auth.role === "exhibitor"
    ? { ...req.body, status: "reserved", exhibitorId: req.auth.sub }
    : req.body);
  req.app.get("io")?.emit("booth:update", updated);
  return res.json({ booth: updated, message: "Booth updated" });
});

managementRouter.post("/booths/:id/visit", requireAuth, async (req, res) => {
  const store = req.app.get("store");
  const booth = await store.findById("booths", req.params.id);
  if (!booth) return res.status(404).json({ message: "Booth not found" });
  const updated = await store.updateById("booths", booth.id, { traffic: Number(booth.traffic || 0) + 1 });
  req.app.get("io")?.emit("booth:update", updated);
  return res.json({ booth: updated, message: "Booth visit recorded" });
});

managementRouter.get("/applications", ...allowRoles("organizer"), async (req, res) => {
  const applications = await req.app.get("store").find("applications", req.query.eventId ? { eventId: req.query.eventId } : {});
  return res.json({ applications });
});

managementRouter.post("/events/:eventId/applications", ...allowRoles("exhibitor"), async (req, res) => {
  const store = req.app.get("store");
  const existing = await store.findOne("applications", { eventId: req.params.eventId, userId: req.auth.sub });
  if (existing) return res.status(409).json({ message: "You have already applied to this expo" });
  const profile = await store.findOne("profiles", { userId: req.auth.sub });
  const application = await store.create("applications", {
    eventId: req.params.eventId,
    userId: req.auth.sub,
    company: req.body.company || profile?.company,
    category: req.body.category || profile?.category,
    documents: req.body.documents || [],
    status: "pending"
  });
  return res.status(201).json({ application, message: "Application submitted" });
});

managementRouter.patch("/applications/:id", ...allowRoles("organizer"), async (req, res) => {
  if (!["approved", "rejected", "pending"].includes(req.body.status)) {
    return res.status(400).json({ message: "Unsupported application status" });
  }
  const store = req.app.get("store");
  const application = await store.updateById("applications", req.params.id, {
    status: req.body.status, reviewedBy: req.auth.sub, reviewedAt: new Date().toISOString()
  });
  if (!application) return res.status(404).json({ message: "Application not found" });
  await store.create("notifications", {
    userId: application.userId,
    message: `Your ${application.company} application was ${application.status}.`,
    type: "application",
    read: false
  });
  req.app.get("io")?.emit("application:update", application);
  return res.json({ application, message: `Application ${application.status}` });
});

managementRouter.get("/profiles/me", ...allowRoles("exhibitor"), async (req, res) => {
  return res.json({ profile: await req.app.get("store").findOne("profiles", { userId: req.auth.sub }) });
});

managementRouter.put("/profiles/me", ...allowRoles("exhibitor"), async (req, res) => {
  const store = req.app.get("store");
  const current = await store.findOne("profiles", { userId: req.auth.sub });
  const profile = current
    ? await store.updateById("profiles", current.id, { ...req.body, userId: req.auth.sub })
    : await store.create("profiles", { ...req.body, userId: req.auth.sub });
  return res.json({ profile, message: "Profile saved" });
});

managementRouter.get("/events/:eventId/exhibitors", async (req, res) => {
  const store = req.app.get("store");
  const [applications, profiles] = await Promise.all([
    store.find("applications", { eventId: req.params.eventId }),
    store.find("profiles")
  ]);
  const approved = new Set(applications.filter((item) => item.status === "approved").map((item) => String(item.userId)));
  const term = String(req.query.q || "").toLowerCase();
  const category = String(req.query.category || "").toLowerCase();
  const exhibitors = profiles.filter((profile) => {
    if (!approved.has(String(profile.userId))) return false;
    const haystack = `${profile.company} ${profile.description} ${(profile.products || []).join(" ")}`.toLowerCase();
    return (!term || haystack.includes(term)) && (!category || String(profile.category).toLowerCase() === category);
  });
  return res.json({ exhibitors });
});
