import crypto from "node:crypto";
import express from "express";
import bcrypt from "bcryptjs";
import { allowRoles, publicUser, requireAuth, signToken } from "../auth.js";
import { loginSchema, registerSchema, validate } from "../validation.js";

export const authRouter = express.Router();

authRouter.post("/register", validate(registerSchema), async (req, res) => {
  const store = req.app.get("store");
  const email = req.validated.email.toLowerCase();
  if (await store.findOne("users", { email })) {
    return res.status(409).json({ message: "An account with this email already exists" });
  }
  const user = await store.create("users", {
    ...req.validated,
    email,
    password: await bcrypt.hash(req.validated.password, 12)
  });
  return res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

authRouter.post("/login", validate(loginSchema), async (req, res) => {
  const store = req.app.get("store");
  const user = await store.findOne("users", { email: req.validated.email.toLowerCase() });
  if (!user || !(await bcrypt.compare(req.validated.password, user.password))) {
    return res.status(401).json({ message: "Email or password is incorrect" });
  }
  return res.json({ token: signToken(user), user: publicUser(user) });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await req.app.get("store").findById("users", req.auth.sub);
  if (!user) return res.status(404).json({ message: "Account not found" });
  return res.json({ user: publicUser(user) });
});

authRouter.post("/forgot-password", async (req, res) => {
  const store = req.app.get("store");
  const user = await store.findOne("users", { email: String(req.body.email || "").toLowerCase() });
  if (!user) return res.json({ message: "If the account exists, reset instructions have been prepared." });
  const resetToken = crypto.randomBytes(24).toString("hex");
  await store.updateById("users", user.id, {
    resetToken: crypto.createHash("sha256").update(resetToken).digest("hex"),
    resetExpires: new Date(Date.now() + 30 * 60 * 1000).toISOString()
  });
  return res.json({
    message: "Reset instructions prepared.",
    ...(process.env.NODE_ENV === "production" ? {} : { resetToken })
  });
});

authRouter.post("/reset-password", async (req, res) => {
  const tokenHash = crypto.createHash("sha256").update(String(req.body.token || "")).digest("hex");
  const users = await req.app.get("store").find("users");
  const user = users.find((item) => item.resetToken === tokenHash && new Date(item.resetExpires) > new Date());
  if (!user || String(req.body.password || "").length < 8) {
    return res.status(400).json({ message: "The reset link is invalid or the new password is too short" });
  }
  await req.app.get("store").updateById("users", user.id, {
    password: await bcrypt.hash(req.body.password, 12),
    resetToken: null,
    resetExpires: null
  });
  return res.json({ message: "Password updated successfully" });
});

authRouter.get("/users", ...allowRoles("organizer"), async (req, res) => {
  const users = await req.app.get("store").find("users");
  return res.json({ users: users.map(publicUser) });
});
