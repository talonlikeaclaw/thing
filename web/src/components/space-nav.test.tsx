import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Role, TypeSummary } from "@/api/types";
import { SpaceNav } from "@/components/space-nav";
import { PaletteProvider } from "@/components/palette-context";
import { QuickCaptureProvider } from "@/components/quick-capture";
import { ShortcutsProvider } from "@/components/shortcut-context";
import { jsonResponse, renderWithProviders, requestUrl, stubFetch } from "@/test/harness";

const types: TypeSummary[] = [
  {
    key: "plant",
    name: "Plant",
    name_plural: "Plants",
    description: "",
    schedule: false,
    property_count: 2,
    object_count: 4,
  },
];

function renderNav(role: Role = "owner") {
  stubFetch((input) => {
    const url = requestUrl(input);
    if (url.endsWith("/api/auth/me")) {
      return jsonResponse({ id: "u1", email: "a@b.c", name: "Talen" });
    }
    if (url.endsWith("/api/spaces")) {
      return jsonResponse([]);
    }
    if (url.endsWith("/api/spaces/s1/agenda?days=14")) {
      return jsonResponse({ today: "2026-11-29", timezone: "UTC", rows: [], later_count: 0 });
    }
    if (url.endsWith("/api/spaces/s1")) {
      return jsonResponse({
        id: "s1",
        name: "Garden",
        icon: "🪴",
        accent: null,
        timezone: "UTC",
        created_at: "2026-10-01T12:00:00Z",
        role,
        members: [],
        type_count: types.length,
      });
    }
    throw new Error(`unstubbed ${url}`);
  });

  return renderWithProviders(
    <PaletteProvider open={() => undefined} isOpen={false}>
      <ShortcutsProvider open={() => undefined}>
        <QuickCaptureProvider spaceId="s1">
          <SpaceNav spaceId="s1" types={types} role={role} />
        </QuickCaptureProvider>
      </ShortcutsProvider>
    </PaletteProvider>,
    { route: "/s/s1" },
  );
}

describe("TypesList in the space navigation", () => {
  it("opens the type form from the rail header and the editor from the row pencil", () => {
    renderNav();

    expect(screen.getByRole("link", { name: "New type" })).toHaveAttribute(
      "href",
      "/s/s1/schema?new=type",
    );
    expect(screen.getByRole("link", { name: "Edit Plant" })).toHaveAttribute(
      "href",
      "/s/s1/schema?type=plant#type-editor",
    );
  });

  it("carries the same create and edit actions in the phone sheet", async () => {
    renderNav();

    fireEvent.click(
      await screen.findByRole("button", { name: "Space menu for Garden" }),
    );
    const sheet = await screen.findByRole("dialog");

    expect(within(sheet).getByRole("link", { name: "New type" })).toHaveAttribute(
      "href",
      "/s/s1/schema?new=type",
    );
    expect(within(sheet).getByRole("link", { name: "Edit Plant" })).toHaveAttribute(
      "href",
      "/s/s1/schema?type=plant#type-editor",
    );
  });

  it("gives a viewer no create or edit action", () => {
    renderNav("viewer");

    expect(screen.queryByRole("link", { name: "New type" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Edit Plant" })).toBeNull();
    expect(screen.getByRole("link", { name: /Plants/ })).toBeInTheDocument();
  });
});
