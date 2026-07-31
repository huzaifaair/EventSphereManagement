// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DashboardSkeleton, InlineLoader, PageLoader } from "./Loaders.jsx";

afterEach(cleanup);

describe("professional loading states", () => {
  it("announces full-page progress accessibly", () => {
    render(<PageLoader label="Restoring workspace" detail="Loading secure data" />);
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-busy")).toBe("true");
    expect(status.textContent).toContain("Restoring workspace");
  });

  it("provides contextual inline progress", () => {
    render(<InlineLoader label="Signing in" />);
    expect(screen.getByRole("status").textContent).toContain("Signing in");
  });

  it("labels dashboard skeletons by role", () => {
    render(<DashboardSkeleton role="organizer" />);
    expect(screen.getByRole("status").getAttribute("aria-label")).toBe("Loading organizer data");
  });
});
