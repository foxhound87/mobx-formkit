import { expect } from "chai";
import { Form } from "../../src";

const setup = () => ({
  struct: ["members[].name", "member.hobbies[]"],
  values: {
    members: [{ name: "A" }, { name: "B" }, { name: "C" }],
    member: { hobbies: ["X", "Y", "Z"] },
  },
});

const softDeleteForm = () =>
  new Form(setup(), { options: { softDelete: true } });

const deletedFlags = (form: any, path: string) =>
  form.$(path).map((field: any) => field.deleted);

describe("del() with the softDelete option", () => {
  it("flags the field when called on the form with a path", () => {
    const form = softDeleteForm();

    form.del("members[1]");

    expect(deletedFlags(form, "members")).to.deep.equal([false, true, false]);
    expect(form.values().members).to.deep.equal([{ name: "A" }, { name: "C" }]);
  });

  it("flags the field when called on the container with a key", () => {
    const form = softDeleteForm();

    form.$("members").del(1);

    expect(deletedFlags(form, "members")).to.deep.equal([false, true, false]);
    expect(form.values().members).to.deep.equal([{ name: "A" }, { name: "C" }]);
  });

  it("flags the field when called on the field itself", () => {
    const form = softDeleteForm();

    form.$("members[1]").del();

    expect(deletedFlags(form, "members")).to.deep.equal([false, true, false]);
    expect(form.values().members).to.deep.equal([{ name: "A" }, { name: "C" }]);
  });

  it("flags the field when called on an ancestor with a relative path", () => {
    const form = softDeleteForm();

    form.$("member").del("hobbies[1]");

    expect(deletedFlags(form, "member.hobbies")).to.deep.equal([
      false,
      true,
      false,
    ]);
    expect(form.values().member.hobbies).to.deep.equal(["X", "Z"]);
  });

  it("flags the field when called on a nested container with a key", () => {
    const form = softDeleteForm();

    form.$("member.hobbies").del(1);

    expect(deletedFlags(form, "member.hobbies")).to.deep.equal([
      false,
      true,
      false,
    ]);
    expect(form.values().member.hobbies).to.deep.equal(["X", "Z"]);
  });

  it("flags a field added after construction", () => {
    const form = softDeleteForm();

    form.$("members").add({ name: "D" });
    form.$("members").del(3);
    form.$("members[0]").del();

    expect(deletedFlags(form, "members")).to.deep.equal([
      true,
      false,
      false,
      true,
    ]);
    expect(form.values().members).to.deep.equal([{ name: "B" }, { name: "C" }]);
  });

  it("marks the form dirty", () => {
    const form = softDeleteForm();

    form.$("members").del(1);

    expect(form.$("members[1]").isDirty).to.equal(true);
    expect(form.isDirty).to.equal(true);
  });

  it("keeps removing the field when softDelete is off", () => {
    const form = new Form(setup());

    form.$("members").del(1);
    form.$("member.hobbies[1]").del();

    expect(form.$("members").size).to.equal(2);
    expect(form.values().members).to.deep.equal([{ name: "A" }, { name: "C" }]);
    expect(form.values().member.hobbies).to.deep.equal(["X", "Z"]);
  });
});
