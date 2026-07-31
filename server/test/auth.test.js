import { describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import { signToken } from "../src/auth.js";
import { config } from "../src/config.js";
import { registerSchema } from "../src/validation.js";

describe("authentication helpers", () => {
  it("creates an eight-hour signed role token", () => {
    const token = signToken({ id: "user-1", email: "a@example.com", role: "attendee" });
    const payload = jwt.verify(token, config.jwtSecret);
    expect(payload.sub).toBe("user-1");
    expect(payload.role).toBe("attendee");
    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
  });

  it("rejects weak passwords and missing consent", () => {
    const result = registerSchema.safeParse({
      name: "Aisha", email: "a@example.com", password: "weakpass", role: "attendee", consent: false
    });
    expect(result.success).toBe(false);
  });
});
