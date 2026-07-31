import bcrypt from "bcryptjs";

export async function seedStore(store) {
  if (await store.findOne("users", { email: "organizer@eventsphere.dev" })) return;
  const password = await bcrypt.hash("Password123!", 12);
  const organizer = await store.create("users", {
    name: "Zara Khan", email: "organizer@eventsphere.dev", password, role: "organizer", consent: true
  });
  const exhibitor = await store.create("users", {
    name: "Omar Raza", email: "exhibitor@eventsphere.dev", password, role: "exhibitor", consent: true
  });
  const attendee = await store.create("users", {
    name: "Aisha Malik", email: "attendee@eventsphere.dev", password, role: "attendee", consent: true
  });
  const event = await store.create("events", {
    title: "FutureTech Expo 2026",
    slug: "futuretech-expo-2026",
    date: "2026-10-16T09:00:00.000Z",
    endDate: "2026-10-18T18:00:00.000Z",
    location: "Expo Centre Lahore",
    description: "Three days of robotics, AI, green mobility and the people building tomorrow.",
    theme: "Intelligence in motion",
    category: "Technology",
    capacity: 2400,
    status: "published",
    organizerId: organizer.id,
    accent: "#b9ff4a"
  });
  const session = await store.create("sessions", {
    eventId: event.id,
    title: "Opening keynote: The next intelligent decade",
    speaker: "Dr. Sana Qureshi",
    topic: "Responsible AI",
    location: "Atlas Stage",
    startsAt: "2026-10-16T10:00:00.000Z",
    endsAt: "2026-10-16T11:00:00.000Z",
    capacity: 400
  });
  await store.create("sessions", {
    eventId: event.id,
    title: "Robotics that leave the lab",
    speaker: "Haris Ahmed",
    topic: "Robotics",
    location: "Orbit Room",
    startsAt: "2026-10-16T12:00:00.000Z",
    endsAt: "2026-10-16T13:00:00.000Z",
    capacity: 180
  });
  await store.create("booths", { eventId: event.id, code: "A-01", zone: "AI Avenue", size: "6x6m", status: "reserved", exhibitorId: exhibitor.id, traffic: 312 });
  await store.create("booths", { eventId: event.id, code: "A-02", zone: "AI Avenue", size: "3x3m", status: "available", traffic: 0 });
  await store.create("booths", { eventId: event.id, code: "R-11", zone: "Robotics Row", size: "6x3m", status: "available", traffic: 0 });
  await store.create("profiles", {
    userId: exhibitor.id, company: "Nova Robotics", category: "Robotics",
    description: "Autonomous inspection robots designed for safer industrial work.",
    products: ["Scout X1", "Nova Vision"], contact: "hello@novarobotics.dev", staff: ["Omar Raza", "Mina Ali"]
  });
  await store.create("applications", {
    eventId: event.id, userId: exhibitor.id, company: "Nova Robotics",
    category: "Robotics", documents: ["company-profile.pdf"], status: "pending"
  });
  await store.create("registrations", { eventId: event.id, userId: attendee.id, type: "event", status: "confirmed" });
  await store.create("registrations", { eventId: event.id, userId: attendee.id, sessionId: session.id, type: "bookmark", status: "active" });
  await store.create("notifications", {
    userId: attendee.id, message: "Your FutureTech Expo pass is confirmed.", read: false, type: "registration"
  });
  await store.create("feedback", {
    userId: attendee.id, eventId: event.id, rating: 5, category: "experience",
    message: "The schedule is clear and easy to plan around.", status: "new"
  });
}
