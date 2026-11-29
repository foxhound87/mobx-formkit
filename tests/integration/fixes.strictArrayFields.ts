import { expect } from "chai";
import { Form } from "../../src";

describe("strictArrayFields option", () => {
  const options = { strictArrayFields: true };
  const notDeclared = (path: string) => `The array field "${path}" is not declared`;

  it("throws when update() creates an undeclared field from an empty array", () => {
    const form = new Form({ fields: ["members[]"] }, { options });

    expect(() => form.update({ members: [{ id: 1, hobbies: [] }] })).to.throw(
      notDeclared("members.0.hobbies"),
    );
  });

  it("throws when update() creates an undeclared field from an array of objects", () => {
    const form = new Form({ fields: ["members[]"] }, { options });

    expect(() =>
      form.update({ members: [{ id: 1, hobbies: [{ name: "A" }] }] }),
    ).to.throw(notDeclared("members.0.hobbies"));
  });

  it("throws when the initial values hold an undeclared array", () => {
    expect(
      () => new Form({ fields: ["name"], values: { name: "x", tags: [] } }, { options }),
    ).to.throw(notDeclared("tags"));
  });

  it("throws when add() creates an undeclared array inside the new item", () => {
    const form = new Form({ fields: ["members[]"] }, { options });

    expect(() =>
      form.$("members").add({ fields: { name: "Ann", hobbies: [{ name: "chess" }] } }),
    ).to.throw(notDeclared("members.0.hobbies"));
  });

  it("accepts an array declared as nested fields", () => {
    const form = new Form({ fields: ["members[]", "members[].hobbies[]"] }, { options });

    form.update({ members: [{ id: 1, hobbies: [] }] });
    form.update({ members: [{ id: 1, hobbies: [{ name: "A" }] }] });

    expect(form.$("members.0.hobbies.0.name").value).to.equal("A");
  });

  it("accepts an array declared as an array value", () => {
    const form = new Form(
      { fields: ["choices"], values: { choices: [{ label: "a", value: 1 }] } },
      { options },
    );

    form.update({ choices: [] });

    expect(form.$("choices").value).to.deep.equal([]);
  });

  it("is off by default", () => {
    const form = new Form({ fields: ["members[]"] });

    expect(() => form.update({ members: [{ id: 1, hobbies: [] }] })).not.to.throw();
  });
});
