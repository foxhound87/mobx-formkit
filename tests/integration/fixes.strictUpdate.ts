import { expect } from "chai";
import { Form } from "../../src";

describe("strictUpdate option", () => {
  const options = { strictUpdate: true };

  describe("with separated fields", () => {
    const newForm = () =>
      new Form({ fields: ["title", "accounts[]", "accounts[].id"] }, { options });

    it("updates a declared field", () => {
      const form = newForm();

      form.update({ title: "Acme" });

      expect(form.$("title").value).to.equal("Acme");
    });

    it("creates the items of a declared array container", () => {
      const form = newForm();

      form.update({ accounts: [{ id: 1 }, { id: 2 }] });

      expect(form.values().accounts).to.deep.equal([{ id: 1 }, { id: 2 }]);
    });

    it("throws for a field that is not declared", () => {
      const form = newForm();

      expect(() => form.update({ nickname: "A" })).to.throw(
        'The field is not declared, so update() cannot create it (nickname)',
      );
    });

    it("throws for a field that is not declared inside an existing item", () => {
      const form = newForm();
      form.update({ accounts: [{ id: 1 }] });

      expect(() => form.update({ accounts: [{ id: 1, owner: "A" }] })).to.throw(
        'The field is not declared, so update() cannot create it (accounts.0.owner)',
      );
    });
  });

  describe("with unified fields", () => {
    const newForm = () =>
      new Form(
        {
          fields: [
            { name: "title", value: "" },
            { name: "rows", fields: [{ name: "id", value: "" }] },
          ],
          struct: ["rows[]", "rows[].id"],
        },
        { options },
      );

    it("updates a declared field", () => {
      const form = newForm();

      form.update({ title: "Acme" });

      expect(form.$("title").value).to.equal("Acme");
    });

    it("creates the items of an array container declared in the struct", () => {
      const form = newForm();

      form.update({ rows: [{ id: 1 }] });

      expect(form.$("rows.0.id").value).to.equal(1);
    });

    it("throws for a field that is not declared", () => {
      const form = newForm();

      expect(() => form.update({ nickname: "A" })).to.throw(
        'The field is not declared, so update() cannot create it (nickname)',
      );
    });
  });

  it("is off by default", () => {
    const form = new Form({ fields: ["accounts[]", "accounts[].id"] });

    form.update({ accounts: [{ id: 1, owner: "A" }] });

    expect(form.$("accounts.0.owner").value).to.equal("A");
  });
});
