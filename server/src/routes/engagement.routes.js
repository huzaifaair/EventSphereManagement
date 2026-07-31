import express from "express";
import { allowRoles, requireAuth } from "../auth.js";

export const engagementRouter = express.Router();

async function buildAnalytics(store, eventId) {
  const [registrations, sessions, booths, applications, feedback] = await Promise.all([
    store.find("registrations", { eventId }),
    store.find("sessions", { eventId }),
    store.find("booths", { eventId }),
    store.find("applications", { eventId }),
    store.find("feedback", { eventId })
  ]);
  const sessionPopularity = sessions.map((session) => ({
    id: session.id,
    title: session.title,
    bookmarks: registrations.filter((item) => item.type === "bookmark" && String(item.sessionId) === String(session.id)).length
  })).sort((a, b) => b.bookmarks - a.bookmarks);
  const ratings = feedback.map((item) => Number(item.rating || 0)).filter(Boolean);
  return {
    attendees: new Set(registrations.filter((item) => item.type === "event").map((item) => item.userId)).size,
    exhibitorApplications: applications.length,
    approvedExhibitors: applications.filter((item) => item.status === "approved").length,
    boothOccupancy: booths.length ? Math.round((booths.filter((item) => item.status !== "available").length / booths.length) * 100) : 0,
    boothTraffic: booths.reduce((sum, booth) => sum + Number(booth.traffic || 0), 0),
    averageRating: ratings.length ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)) : 0,
    sessionPopularity
  };
}

engagementRouter.get("/messages", requireAuth, async (req, res) => {
  const messages = await req.app.get("store").find("messages");
  return res.json({
    messages: messages.filter((message) => [String(message.fromUserId), String(message.toUserId)].includes(req.auth.sub))
  });
});

engagementRouter.post("/messages", requireAuth, async (req, res) => {
  if (!req.body.toUserId || String(req.body.body || "").trim().length < 1) {
    return res.status(400).json({ message: "Recipient and message are required" });
  }
  const message = await req.app.get("store").create("messages", {
    fromUserId: req.auth.sub,
    toUserId: req.body.toUserId,
    eventId: req.body.eventId,
    body: String(req.body.body).trim(),
    read: false
  });
  req.app.get("io")?.to(`user:${message.toUserId}`).emit("message:new", message);
  return res.status(201).json({ message });
});

engagementRouter.get("/notifications", requireAuth, async (req, res) => {
  const notifications = await req.app.get("store").find("notifications", { userId: req.auth.sub });
  return res.json({ notifications: notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) });
});

engagementRouter.patch("/notifications/:id/read", requireAuth, async (req, res) => {
  const item = await req.app.get("store").findById("notifications", req.params.id);
  if (!item || String(item.userId) !== req.auth.sub) return res.status(404).json({ message: "Notification not found" });
  return res.json({ notification: await req.app.get("store").updateById("notifications", item.id, { read: true }) });
});

engagementRouter.post("/feedback", requireAuth, async (req, res) => {
  const message = String(req.body.message || "").trim();
  if (message.length < 5) return res.status(400).json({ message: "Please provide a little more detail" });
  const feedback = await req.app.get("store").create("feedback", {
    userId: req.auth.sub,
    eventId: req.body.eventId,
    rating: Math.max(1, Math.min(5, Number(req.body.rating || 5))),
    category: req.body.category || "general",
    message,
    status: "new"
  });
  return res.status(201).json({ feedback, message: "Thank you for your feedback" });
});

engagementRouter.get("/feedback", ...allowRoles("organizer"), async (req, res) => {
  return res.json({ feedback: await req.app.get("store").find("feedback") });
});

engagementRouter.get("/events/:eventId/analytics", ...allowRoles("organizer"), async (req, res) => {
  return res.json({ analytics: await buildAnalytics(req.app.get("store"), req.params.eventId) });
});

engagementRouter.get("/events/:eventId/analytics/report", ...allowRoles("organizer"), async (req, res) => {
  const analytics = await buildAnalytics(req.app.get("store"), req.params.eventId);
  const escape = (value) => `"${String(value).replaceAll('"', '""')}"`;
  const rows = [
    ["Metric", "Value"],
    ["Registered attendees", analytics.attendees],
    ["Exhibitor applications", analytics.exhibitorApplications],
    ["Approved exhibitors", analytics.approvedExhibitors],
    ["Booth occupancy (%)", analytics.boothOccupancy],
    ["Booth traffic", analytics.boothTraffic],
    ["Average rating", analytics.averageRating],
    [],
    ["Session", "Bookmarks"],
    ...analytics.sessionPopularity.map((session) => [session.title, session.bookmarks])
  ];
  const csv = rows.map((row) => row.map(escape).join(",")).join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="eventsphere-${req.params.eventId}-analytics.csv"`);
  return res.send(csv);
});
