import mongoose from "mongoose";

const options = { timestamps: true, versionKey: false };
const flexible = (definition) => new mongoose.Schema(definition, { ...options, strict: false });

const userSchema = flexible({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, index: true },
  password: { type: String, required: true, select: true },
  role: { type: String, enum: ["organizer", "exhibitor", "attendee"], required: true },
  consent: { type: Boolean, default: false },
  resetToken: String,
  resetExpires: Date
});

export const models = {
  users: mongoose.models.User || mongoose.model("User", userSchema),
  events: mongoose.models.Event || mongoose.model("Event", flexible({ title: { type: String, required: true }, date: Date, status: String })),
  sessions: mongoose.models.Session || mongoose.model("Session", flexible({ eventId: { type: String, index: true }, title: String })),
  booths: mongoose.models.Booth || mongoose.model("Booth", flexible({ eventId: { type: String, index: true }, code: String })),
  applications: mongoose.models.Application || mongoose.model("Application", flexible({ eventId: { type: String, index: true }, userId: String })),
  registrations: mongoose.models.Registration || mongoose.model("Registration", flexible({ eventId: String, userId: String, type: String })),
  profiles: mongoose.models.Profile || mongoose.model("Profile", flexible({ userId: { type: String, index: true }, company: String })),
  messages: mongoose.models.Message || mongoose.model("Message", flexible({ fromUserId: String, toUserId: String, body: String })),
  feedback: mongoose.models.Feedback || mongoose.model("Feedback", flexible({ userId: String, message: String })),
  notifications: mongoose.models.Notification || mongoose.model("Notification", flexible({ userId: String, message: String, read: Boolean }))
};
