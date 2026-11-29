import { expect } from "chai";
import { Form } from "../../src";

class Stamp {
  tokens: string[] = [];
  constructor(public iso: string) {}
}

describe("update() with an object on a field declared without nested fields", () => {
  it("keeps a plain object as the field value", () => {
    const form = new Form({ fields: ["profile"] });
    const profile = { id: 1, name: "Ann", links: [{ id: 9 }] };

    form.update({ profile });

    expect(form.$("profile").fields.size).to.equal(0);
    expect(form.$("profile").value).to.deep.equal(profile);
    expect(form.values()).to.deep.equal({ profile });
  });

  it("keeps a class instance as the field value", () => {
    const form = new Form({ fields: ["stamp"] });
    const stamp = new Stamp("2030-01-01");

    form.update({ stamp });

    expect(form.$("stamp").fields.size).to.equal(0);
    expect(form.$("stamp").value).to.equal(stamp);
  });

  it("matches a value given to the constructor", () => {
    const profile = { id: 1, name: "Ann" };
    const declared = new Form({ fields: ["profile"], values: { profile } });
    const updated = new Form({ fields: ["profile"] });

    updated.update({ profile });

    expect(updated.$("profile").value).to.deep.equal(declared.$("profile").value);
    expect(updated.$("profile").fields.size).to.equal(declared.$("profile").fields.size);
  });

  it("replaces the object on a later update()", () => {
    const form = new Form({ fields: ["profile"] });

    form.update({ profile: { id: 1, name: "Ann" } });
    form.update({ profile: { id: 2, name: "Bob" } });

    expect(form.$("profile").value).to.deep.equal({ id: 2, name: "Bob" });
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
    const form = new Form({ fields: ["members[]"] });
    form.update({ members: [{ id: 1, owner: { name: "A" } }] });

    form.update({ members: [{ id: 1, owner: { name: "B" } }] });

    expect(form.$("members.0.owner.name").value).to.equal("B");
  });

  it("still builds the nested fields of a new array item", () => {
    const form = new Form({ fields: ["members[]"] });

    form.update({ members: [{ id: 1, name: "A" }] });

    expect(form.$("members.0.name").value).to.equal("A");
  });
});

describe("an array item created with an object on a field declared without nested fields", () => {
  const fields = ["members[]", "members[].name", "members[].address"];

  it("keeps the object whole when update() creates the item", () => {
    const form = new Form({ fields });
    const address = { city: "Rome", phones: [{ number: "1" }] };

    form.update({ members: [{ name: "Ann", address }] });

    expect(form.$("members.0.address").fields.size).to.equal(0);
    expect(form.$("members.0.address").value).to.deep.equal(address);
  });

  it("keeps the object whole when the constructor creates the item", () => {
    const address = { city: "Rome" };
    const form = new Form({ fields, values: { members: [{ name: "Ann", address }] } });

    expect(form.$("members.0.address").fields.size).to.equal(0);
    expect(form.$("members.0.address").value).to.deep.equal(address);
  });

  it("keeps a class instance whole when update() creates the item", () => {
    const form = new Form({ fields: ["members[]", "members[].since"] });
    const since = new Stamp("2030-01-01");

    form.update({ members: [{ since }] });

    expect(form.$("members.0.since").value).to.equal(since);
  });

  it("replaces the object with one holding other keys on a later update()", () => {
    const form = new Form({ fields });

    form.update({ members: [{ name: "Ann", address: { city: "Rome" } }] });
    form.update({ members: [{ name: "Ann", address: { city: "Milan", zip: "20100" } }] });

    expect(form.$("members.0.address").fields.size).to.equal(0);
    expect(form.$("members.0.address").value).to.deep.equal({ city: "Milan", zip: "20100" });
    expect(form.values()).to.deep.equal({
      members: [{ name: "Ann", address: { city: "Milan", zip: "20100" } }],
    });
  });

  it("keeps an array whole when the constructor creates the item", () => {
    const form = new Form({
      fields: ["members[]", "members[].hobbies"],
      values: { members: [{ hobbies: ["chess"] }] },
    });

    expect(form.$("members.0.hobbies").fields.size).to.equal(0);

    form.update({ members: [{ hobbies: ["chess", "golf"] }] });

    expect(form.$("members.0.hobbies").value).to.deep.equal(["chess", "golf"]);
  });

  it("still builds declared nested fields of the item", () => {
    const form = new Form({ fields: ["members[]", "members[].address.city"] });

    form.update({ members: [{ address: { city: "Rome" } }] });

    expect(form.$("members.0.address.city").value).to.equal("Rome");
  });
});
