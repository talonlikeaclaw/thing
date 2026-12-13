import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PropertyDef, RelationTarget } from "@/api/types";
import { PropertyField } from "@/components/property-field";
import { jsonResponse, renderWithProviders, requestUrl, stubFetch } from "@/test/harness";

const parent: PropertyDef = {
  key: "parent",
  name: "Parent",
  format: "relation",
  target_type: "plant",
};

const target = "0199a0c0-0000-7000-8000-00000000000a";

function renderRelation(targets?: RelationTarget[]) {
  stubFetch((input) => {
    const url = requestUrl(input);
    if (url.endsWith("/api/spaces/s1/types")) {
      return jsonResponse([]);
    }
    throw new Error(`unstubbed ${url}`);
  });
  return renderWithProviders(
    <PropertyField
      spaceId="s1"
      property={parent}
      value={target}
      label="Monstera"
      targets={targets}
      canEdit
      onChange={() => undefined}
      onInvalid={() => undefined}
    />,
  );
}

describe("a relation field", () => {
  it("reads the target title with its preview text", () => {
    renderRelation([{ id: target, text: "2026-11-30" }]);
    expect(screen.getByTitle("Monstera · 2026-11-30")).toBeInTheDocument();
    expect(screen.getByText(/2026-11-30/)).toBeInTheDocument();
  });

  it("keeps the bare title when the property has no preview", () => {
    renderRelation();
    expect(screen.getByTitle("Monstera")).toBeInTheDocument();
    expect(screen.queryByText(/·/)).not.toBeInTheDocument();
  });
});
