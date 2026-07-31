import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createStore, MemoryStore } from "../src/db/store.js";
import { seedStore } from "../src/db/seed.js";

let app;
let store;
let organizer;
let exhibitor;
let attendee;
let newAttendee;
let newExhibitor;
let eventId;
let sessionId;
let deletableSessionId;
let boothId;
let applicationId;
let notificationId;
const password = "Password123!";
const updatedPassword = "UpdatedPassword2!";
const useMongoContract = process.env.API_CONTRACT_MONGO === "true";
const contractMongoUri = "mongodb://127.0.0.1:27017/eventsphere_contract_test";

const authorization = (token) => ({ Authorization: `Bearer ${token}` });

async function login(email, loginPassword = password) {
  const response = await request(app).post("/api/auth/login").send({ email, password: loginPassword });
  expect(response.status).toBe(200);
  return response.body;
}

describe("complete documented EventSphere API contract", () => {
  beforeAll(async () => {
    store = useMongoContract
      ? await createStore({ mongoUri: contractMongoUri, useMemoryDb: false })
      : new MemoryStore();
    if (useMongoContract) await mongoose.connection.dropDatabase();
    await seedStore(store);
    app = createApp({ store });
    organizer = await login("organizer@eventsphere.dev");
    exhibitor = await login("exhibitor@eventsphere.dev");
    attendee = await login("attendee@eventsphere.dev");
  });

  afterAll(async () => {
    if (useMongoContract) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it("GET /api/health", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: "ok", database: useMongoContract ? "mongodb" : "memory" });
  });

  it("POST /api/auth/register", async () => {
    const suffix = Date.now();
    const attendeeResponse = await request(app).post("/api/auth/register").send({
      name: "API Attendee",
      email: `api-attendee-${suffix}@example.test`,
      password,
      role: "attendee",
      consent: true
    });
    expect(attendeeResponse.status).toBe(201);
    expect(attendeeResponse.body.user.role).toBe("attendee");
    newAttendee = attendeeResponse.body;

    const exhibitorResponse = await request(app).post("/api/auth/register").send({
      name: "API Exhibitor",
      email: `api-exhibitor-${suffix}@example.test`,
      password,
      role: "exhibitor",
      consent: true
    });
    expect(exhibitorResponse.status).toBe(201);
    newExhibitor = exhibitorResponse.body;
  });

  it("POST /api/auth/login", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: newAttendee.user.email,
      password
    });
    expect(response.status).toBe(200);
    expect(response.body.token).toBeTruthy();
  });

  it("GET /api/auth/me", async () => {
    const response = await request(app).get("/api/auth/me").set(authorization(newAttendee.token));
    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(newAttendee.user.email);
    expect(response.body.user.password).toBeUndefined();
  });

  it("POST /api/auth/forgot-password", async () => {
    const response = await request(app).post("/api/auth/forgot-password").send({ email: newAttendee.user.email });
    expect(response.status).toBe(200);
    expect(response.body.resetToken).toBeTruthy();
    newAttendee.resetToken = response.body.resetToken;
  });

  it("POST /api/auth/reset-password", async () => {
    const response = await request(app).post("/api/auth/reset-password").send({
      token: newAttendee.resetToken,
      password: updatedPassword
    });
    expect(response.status).toBe(200);
    newAttendee = await login(newAttendee.user.email, updatedPassword);
  });

  it("GET /api/auth/users", async () => {
    const response = await request(app).get("/api/auth/users").set(authorization(organizer.token));
    expect(response.status).toBe(200);
    expect(response.body.users.length).toBeGreaterThanOrEqual(5);
    expect(response.body.users.every((user) => !("password" in user))).toBe(true);
    const forbidden = await request(app).get("/api/auth/users").set(authorization(attendee.token));
    expect(forbidden.status).toBe(403);
  });

  it("GET /api/events", async () => {
    await store.create("events", {
      title: "Private Draft",
      date: "2027-01-01T09:00:00.000Z",
      location: "Private",
      description: "This draft must never appear in the public response.",
      status: "draft"
    });
    const publicResponse = await request(app).get("/api/events?includeDrafts=true");
    expect(publicResponse.status).toBe(200);
    expect(publicResponse.body.events.some((event) => event.status === "draft")).toBe(false);
    const organizerResponse = await request(app).get("/api/events?includeDrafts=true").set(authorization(organizer.token));
    expect(organizerResponse.body.events.some((event) => event.status === "draft")).toBe(true);
  });

  it("GET /api/events/:id", async () => {
    const seededEvent = (await store.find("events", { status: "published" }))[0];
    const response = await request(app).get(`/api/events/${seededEvent.id}`);
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("sessions");
    expect(response.body).toHaveProperty("booths");
    expect(response.body).toHaveProperty("exhibitors");
  });

  it("POST /api/events", async () => {
    const response = await request(app).post("/api/events").set(authorization(organizer.token)).send({
      title: "Complete API Contract Expo",
      date: "2027-05-10",
      endDate: "2027-05-12",
      location: "Karachi Expo Centre",
      description: "An isolated expo used to verify every documented EventSphere API.",
      theme: "Connected experiences",
      category: "Technology",
      capacity: 800,
      status: "published"
    });
    expect(response.status).toBe(201);
    eventId = response.body.event.id;
    const forbidden = await request(app).post("/api/events").set(authorization(attendee.token)).send({});
    expect(forbidden.status).toBe(403);
  });

  it("PUT /api/events/:id", async () => {
    const response = await request(app).put(`/api/events/${eventId}`).set(authorization(organizer.token)).send({
      theme: "Connected experiences, live"
    });
    expect(response.status).toBe(200);
    expect(response.body.event.theme).toContain("live");
  });

  it("POST /api/events/:id/register", async () => {
    const response = await request(app).post(`/api/events/${eventId}/register`).set(authorization(newAttendee.token));
    expect(response.status).toBe(201);
    expect(response.body.registration.status).toBe("confirmed");
  });

  it("POST /api/sessions", async () => {
    const payload = {
      eventId,
      title: "Contract-first event operations",
      speaker: "Sara Ahmed",
      topic: "Operations",
      location: "Main Stage",
      startsAt: "2027-05-10T10:00:00.000Z",
      endsAt: "2027-05-10T11:00:00.000Z",
      capacity: 250
    };
    const response = await request(app).post("/api/sessions").set(authorization(organizer.token)).send(payload);
    expect(response.status).toBe(201);
    sessionId = response.body.session.id;
    const second = await request(app).post("/api/sessions").set(authorization(organizer.token)).send({
      ...payload,
      title: "Temporary session",
      startsAt: "2027-05-10T12:00:00.000Z",
      endsAt: "2027-05-10T13:00:00.000Z"
    });
    deletableSessionId = second.body.session.id;
  });

  it("PUT /api/sessions/:id", async () => {
    const response = await request(app).put(`/api/sessions/${sessionId}`).set(authorization(organizer.token)).send({
      location: "Atlas Stage"
    });
    expect(response.status).toBe(200);
    expect(response.body.session.location).toBe("Atlas Stage");
  });

  it("DELETE /api/sessions/:id", async () => {
    const response = await request(app).delete(`/api/sessions/${deletableSessionId}`).set(authorization(organizer.token));
    expect(response.status).toBe(204);
  });

  it("POST /api/events/:id/sessions/:sessionId/bookmark", async () => {
    const response = await request(app)
      .post(`/api/events/${eventId}/sessions/${sessionId}/bookmark`)
      .set(authorization(newAttendee.token));
    expect(response.status).toBe(201);
    expect(response.body.bookmarked).toBe(true);
  });

  it("GET /api/events/:id/my-registrations", async () => {
    const response = await request(app)
      .get(`/api/events/${eventId}/my-registrations`)
      .set(authorization(newAttendee.token));
    expect(response.status).toBe(200);
    expect(response.body.registrations.map((item) => item.type)).toEqual(expect.arrayContaining(["event", "bookmark"]));
  });

  it("GET /api/events/:eventId/booths", async () => {
    const response = await request(app).get(`/api/events/${eventId}/booths`);
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.booths)).toBe(true);
  });

  it("POST /api/events/:eventId/booths", async () => {
    const response = await request(app)
      .post(`/api/events/${eventId}/booths`)
      .set(authorization(organizer.token))
      .send({ code: "C-01", zone: "Contract Court", size: "3x3m", status: "available" });
    expect(response.status).toBe(201);
    boothId = response.body.booth.id;
  });

  it("PATCH /api/booths/:id", async () => {
    const response = await request(app)
      .patch(`/api/booths/${boothId}`)
      .set(authorization(newExhibitor.token))
      .send({ status: "available", exhibitorId: organizer.user.id });
    expect(response.status).toBe(200);
    expect(response.body.booth.status).toBe("reserved");
    expect(response.body.booth.exhibitorId).toBe(newExhibitor.user.id);
  });

  it("POST /api/booths/:id/visit", async () => {
    const before = await store.findById("booths", boothId);
    const response = await request(app)
      .post(`/api/booths/${boothId}/visit`)
      .set(authorization(newAttendee.token));
    expect(response.status).toBe(200);
    expect(response.body.booth.traffic).toBe(Number(before.traffic || 0) + 1);
  });

  it("GET /api/applications", async () => {
    const response = await request(app).get("/api/applications").set(authorization(organizer.token));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.applications)).toBe(true);
  });

  it("GET /api/profiles/me", async () => {
    const response = await request(app).get("/api/profiles/me").set(authorization(exhibitor.token));
    expect(response.status).toBe(200);
    expect(response.body.profile.company).toBe("Nova Robotics");
  });

  it("PUT /api/profiles/me", async () => {
    const response = await request(app).put("/api/profiles/me").set(authorization(newExhibitor.token)).send({
      userId: organizer.user.id,
      company: "API Labs",
      category: "Developer Tools",
      description: "Contract testing tools for complex expo operations.",
      products: ["Sphere Test"],
      contact: "api-labs@example.test"
    });
    expect(response.status).toBe(200);
    expect(response.body.profile.userId).toBe(newExhibitor.user.id);
  });

  it("POST /api/events/:eventId/applications", async () => {
    const response = await request(app)
      .post(`/api/events/${eventId}/applications`)
      .set(authorization(newExhibitor.token))
      .send({ company: "API Labs", category: "Developer Tools", documents: ["company-profile.pdf"] });
    expect(response.status).toBe(201);
    applicationId = response.body.application.id;
  });

  it("PATCH /api/applications/:id", async () => {
    const response = await request(app)
      .patch(`/api/applications/${applicationId}`)
      .set(authorization(organizer.token))
      .send({ status: "approved" });
    expect(response.status).toBe(200);
    expect(response.body.application.status).toBe("approved");
  });

  it("GET /api/events/:eventId/exhibitors", async () => {
    const response = await request(app).get(`/api/events/${eventId}/exhibitors?q=Sphere`);
    expect(response.status).toBe(200);
    expect(response.body.exhibitors.some((profile) => profile.company === "API Labs")).toBe(true);
  });

  it("POST /api/messages", async () => {
    const response = await request(app).post("/api/messages").set(authorization(newExhibitor.token)).send({
      toUserId: organizer.user.id,
      eventId,
      body: "Please confirm the loading dock time."
    });
    expect(response.status).toBe(201);
    expect(response.body.message.body).toContain("loading dock");
  });

  it("GET /api/messages", async () => {
    const response = await request(app).get("/api/messages").set(authorization(newExhibitor.token));
    expect(response.status).toBe(200);
    expect(response.body.messages.length).toBe(1);
  });

  it("GET /api/notifications", async () => {
    const response = await request(app).get("/api/notifications").set(authorization(newAttendee.token));
    expect(response.status).toBe(200);
    expect(response.body.notifications.length).toBeGreaterThanOrEqual(2);
    notificationId = response.body.notifications[0].id;
  });

  it("PATCH /api/notifications/:id/read", async () => {
    const response = await request(app)
      .patch(`/api/notifications/${notificationId}/read`)
      .set(authorization(newAttendee.token));
    expect(response.status).toBe(200);
    expect(response.body.notification.read).toBe(true);
  });

  it("POST /api/feedback", async () => {
    const response = await request(app).post("/api/feedback").set(authorization(newAttendee.token)).send({
      eventId,
      rating: 5,
      category: "experience",
      message: "The contract expo workflow is clear and responsive."
    });
    expect(response.status).toBe(201);
  });

  it("GET /api/feedback", async () => {
    const response = await request(app).get("/api/feedback").set(authorization(organizer.token));
    expect(response.status).toBe(200);
    expect(response.body.feedback.some((item) => item.eventId === eventId)).toBe(true);
  });

  it("GET /api/events/:eventId/analytics", async () => {
    const response = await request(app)
      .get(`/api/events/${eventId}/analytics`)
      .set(authorization(organizer.token));
    expect(response.status).toBe(200);
    expect(response.body.analytics).toMatchObject({
      attendees: 1,
      exhibitorApplications: 1,
      approvedExhibitors: 1
    });
    expect(response.body.analytics.sessionPopularity[0].bookmarks).toBe(1);
  });

  it("GET /api/events/:eventId/analytics/report", async () => {
    const response = await request(app)
      .get(`/api/events/${eventId}/analytics/report`)
      .set(authorization(organizer.token));
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("text/csv");
    expect(response.text).toContain("Registered attendees");
    expect(response.text).toContain("Contract-first event operations");
  });

  it("DELETE /api/events/:id", async () => {
    const response = await request(app).delete(`/api/events/${eventId}`).set(authorization(organizer.token));
    expect(response.status).toBe(204);
    const missing = await request(app).get(`/api/events/${eventId}`);
    expect(missing.status).toBe(404);
  });
});
