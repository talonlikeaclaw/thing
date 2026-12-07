import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PropertyDef, TypeDef, ViewDef } from "@/api/types";
import { AddPropertyDialog } from "@/components/add-property";
import { jsonResponse, renderWithProviders, requestUrl, stubFetch } from "@/test/harness";

const table: ViewDef = {
  key: "all",
  name: "All",
  kind: "table",
  sorts: [],
  filter: { op: "and", conditions: [] },
  columns: ["title"],
  widths: {},
};

const board: ViewDef = {
  ...table,
  key: "board",
  name: "Board",
  kind: "board",
  columns: [],
  group_by: "room",
};

const tree: ViewDef = {
  ...table,
  key: "tree",
  name: "Tree",
  kind: "tree",
  parent_property: "parent",
};

function album(properties: TypeDef["properties"] = []): TypeDef {
  return {
    key: "album",
    name: "Album",
    name_plural: "Albums",
    description: "",
    schedule: false,
    properties,
    views: [table],
    default_view: "all",
  };
}

function artistType(): TypeDef {
  return {
    key: "artist",
    name: "Artist",
    name_plural: "Artists",
    description: "",
    schedule: false,
    properties: [],
    views: [table],
    default_view: "all",
  };
}

const room: PropertyDef = { key: "room", name: "Room", format: "text" };
const artist: PropertyDef = { key: "artist", name: "Artist", format: "text" };

interface Call {
  method: string;
  url: string;
  body: Record<string, unknown> | null;
}

/** The whole request log, so a test can assert order and reuse. */
function logCalls(): Call[] {
  return [];
}

describe("AddPropertyDialog", () => {
  it("adds an existing library property to the type from a record", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (method === "PATCH") {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push({ method, url, body });
        return jsonResponse(album([{ key: "artist", required: false, featured: true }]));
      }
      if (url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    const onClose = vi.fn();
    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album([{ key: "room", required: false, featured: true }])}
        library={[room, artist]}
        onClose={onClose}
      />,
    );

    // The record surface omits the view: no column stage is promised.
    expect(screen.queryByText("Add the column to this view")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Existing" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      method: "PATCH",
      url: "/api/spaces/s1/types/album",
      body: {
        properties: [
          { key: "room", required: false, featured: true },
          { key: "artist", required: false, featured: true },
        ],
      },
    });
  });

  it("appends a new field to the record layout", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (method === "PATCH") {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push({ method, url, body });
        return jsonResponse(album([{ key: "artist", required: false, featured: true }]));
      }
      if (url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album([{ key: "room", required: false, featured: true }])}
        library={[room, artist]}
        layout={{ fields: ["room"] }}
        onClose={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]?.body).toMatchObject({
      properties: [
        { key: "room", required: false, featured: true },
        { key: "artist", required: false, featured: true },
      ],
      layout: { fields: ["room", "artist"] },
    });
  });

  it("adds the column to the view when the table passes one", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (method === "PATCH") {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push({ method, url, body });
        if (url.includes("/views/all")) {
          return jsonResponse(album([{ key: "artist", required: false, featured: true }]));
        }
        return jsonResponse(album([{ key: "artist", required: false, featured: true }]));
      }
      if (url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album([{ key: "room", required: false, featured: true }])}
        library={[room, artist]}
        view={table}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByText("Add the column to this view")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add to table" }));

    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]).toMatchObject({
      method: "PATCH",
      url: "/api/spaces/s1/types/album/views/all",
      body: { columns: ["title", "artist"] },
    });
  });

  it("never asks a board for a column", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (method === "PATCH") {
        calls.push({
          method,
          url,
          body: JSON.parse(String(init?.body)) as Record<string, unknown>,
        });
        return jsonResponse(album([{ key: "artist", required: false, featured: true }]));
      }
      if (url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album([{ key: "room", required: false, featured: true }])}
        library={[room, artist]}
        view={board}
        onClose={() => undefined}
      />,
    );

    expect(screen.queryByLabelText("Show in Board")).not.toBeInTheDocument();
    expect(screen.queryByText("Add the column to this view")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      "PATCH /api/spaces/s1/types/album",
    ]);
  });

  it("offers a tree's column off by default and writes it only when asked", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (method === "PATCH") {
        calls.push({
          method,
          url,
          body: JSON.parse(String(init?.body)) as Record<string, unknown>,
        });
        return jsonResponse(album([{ key: "artist", required: false, featured: true }]));
      }
      if (url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album([{ key: "room", required: false, featured: true }])}
        library={[room, artist]}
        view={tree}
        onClose={() => undefined}
      />,
    );

    const choice = screen.getByRole("checkbox", { name: "Show in Tree" });
    expect(choice).not.toBeChecked();
    expect(screen.queryByText("Add the column to this view")).not.toBeInTheDocument();

    fireEvent.click(choice);
    expect(screen.getByText("Add the column to this view")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add to view" }));

    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]).toMatchObject({
      method: "PATCH",
      url: "/api/spaces/s1/types/album/views/tree",
      body: { columns: ["title", "artist"] },
    });
  });

  it("creates a select with its options in one pass", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (method === "GET" && url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/properties")) {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push({ method, url, body });
        return jsonResponse(
          {
            key: "status",
            name: "Status",
            format: "select",
            options: [{ key: "planted", name: "Planted", color: "#c8d96b" }],
          },
          201,
        );
      }
      if (method === "PATCH" && url.endsWith("/api/spaces/s1/types/album")) {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push({ method, url, body });
        return jsonResponse(album([{ key: "status", required: false, featured: true }]));
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    const onClose = vi.fn();
    renderWithProviders(
      <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={onClose} />,
    );

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Status" } });
    fireEvent.click(screen.getByRole("radio", { name: "Select" }));
    fireEvent.change(screen.getByLabelText("New option name"), {
      target: { value: "Planted" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add option" }));
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls[0]?.body).toMatchObject({
      name: "Status",
      format: "select",
      options: [{ name: "Planted", color: "#c8d96b" }],
    });
  });

  it("fills the last format row and reveals the chosen format's settings", async () => {
    const scroll = vi.fn();
    const original = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = scroll;
    stubFetch((input) => {
      const url = requestUrl(input);
      if (url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      throw new Error(`unstubbed ${url}`);
    });

    try {
      renderWithProviders(
        <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={vi.fn()} />,
      );

      const grid = screen.getByRole("radiogroup", { name: "Format" });
      const cards = within(grid).getAllByRole("radio");
      expect(cards).toHaveLength(15);
      expect(cards[cards.length - 1]).toHaveClass("col-span-2", "sm:col-span-1");

      fireEvent.click(screen.getByRole("radio", { name: "Number" }));
      expect(screen.getByRole("radio", { name: "Number" })).toHaveAttribute(
        "aria-checked",
        "true",
      );
      await waitFor(() => expect(scroll).toHaveBeenCalled());
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });

  it("creates a relation to a new type in one flow", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      const body =
        init?.body === undefined
          ? null
          : (JSON.parse(String(init.body)) as Record<string, unknown>);
      if (method === "GET" && url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/types")) {
        calls.push({ method, url, body });
        return jsonResponse(artistType(), 201);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/properties")) {
        calls.push({ method, url, body });
        return jsonResponse(
          {
            key: "artist",
            name: "Artist",
            format: "relation",
            target_type: "artist",
            multi: true,
          },
          201,
        );
      }
      if (method === "PATCH" && url.endsWith("/api/spaces/s1/types/album")) {
        calls.push({ method, url, body });
        return jsonResponse(album([{ key: "artist", required: false, featured: true }]));
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    const onClose = vi.fn();
    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album()}
        library={[]}
        onClose={onClose}
      />,
    );

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Artist" } });
    fireEvent.click(screen.getByRole("radio", { name: "Relation" }));
    fireEvent.change(screen.getByLabelText("Type name"), {
      target: { value: "Artist" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      "POST /api/spaces/s1/types",
      "POST /api/spaces/s1/properties",
      "PATCH /api/spaces/s1/types/album",
    ]);
    expect(calls[0]?.body).toMatchObject({ name: "Artist" });
    expect(calls[1]?.body).toMatchObject({
      name: "Artist",
      format: "relation",
      target_type: "artist",
      multi: true,
    });
  });

  it("retries from the failed type stage without creating a second type", async () => {
    const calls = logCalls();
    let typeAttempts = 0;
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      const body =
        init?.body === undefined
          ? null
          : (JSON.parse(String(init.body)) as Record<string, unknown>);
      if (method === "GET" && url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/types")) {
        calls.push({ method, url, body });
        typeAttempts += 1;
        if (typeAttempts === 1) {
          return jsonResponse(
            { error: { code: "internal", message: "The server failed." } },
            500,
          );
        }
        return jsonResponse(artistType(), 201);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/properties")) {
        calls.push({ method, url, body });
        return jsonResponse(
          {
            key: "artist",
            name: "Artist",
            format: "relation",
            target_type: "artist",
            multi: true,
          },
          201,
        );
      }
      if (method === "PATCH" && url.endsWith("/api/spaces/s1/types/album")) {
        calls.push({ method, url, body });
        return jsonResponse(album([{ key: "artist", required: false, featured: true }]));
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    const onClose = vi.fn();
    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album()}
        library={[]}
        onClose={onClose}
      />,
    );

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Artist" } });
    fireEvent.click(screen.getByRole("radio", { name: "Relation" }));
    fireEvent.change(screen.getByLabelText("Type name"), {
      target: { value: "Artist" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    expect(await screen.findByText("Could not create the type.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(calls.map((call) => call.url)).toEqual(["/api/spaces/s1/types"]);

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      "POST /api/spaces/s1/types",
      "POST /api/spaces/s1/types",
      "POST /api/spaces/s1/properties",
      "PATCH /api/spaces/s1/types/album",
    ]);
    expect(typeAttempts).toBe(2);
  });

  it("creates a formula property with its result type and expression", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      const body =
        init?.body === undefined
          ? null
          : (JSON.parse(String(init.body)) as Record<string, unknown>);
      if (method === "GET" && url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/properties")) {
        calls.push({ method, url, body });
        return jsonResponse(
          {
            key: "days_since_watered",
            name: "Days since watered",
            format: "number",
            compute: body?.compute,
          },
          201,
        );
      }
      if (method === "PATCH" && url.endsWith("/api/spaces/s1/types/album")) {
        calls.push({ method, url, body });
        return jsonResponse(
          album([{ key: "days_since_watered", required: false, featured: true }]),
        );
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    const onClose = vi.fn();
    renderWithProviders(
      <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={onClose} />,
    );

    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Days since watered" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "Formula" }));
    fireEvent.change(screen.getByLabelText("Expression"), {
      target: { value: "days(last_completed_at, today())" },
    });
    fireEvent.click(screen.getByRole("combobox", { name: "Result type" }));
    const number = await screen.findByRole("option", { name: "Number" });
    fireEvent.pointerDown(number, { pointerType: "mouse" });
    fireEvent.click(number);
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls[0]?.body).toEqual({
      name: "Days since watered",
      format: "number",
      compute: {
        kind: "formula",
        expression: "days(last_completed_at, today())",
      },
    });
    expect(calls[1]?.method).toBe("PATCH");
  });

  it("carries a unique rule on a text property", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      const body =
        init?.body === undefined
          ? null
          : (JSON.parse(String(init.body)) as Record<string, unknown>);
      if (method === "GET" && url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/properties")) {
        calls.push({ method, url, body });
        return jsonResponse(
          { key: "code", name: "Code", format: "text", validation: body?.validation },
          201,
        );
      }
      if (method === "PATCH" && url.endsWith("/api/spaces/s1/types/album")) {
        calls.push({ method, url, body });
        return jsonResponse(album([{ key: "code", required: false, featured: true }]));
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    const onClose = vi.fn();
    renderWithProviders(
      <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={onClose} />,
    );

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Code" } });
    // The sheet's relation cardinality defaults to several targets; a text
    // property still offers uniqueness.
    fireEvent.click(screen.getByText("Validation", { selector: "summary" }));
    fireEvent.click(screen.getByLabelText("One record per value"));
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls[0]?.body).toEqual({
      name: "Code",
      format: "text",
      validation: { unique: true },
    });
  });

  it("derives a rollup's result type from its aggregate", async () => {
    const calls = logCalls();
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      const body =
        init?.body === undefined
          ? null
          : (JSON.parse(String(init.body)) as Record<string, unknown>);
      if (method === "GET" && url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/properties")) {
        calls.push({ method, url, body });
        return jsonResponse(
          {
            key: "related_titles",
            name: "Related titles",
            format: "list",
            compute: body?.compute,
          },
          201,
        );
      }
      if (method === "PATCH" && url.endsWith("/api/spaces/s1/types/album")) {
        calls.push({ method, url, body });
        return jsonResponse(
          album([{ key: "related_titles", required: false, featured: true }]),
        );
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    const onClose = vi.fn();
    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album([{ key: "related_plant", required: false, featured: true }])}
        library={[
          {
            key: "related_plant",
            name: "Related plant",
            format: "relation",
            target_type: "artist",
          },
          { key: "height", name: "Height", format: "number" },
        ]}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "New" }));
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Related titles" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "Summary" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Aggregate" }));
    const list = await screen.findByRole("option", { name: "List" });
    fireEvent.pointerDown(list, { pointerType: "mouse" });
    fireEvent.click(list);

    expect(
      screen.queryByRole("combobox", { name: "Result type" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Follows the aggregate and the linked property."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls[0]?.body).toEqual({
      name: "Related titles",
      format: "list",
      compute: {
        kind: "rollup",
        relation: "related_plant",
        aggregate: "list",
        property: "title",
      },
    });
  });

  it("offers a currency for a sum but never for a count", async () => {
    stubFetch((input) => {
      const url = requestUrl(input);
      if (url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      throw new Error(`unstubbed ${url}`);
    });

    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album([{ key: "related_plant", required: false, featured: true }])}
        library={[
          {
            key: "related_plant",
            name: "Related plant",
            format: "relation",
            target_type: "artist",
          },
          { key: "height", name: "Height", format: "number" },
        ]}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "New" }));
    fireEvent.click(screen.getByRole("radio", { name: "Summary" }));
    fireEvent.click(screen.getByText("Display"));
    expect(screen.queryByLabelText("Currency")).toBeNull();
    expect(screen.queryByLabelText("Decimals")).toBeNull();

    fireEvent.click(screen.getByRole("combobox", { name: "Aggregate" }));
    const sum = await screen.findByRole("option", { name: "Sum" });
    fireEvent.pointerDown(sum, { pointerType: "mouse" });
    fireEvent.click(sum);

    expect(await screen.findByLabelText("Currency")).toBeInTheDocument();
    expect(screen.getByLabelText("Decimals")).toBeInTheDocument();
  });

  it("shows a server refusal at the member stage", async () => {
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      const body =
        init?.body === undefined
          ? null
          : (JSON.parse(String(init.body)) as Record<string, unknown>);
      if (method === "GET" && url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/properties")) {
        return jsonResponse(
          {
            key: "days_since_watered",
            name: "Days since watered",
            format: "number",
            compute: body?.compute,
          },
          201,
        );
      }
      if (method === "PATCH" && url.endsWith("/api/spaces/s1/types/album")) {
        return jsonResponse(
          {
            error: {
              code: "validation",
              message: "days(last_completed_at) is not a stored property of this type",
            },
          },
          422,
        );
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    renderWithProviders(
      <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={vi.fn()} />,
    );

    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Days since watered" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "Formula" }));
    fireEvent.change(screen.getByLabelText("Expression"), {
      target: { value: "days(last_completed_at)" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    expect(await screen.findByText("Could not add the property to this type.")).toBeInTheDocument();
    expect(
      screen.getByText("days(last_completed_at) is not a stored property of this type"),
    ).toBeInTheDocument();
  });
});

describe("AddPropertyDialog recovery", () => {
  it("keeps a failed property stage editable so the format or expression can be fixed", async () => {
    let propertyAttempts = 0;
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (method === "GET" && url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/properties")) {
        propertyAttempts += 1;
        if (propertyAttempts === 1) {
          return jsonResponse(
            {
              error: {
                code: "validation",
                message: "compute.expression: expected a value at character 18",
              },
            },
            422,
          );
        }
        return jsonResponse(
          {
            key: "days_since_watered",
            name: "Days since watered",
            format: "number",
            compute: {
              kind: "formula",
              expression: "days(last_completed_at, today())",
            },
          },
          201,
        );
      }
      if (method === "PATCH" && url.endsWith("/api/spaces/s1/types/album")) {
        return jsonResponse(
          album([{ key: "days_since_watered", required: false, featured: true }]),
        );
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    const onClose = vi.fn();
    renderWithProviders(
      <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={onClose} />,
    );

    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Days since watered" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "Formula" }));
    fireEvent.change(screen.getByLabelText("Expression"), {
      target: { value: "days(last_completed_at" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    expect(await screen.findByText("Could not create the property.")).toBeInTheDocument();
    const expression = screen.getByLabelText("Expression");
    expect(expression).toBeEnabled();

    fireEvent.change(expression, {
      target: { value: "days(last_completed_at, today())" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(propertyAttempts).toBe(2);
  });

  it("removes a property that could not join the type, returning to an editable form", async () => {
    let deleted = "";
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (method === "GET" && url.endsWith("/api/spaces/s1/types")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/api/spaces/s1/properties")) {
        return jsonResponse(
          {
            key: "watering_gap",
            name: "Watering gap",
            format: "number",
            compute: { kind: "formula", expression: "days(last_completed_at, today())" },
          },
          201,
        );
      }
      if (method === "PATCH" && url.endsWith("/api/spaces/s1/types/album")) {
        return jsonResponse(
          {
            error: {
              code: "validation_failed",
              details: {
                field: "format",
                errors: [
                  {
                    field: "format",
                    message: "the expression evaluates to a number, but the property is text",
                  },
                ],
              },
              message: "the expression evaluates to a number, but the property is text",
            },
          },
          422,
        );
      }
      if (method === "DELETE" && url.includes("/properties/watering_gap")) {
        deleted = url;
        return new Response(null, { status: 204 });
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    renderWithProviders(
      <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={vi.fn()} />,
    );

    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Watering gap" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "Formula" }));
    fireEvent.change(screen.getByLabelText("Expression"), {
      target: { value: "days(last_completed_at, today())" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    expect(
      await screen.findByText("Could not add the property to this type."),
    ).toBeInTheDocument();
    const remove = screen.getByRole("button", {
      name: "Remove the unfinished property",
    });
    expect(screen.getByLabelText("Expression")).toBeDisabled();

    fireEvent.click(remove);

    await waitFor(() => expect(deleted).toContain("/properties/watering_gap"));
    expect(screen.getByLabelText("Expression")).toBeEnabled();
    expect(
      screen.queryByText("Could not add the property to this type."),
    ).not.toBeInTheDocument();
  });
});

describe("AddPropertyDialog display", () => {
  it("creates a number with the currency the reader chose", async () => {
    const calls: Call[] = [];
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      if (url.endsWith("/api/spaces/s1/types") && method === "GET") {
        return jsonResponse([]);
      }
      if (url.endsWith("/api/spaces/s1/properties") && method === "POST") {
        calls.push({ method, url, body });
        return jsonResponse({
          key: "amount",
          name: "Amount",
          format: "number",
          display: { currency: "USD" },
        });
      }
      if (method === "PATCH") {
        calls.push({ method, url, body });
        return jsonResponse(album([{ key: "amount", required: false, featured: true }]));
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });

    renderWithProviders(
      <AddPropertyDialog
        spaceId="s1"
        type={album()}
        library={[]}
        onClose={() => undefined}
      />,
    );

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Amount" } });
    fireEvent.click(screen.getByRole("radio", { name: "Number" }));
    fireEvent.click(screen.getByText("Display", { selector: "summary" }));
    fireEvent.click(screen.getByLabelText("Open currency list"));
    fireEvent.click(await screen.findByRole("option", { name: "USD" }));
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(calls.length).toBeGreaterThan(0));
    expect(calls[0]).toMatchObject({
      method: "POST",
      url: "/api/spaces/s1/properties",
      body: {
        name: "Amount",
        format: "number",
        display: { currency: "USD" },
      },
    });
  });
});

describe("AddPropertyDialog membership", () => {
  function stubNewProperty() {
    const calls: Call[] = [];
    stubFetch((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/api/spaces/s1")) {
        return jsonResponse({
          id: "s1",
          name: "Garden",
          icon: null,
          accent: null,
          timezone: "America/Toronto",
          created_at: "2026-11-01T00:00:00Z",
          role: "owner",
          members: [],
          type_count: 1,
        });
      }
      if (method === "POST") {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push({ method, url, body });
        return jsonResponse({ key: "amount", name: "Amount", format: "number" });
      }
      if (method === "PATCH") {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        calls.push({ method, url, body });
        return jsonResponse(album([{ key: "amount", required: true, featured: true }]));
      }
      throw new Error(`unstubbed ${method} ${url}`);
    });
    return calls;
  }

  it("sends Required and the default in the member stage", async () => {
    const calls = stubNewProperty();
    renderWithProviders(
      <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={() => undefined} />,
    );

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Amount" } });
    fireEvent.click(screen.getByRole("radio", { name: "Number" }));
    fireEvent.click(screen.getByLabelText("Required"));
    fireEvent.change(screen.getByLabelText("Amount", { selector: "input[type=number]" }), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]).toMatchObject({
      method: "PATCH",
      url: "/api/spaces/s1/types/album",
      body: {
        properties: [{ key: "amount", required: true, featured: true, default: 0 }],
      },
    });
  });

  it("starts the default over when the format changes", async () => {
    const calls = stubNewProperty();
    renderWithProviders(
      <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={() => undefined} />,
    );

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Amount" } });
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("radio", { name: "Number" }));

    expect(screen.getByLabelText("Amount")).toHaveValue(null);
    fireEvent.click(screen.getByRole("button", { name: "Add property" }));

    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]).toMatchObject({
      body: { properties: [{ key: "amount", required: false, featured: true }] },
    });
  });

  it("asks for the default after a select exists", async () => {
    stubNewProperty();
    renderWithProviders(
      <AddPropertyDialog spaceId="s1" type={album()} library={[]} onClose={() => undefined} />,
    );

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Status" } });
    fireEvent.click(screen.getByRole("radio", { name: "Select" }));

    expect(
      screen.getByText(/A default can be chosen once the property exists/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Default", { selector: "span" })).toBeNull();
  });
});
