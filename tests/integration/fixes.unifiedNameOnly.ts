import { expect } from "chai";
import { Form } from "../../src";

describe("field defined with only a name in array syntax", () => {
  it("starts empty instead of holding its own definition", () => {
    const form = new Form({ fields: [{ name: "title" }] });

    expect(form.$("title").value).to.equal("");
    expect(form.$("title").fields.size).to.equal(0);
    expect(form.values()).to.deep.equal({ title: "" });
  });

  it("can be set and updated", () => {
    const form = new Form({ fields: [{ name: "title" }] });

    form.$("title").set("Acme");
    expect(form.$("title").value).to.equal("Acme");

    form.update({ title: "Beta" });
    expect(form.$("title").value).to.equal("Beta");
  });

  it("works as a nested field", () => {
    const form = new Form({ fields: [{ name: "guest", fields: [{ name: "email" }] }] });

    form.$("guest.email").set("a@b.c");

    expect(form.values()).to.deep.equal({ guest: { email: "a@b.c" } });
  });

  it("works in a nested field definition passed to add()", () => {
    const form = new Form({ fields: [{ name: "title", value: "" }] });

    form.add({ name: "guest", fields: [{ name: "email" }] });
    form.$("guest.email").set("a@b.c");

    expect(form.$("guest.email").value).to.equal("a@b.c");
  });

  it("matches a field defined with an empty object", () => {
    const named = new Form({ fields: [{ name: "title" }] });
    const keyed = new Form({ fields: { title: {} } });

    expect(named.values()).to.deep.equal(keyed.values());
  });

  it("still reads the other props of a named definition", () => {
    const form = new Form({ fields: [{ name: "title", label: "Title", value: "A" }] });

    expect(form.$("title").label).to.equal("Title");
    expect(form.$("title").value).to.equal("A");
  });

  it("still uses name as the key of an item added to an array container", () => {
    const form = new Form({ fields: ["members[]", "members[].email"] });

    form.$("members").add({ name: "john" });

    expect(form.$("members").has("john")).to.equal(true);
  });
});
