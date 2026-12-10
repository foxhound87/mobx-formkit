import { expect } from "chai";
import { Form } from "../../src";

const persisted = (row: any) => !!row.$("id").value;
const destroy = (row: any) => ({ id: row.$("id").value, _destroy: true });

const values = () => ({
  rows: [
    { id: 1, name: "a" },
    { id: 7, name: "b" },
  ],
  tags: ["x", "y"],
});

const formWith = (formOptions: any = {}, setup: any = {}) =>
  new Form(
    {
      struct: ["rows[].id", "rows[].name", "tags[]"],
      values: values(),
      ...setup,
    },
    { options: formOptions }
  );

const deletedFlags = (form: any, path: string) =>
  form
    .$(path)
    .map((field: any) => field)
    .filter((field: any) => field.deleted)
    .map((field: any) => field.key);

describe("softDelete with a function", () => {
  it("flags the rows it returns true for and removes the others", () => {
    const form = formWith({ softDelete: persisted });

    form.$("rows").add({ name: "c" });
    form.$("rows").del(2);
    form.$("rows").del(1);

    expect(form.$("rows").fields.size).to.equal(2);
    expect(deletedFlags(form, "rows")).to.deep.equal(["1"]);
    expect(form.values().rows).to.deep.equal([{ id: 1, name: "a" }]);
  });
});

describe("outputDeletedFields", () => {
  it("emits its return value in place of a soft-deleted row", () => {
    const form = formWith({ softDelete: true, outputDeletedFields: destroy });

    form.del("rows[0]");

    expect(form.values().rows).to.deep.equal([
      { id: 1, _destroy: true },
      { id: 7, name: "b" },
    ]);
    expect(form.$("rows").values()).to.deep.equal([
      { id: 1, _destroy: true },
      { id: 7, name: "b" },
    ]);
  });

  it("leaves the row out when it returns undefined", () => {
    const form = formWith({
      softDelete: true,
      outputDeletedFields: (row: any) =>
        row.$("id").value === 7 ? destroy(row) : undefined,
    });

    form.del("rows[0]");
    form.del("rows[1]");

    expect(form.values().rows).to.deep.equal([{ id: 7, _destroy: true }]);
  });

  it("emits every row when all the rows are soft-deleted", () => {
    const form = formWith({ softDelete: true, outputDeletedFields: destroy });

    form.$("rows").del(0);
    form.$("rows").del(1);

    expect(form.values().rows).to.deep.equal([
      { id: 1, _destroy: true },
      { id: 7, _destroy: true },
    ]);
  });

  it("works on array items without nested fields", () => {
    const form = formWith({
      softDelete: true,
      outputDeletedFields: (field: any) => `-${field.value}`,
    });

    form.$("tags").del(0);

    expect(form.values().tags).to.deep.equal(["-x", "y"]);
  });

  it("does not change the container value", () => {
    const form = formWith({ softDelete: true, outputDeletedFields: destroy });

    form.del("rows[0]");

    expect(form.$("rows").value).to.deep.equal([{ id: 7, name: "b" }]);
  });

  it("keeps leaving the row out by default", () => {
    const form = formWith({ softDelete: true });

    form.del("rows[0]");

    expect(form.values().rows).to.deep.equal([{ id: 7, name: "b" }]);
  });
});

describe("soft delete options set on the array field", () => {
  const rowOptions = { softDelete: persisted, outputDeletedFields: destroy };

  it("apply to calls made from the form (separated setup)", () => {
    const form = formWith({}, { options: { rows: rowOptions } });

    form.del("rows[0]");
    form.del("tags[0]");

    expect(form.values()).to.deep.equal({
      rows: [
        { id: 1, _destroy: true },
        { id: 7, name: "b" },
      ],
      tags: ["y"],
    });
  });

  it("apply to calls made from the form (unified setup)", () => {
    const form = new Form({
      fields: [
        {
          name: "rows",
          options: rowOptions,
          fields: [
            { name: "0", fields: [{ name: "id", value: 1 }] },
            { name: "1", fields: [{ name: "id", value: 7 }] },
          ],
        },
      ],
    });

    form.$("rows[1]").del();

    expect(form.values().rows).to.deep.equal([
      { id: 1 },
      { id: 7, _destroy: true },
    ]);
  });

  it("override the form options", () => {
    const form = formWith(
      { softDelete: true, outputDeletedFields: destroy },
      { options: { tags: { softDelete: false } } }
    );

    form.del("rows[0]");
    form.del("tags[0]");

    expect(form.$("tags").fields.size).to.equal(1);
    expect(form.values()).to.deep.equal({
      rows: [
        { id: 1, _destroy: true },
        { id: 7, name: "b" },
      ],
      tags: ["y"],
    });
  });
});

describe("iterating over soft-deleted rows", () => {
  it("map, reduce, each, and size include them", () => {
    const form = formWith({ softDelete: true });
    const rows = form.$("rows");
    const paths: string[] = [];

    rows.del(0);
    rows.each((field: any) => paths.push(field.path));

    expect(rows.map((row: any) => row.key)).to.deep.equal(["0", "1"]);
    expect(
      rows.reduce((acc: string[], row: any) => [...acc, row.key], [])
    ).to.deep.equal(["0", "1"]);
    expect(paths).to.include("rows.0");
    expect(rows.size).to.equal(2);
  });
});

describe("undelete()", () => {
  it("undeletes with each call form of del()", () => {
    const form = formWith({ softDelete: true });

    form.del("rows[0]");
    form.undelete("rows[0]");
    form.$("rows").del(1);
    form.$("rows").undelete(1);
    form.$("tags[0]").del();
    form.$("tags[0]").undelete();

    expect(deletedFlags(form, "rows")).to.deep.equal([]);
    expect(deletedFlags(form, "tags")).to.deep.equal([]);
    expect(form.values()).to.deep.equal(values());
    expect(form.isDirty).to.equal(false);
  });
});

describe("soft-deleted rows and the form lifecycle", () => {
  it("reset() undeletes the rows", () => {
    const form = formWith({ softDelete: true });

    form.del("rows[0]");
    form.reset();

    expect(deletedFlags(form, "rows")).to.deep.equal([]);
    expect(form.values()).to.deep.equal(values());
    expect(form.isDirty).to.equal(false);
  });

  it("restore() undeletes the rows deleted after the commit", () => {
    const form = formWith({ softDelete: true, outputDeletedFields: destroy });

    form.commit();
    form.del("rows[0]");
    form.restore();

    expect(deletedFlags(form, "rows")).to.deep.equal([]);
    expect(form.values()).to.deep.equal(values());
  });

  it("restore() keeps the rows deleted at the commit", () => {
    const form = formWith({ softDelete: true });

    form.del("rows[0]");
    form.commit();
    form.undelete("rows[0]");
    form.del("rows[1]");
    form.restore();

    expect(form.$("rows").fields.size).to.equal(2);
    expect(deletedFlags(form, "rows")).to.deep.equal(["0"]);
    expect(form.committed().rows).to.deep.equal(values().rows);
  });

  it("restore() on a row undeletes it", () => {
    const form = formWith({ softDelete: true });

    form.$("rows[0]").commit();
    form.del("rows[0]");
    form.$("rows[0]").restore();

    expect(form.$("rows[0]").deleted).to.equal(false);
  });

  it("markPristine() removes the soft-deleted rows", () => {
    const form = formWith({ softDelete: true, outputDeletedFields: destroy });

    form.del("rows[0]");
    form.del("tags[1]");
    form.markPristine();

    expect(form.$("rows").size).to.equal(1);
    expect(form.$("tags").size).to.equal(1);
    expect(form.values()).to.deep.equal({
      rows: [{ id: 7, name: "b" }],
      tags: ["x"],
    });
    expect(form.isDirty).to.equal(false);

    form.reset();

    expect(form.values()).to.deep.equal({
      rows: [{ id: 7, name: "b" }],
      tags: ["x"],
    });
  });
});
