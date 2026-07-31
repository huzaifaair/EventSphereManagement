import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api.js";

describe("api client", () => {
  afterEach(() => vi.restoreAllMocks());

  it("serializes JSON and returns response data", async () => {
    vi.stubGlobal("localStorage", { getItem: () => "token-1" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => ({ event: { id: "1" } })
    }));
    const result = await api("/events", { method: "POST", body: { title: "Expo" } });
    expect(result.event.id).toBe("1");
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/events"), expect.objectContaining({
      body: JSON.stringify({ title: "Expo" }),
      headers: expect.objectContaining({ Authorization: "Bearer token-1" })
    }));
  });

  it("surfaces server error messages", async () => {
    vi.stubGlobal("localStorage", { getItem: () => null });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false, status: 403, json: async () => ({ message: "Permission denied" })
    }));
    await expect(api("/private")).rejects.toThrow("Permission denied");
  });

  it("keeps field-level validation details on API errors", async () => {
    vi.stubGlobal("localStorage", { getItem: () => null });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        message: "Use at least 8 characters",
        errors: [{ field: "password", message: "Use at least 8 characters" }]
      })
    }));
    const error = await api("/auth/register").catch((caught) => caught);
    expect(error.status).toBe(400);
    expect(error.details[0].field).toBe("password");
  });
});
