import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { PropertyDef } from "@/api/types";
import { PropertyCell } from "@/components/property-cell";
import { jsonResponse, renderWithProviders, requestUrl, stubFetch } from "@/test/harness";

afterEach(cleanup);

const formula: PropertyDef = {
  key: "label",
  name: "Label",
  format: "text",
  compute: { kind: "formula", expression: 'title + " / " + room' },
};

const rollup: PropertyDef = {
  key: "room_titles",
  name: "Room titles",
  format: "list",
  compute: { kind: "rollup", relation: "room", property: "title", aggregate: "list" },
};

function renderCell(property: PropertyDef, value: unknown, label: string) {
  return renderWithProviders(
    <PropertyCell
      spaceId="space"
      property={property}
      cell={{ value, label }}
      schedule={undefined}
      canEdit
      rowTitle="Monstera"
      description={`Formula: ${property.compute?.expression ?? "count"}`}
      onCommit={() => Promise.resolve({ ok: true })}
    />,
  );
}

describe("a calculated cell", () => {
  it("is read-only text with no editor to open", () => {
    renderCell(formula, "Monstera / kitchen", "Monstera / kitchen");
    expect(screen.queryByRole("button")).toBeNull();
    const cell = screen.getByText("Monstera / kitchen");
    const readOnly = cell.closest("[aria-readonly='true']");
    expect(readOnly).not.toBeNull();
    expect(readOnly).toHaveAttribute("title", "Formula: title + \" / \" + room");
  });

  it("renders a list rollup as its joined labels", () => {
    renderCell(rollup, ["Monstera", "Fern"], "Monstera, Fern");
    expect(screen.getByText("Monstera, Fern")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("does not change a stored cell's editor", () => {
    const stored: PropertyDef = { key: "room", name: "Room", format: "text" };
    renderCell(stored, "kitchen", "kitchen");
    expect(
      screen.getByRole("button", { name: /Edit Room for “Monstera”/ }),
    ).toBeInTheDocument();
  });
});

describe("a relation cell", () => {
  const parent: PropertyDef = {
    key: "parent",
    name: "Parent",
    format: "relation",
    target_type: "plant",
  };
  const id = "0199a0c0-0000-7000-8000-00000000000a";

  function renderRelation(targets?: { id: string; text: string }[]) {
    return renderWithProviders(
      <PropertyCell
        spaceId="space"
        property={parent}
        cell={{ value: id, label: "Monstera", targets }}
        schedule={undefined}
        canEdit
        rowTitle="Leaf"
        onCommit={() => Promise.resolve({ ok: true })}
      />,
    );
  }

  it("reads the target title with its preview text", () => {
    renderRelation([{ id, text: "2026-11-30" }]);
    expect(
      screen.getByRole("button", { name: /Edit Parent for “Leaf”/ }),
    ).toHaveTextContent("Monstera · 2026-11-30");
  });

  it("keeps the bare title when the property has no preview", () => {
    renderRelation();
    expect(
      screen.getByRole("button", { name: /Edit Parent for “Leaf”/ }),
    ).toHaveTextContent(/^Monstera$/);
  });
});

describe("a refused cell write", () => {
  const price: PropertyDef = { key: "price", name: "Price", format: "number" };

  function renderPrice(onCommit: (commit: { value: unknown }) => Promise<{ ok: boolean; message?: string }>) {
    return renderWithProviders(
      <PropertyCell
        spaceId="space"
        property={price}
        cell={{ value: 20, label: "20" }}
        schedule={undefined}
        canEdit
        rowTitle="Monstera"
        onCommit={onCommit}
      />,
    );
  }

  it("toasts the refusal and keeps the editor open and live", async () => {
    const sent: unknown[] = [];
    renderPrice((commit) => {
      sent.push(commit.value);
      return Promise.resolve(
        sent.length === 1
          ? { ok: false, message: "must be at most 500" }
          : { ok: true },
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /Edit Price for “Monstera”/ }));
    const input = await screen.findByLabelText("Price");
    fireEvent.change(input, { target: { value: "501" } });
    fireEvent.keyDown(input, { key: "Enter" });

    // The sentence is a danger toast, not a block that grows the row.
    const toast = await screen.findByRole("alert");
    expect(toast).toHaveTextContent("must be at most 500");
    expect(screen.getByLabelText("Price")).toBeInTheDocument();

    // The refused field accepts a new commit rather than staying settled.
    const corrected = screen.getByLabelText("Price");
    fireEvent.change(corrected, { target: { value: "20" } });
    fireEvent.keyDown(corrected, { key: "Enter" });

    await waitFor(() => expect(sent).toEqual([501, 20]));
    await waitFor(() => expect(screen.queryByLabelText("Price")).toBeNull());
  });
});

describe("a floating editor", () => {
  it("returns focus to its cell when it closes", async () => {
    const select: PropertyDef = {
      key: "room",
      name: "Room",
      format: "select",
      options: [{ key: "kitchen", name: "Kitchen", color: "red" }],
    };
    renderWithProviders(
      <>
        {/* The toolbar control the reader touched before the cell. */}
        <button type="button">Columns</button>
        <PropertyCell
          spaceId="space"
          property={select}
          cell={{ value: "kitchen", label: "Kitchen" }}
          schedule={undefined}
          canEdit
          rowTitle="Monstera"
          onCommit={() => Promise.resolve({ ok: true })}
        />
      </>,
    );

    act(() => screen.getByRole("button", { name: "Columns" }).focus());
    const cell = screen.getByRole("button", { name: /Edit Room for “Monstera”/ });
    act(() => cell.focus());
    fireEvent.click(cell);

    const editor = await screen.findByLabelText("Room editor for “Monstera”");
    fireEvent.keyDown(editor, { key: "Escape" });

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Edit Room for “Monstera”/ })).toHaveFocus(),
    );
  });
});

describe("a member cell", () => {
  const person = "0199f2c1-3333-7c2e-9b1d-2a4f6e8c0a1b";
  const caretaker: PropertyDef = { key: "caretaker", name: "Caretaker", format: "member" };

  it("shows the server's name and writes the id the person stands for", async () => {
    stubFetch((input) => {
      const url = requestUrl(input);
      if (url.endsWith("/api/spaces/space")) {
        return jsonResponse({
          id: "space",
          name: "Garden",
          icon: null,
          accent: null,
          timezone: "UTC",
          created_at: "2026-11-20T12:00:00Z",
          role: "editor",
          members: [
            { user: person, name: "Ada Lovelace", email: "ada@example.com", role: "owner" },
          ],
          type_count: 1,
        });
      }
      throw new Error(`unexpected request: ${url}`);
    });
    const commits: { value: unknown; label: string }[] = [];
    renderWithProviders(
      <PropertyCell
        spaceId="space"
        property={caretaker}
        cell={{ value: null, label: "" }}
        schedule={undefined}
        canEdit
        rowTitle="Monstera"
        onCommit={(commit) => {
          commits.push(commit);
          return Promise.resolve({ ok: true });
        }}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Edit Caretaker for “Monstera”/ }),
    );
    fireEvent.click(await screen.findByRole("button", { name: /Ada Lovelace/ }));

    await waitFor(() =>
      expect(commits).toEqual([{ value: person, label: "Ada Lovelace" }]),
    );
  });
});
