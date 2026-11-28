import { expect } from "chai";
import { Form } from "../../src";

describe("strictArrayFields option", () => {
  const options = { strictArrayFields: true };
  const notDeclared = (path: string) => `The array field "${path}" is not declared`;

  it("throws when update() creates an undeclared field from an empty array", () => {
    const form = new Form({ fields: ["accounts[]"] }, { options });

    expect(() => form.update({ accounts: [{ id: 1, overrides: [] }] })).to.throw(
      notDeclared("accounts.0.overrides"),
    );
  });

  it("throws when update() creates an undeclared field from an array of objects", () => {
    const form = new Form({ fields: ["accounts[]"] }, { options });

    expect(() =>
      form.update({ accounts: [{ id: 1, overrides: [{ code: "A" }] }] }),
    ).to.throw(notDeclared("accounts.0.overrides"));
  });

  it("throws when the initial values hold an undeclared array", () => {
    expect(
      () => new Form({ fields: ["name"], values: { name: "x", tags: [] } }, { options }),
    ).to.throw(notDeclared("tags"));
  });

  it("throws when add() creates an undeclared array inside the new item", () => {
    const form = new Form({ fields: ["attrs[]"] }, { options });

    expect(() =>
      form.$("attrs").add({ fields: { label: "L", options: [{ label: "o", value: 1 }] } }),
    ).to.throw(notDeclared("attrs.0.options"));
  });

  it("accepts an array declared as nested fields", () => {
    const form = new Form({ fields: ["accounts[]", "accounts[].overrides[]"] }, { options });

    form.update({ accounts: [{ id: 1, overrides: [] }] });
    form.update({ accounts: [{ id: 1, overrides: [{ code: "A" }] }] });

    expect(form.$("accounts.0.overrides.0.code").value).to.equal("A");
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
    const form = new Form({ fields: ["accounts[]"] });

    expect(() => form.update({ accounts: [{ id: 1, overrides: [] }] })).not.to.throw();
  });
});
