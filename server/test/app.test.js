import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { MemoryStore } from "../src/db/store.js";
import { seedStore } from "../src/db/seed.js";

let app;
let store;

beforeEach(async () => {
  store = new MemoryStore();
  await seedStore(store);
  app = createApp({ store });
});

const login = async (email = "organizer@eventsphere.dev") => {
  const response = await request(app).post("/api/auth/login").send({ email, password: "Password123!" });
  return response.body.token;
};

describe("EventSphere API integration", () => {
  it("explains the API root and health URLs", async () => {
    const root = await request(app).get("/");
    const apiRoot = await request(app).get("/api");
    expect(root.status).toBe(200);
    expect(root.body).toMatchObject({ name: "EventSphere API", status: "running", health: "/api/health" });
    expect(apiRoot.status).toBe(200);
    expect(apiRoot.body.routes.health).toBe("/api/health");
  });

  it("returns actionable registration validation errors", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Huzaifa",
      email: "huzaifa@example.com",
      password: "short1",
      role: "attendee",
      consent: true
    });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Use at least 8 characters");
    expect(response.body.errors).toContainEqual({ field: "password", message: "Use at least 8 characters" });
  });

  it("logs in and returns a safe user", async () => {
    const response = await request(app).post("/api/auth/login")
      .send({ email: "attendee@eventsphere.dev", password: "Password123!" });
    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe("attendee");
    expect(response.body.user.password).toBeUndefined();
  });

  it("allows organizers to create an expo and blocks attendees", async () => {
    const payload = {
      title: "Design Futures 2027",
      date: "2027-02-14",
      location: "Karachi Expo Centre",
      description: "A practical showcase of industrial and digital design.",
      theme: "Made for tomorrow",
      status: "published"
    };
    const organizerToken = await login();
    const created = await request(app).post("/api/events").set("Authorization", `Bearer ${organizerToken}`).send(payload);
    expect(created.status).toBe(201);
    expect(created.body.event.title).toBe(payload.title);
    const attendeeToken = await login("attendee@eventsphere.dev");
    const blocked = await request(app).post("/api/events").set("Authorization", `Bearer ${attendeeToken}`).send(payload);
    expect(blocked.status).toBe(403);
  });

  it("registers an attendee once and toggles a session bookmark", async () => {
    const token = await login("attendee@eventsphere.dev");
    const event = (await store.find("events"))[0];
    const session = (await store.find("sessions"))[0];
    const registered = await request(app).post(`/api/events/${event.id}/register`).set("Authorization", `Bearer ${token}`);
    expect(registered.status).toBe(200);
    const firstToggle = await request(app)
      .post(`/api/events/${event.id}/sessions/${session.id}/bookmark`)
      .set("Authorization", `Bearer ${token}`);
    expect(firstToggle.body.bookmarked).toBe(false);
    const secondToggle = await request(app)
      .post(`/api/events/${event.id}/sessions/${session.id}/bookmark`)
      .set("Authorization", `Bearer ${token}`);
    expect(secondToggle.body.bookmarked).toBe(true);
  });

  it("approves an exhibitor application and updates analytics", async () => {
    const token = await login();
    const application = (await store.find("applications"))[0];
    const approved = await request(app).patch(`/api/applications/${application.id}`)
      .set("Authorization", `Bearer ${token}`).send({ status: "approved" });
    expect(approved.status).toBe(200);
    const analytics = await request(app).get(`/api/events/${application.eventId}/analytics`)
      .set("Authorization", `Bearer ${token}`);
    expect(analytics.body.analytics.approvedExhibitors).toBe(1);
  });
});
