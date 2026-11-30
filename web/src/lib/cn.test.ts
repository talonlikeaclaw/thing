import { describe, expect, it } from "vitest";

import { cn } from "@/lib/cn";

describe("cn", () => {
  it("keeps a text colour beside a theme size step", () => {
    expect(cn("bg-accent text-accent-ink", "text-data")).toContain("text-accent-ink");
    expect(cn("text-ink", "text-small")).toBe("text-ink text-small");
  });

  it("still lets a later size win", () => {
    expect(cn("text-small", "text-data")).toBe("text-data");
    expect(cn("text-data", "text-label")).toBe("text-label");
  });

  it("keeps two text colours conflicting", () => {
    expect(cn("text-ink", "text-muted")).toBe("text-muted");
  });

  it("resolves the theme radii against a pill", () => {
    expect(cn("rounded-full", "rounded-card-lg")).toBe("rounded-card-lg");
    expect(cn("rounded-field", "rounded-sheet")).toBe("rounded-sheet");
  });
});
