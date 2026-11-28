import { expect } from "chai";
import { Form } from "../../src";

class Stamp {
  tokens: string[] = [];
  constructor(public iso: string) {}
}

describe("update() with an object on a field declared without nested fields", () => {
  it("keeps a plain object as the field value", () => {
    const form = new Form({ fields: ["partner"] });
    const partner = { id: 1, name: "Acme", contacts: [{ id: 9 }] };

    form.update({ partner });

    expect(form.$("partner").fields.size).to.equal(0);
    expect(form.$("partner").value).to.deep.equal(partner);
    expect(form.values()).to.deep.equal({ partner });
  });

  it("keeps a class instance as the field value", () => {
    const form = new Form({ fields: ["stamp"] });
    const stamp = new Stamp("2030-01-01");

    form.update({ stamp });

    expect(form.$("stamp").fields.size).to.equal(0);
    expect(form.$("stamp").value).to.equal(stamp);
  });

  it("matches a value given to the constructor", () => {
    const partner = { id: 1, name: "Acme" };
    const declared = new Form({ fields: ["partner"], values: { partner } });
    const updated = new Form({ fields: ["partner"] });

    updated.update({ partner });

    expect(updated.$("partner").value).to.deep.equal(declared.$("partner").value);
    expect(updated.$("partner").fields.size).to.equal(declared.$("partner").fields.size);
  });

  it("replaces the object on a later update()", () => {
    const form = new Form({ fields: ["partner"] });

    form.update({ partner: { id: 1, name: "Acme" } });
    form.update({ partner: { id: 2, name: "Beta" } });

    expect(form.$("partner").value).to.deep.equal({ id: 2, name: "Beta" });
  });

  it("leaves a pristine field pristine when update() repeats an empty object", () => {
    const form = new Form({ fields: ["rows[]"] });
    form.update({ rows: [{ id: 1, address: {} }] });
    form.$("rows.0.address").set("initial", form.$("rows.0.address").value);

    form.update({ rows: [{ id: 1, address: {} }] });

    expect(form.$("rows.0.address").isDirty).to.equal(false);
  });

  it("still applies the object to declared nested fields", () => {
    const form = new Form({ fields: ["phone", "phone.number", "phone.extension"] });

    form.update({ phone: { number: "555", extension: "1" } });

    expect(form.$("phone.number").value).to.equal("555");
    expect(form.$("phone.extension").value).to.equal("1");
  });

  it("still applies the object to nested fields created earlier", () => {
    const form = new Form({ fields: ["accounts[]"] });
    form.update({ accounts: [{ id: 1, owner: { name: "A" } }] });

    form.update({ accounts: [{ id: 1, owner: { name: "B" } }] });

    expect(form.$("accounts.0.owner.name").value).to.equal("B");
  });

  it("still builds the nested fields of a new array item", () => {
    const form = new Form({ fields: ["accounts[]"] });

    form.update({ accounts: [{ id: 1, name: "A" }] });

    expect(form.$("accounts.0.name").value).to.equal("A");
  });
});
