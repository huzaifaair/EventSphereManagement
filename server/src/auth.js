import jwt from "jsonwebtoken";
import { config } from "./config.js";

export const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role, email: user.email }, config.jwtSecret, { expiresIn: "8h" });

export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ message: "Authentication required" });
  try {
    req.auth = jwt.verify(token, config.jwtSecret);
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired session" });
  }
}

export function optionalAuth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return next();
  try {
    req.auth = jwt.verify(token, config.jwtSecret);
  } catch {
    req.auth = null;
  }
  return next();
}

export const allowRoles = (...roles) => [
  requireAuth,
  (req, res, next) => roles.includes(req.auth.role)
    ? next()
    : res.status(403).json({ message: "You do not have permission to perform this action" })
];

export const publicUser = (user) => {
  if (!user) return null;
  const { password, resetToken, resetExpires, ...safe } = user;
  return safe;
};
