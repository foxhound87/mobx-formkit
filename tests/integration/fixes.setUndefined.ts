import { expect } from "chai";
import { Form } from "../../src";

const form = () =>
  new Form({
    fields: ["name", "count", "agree", "rows[].day"],
    types: { count: "number", agree: "checkbox" },
    labels: { name: "Name" },
    values: { name: "Ada", count: 3, agree: true, rows: [{ day: "mon" }] },
  });

describe("set() with an undefined value", () => {
  it("empties the value on set('value', undefined)", () => {
    const $form = form();

    $form.$("name").set("value", undefined);

    expect($form.$("name").value).to.equal("");
  });

  it("empties the value on set(undefined)", () => {
    const $form = form();

    $form.$("name").set(undefined);

    expect($form.$("name").value).to.equal("");
  });

  it("empties to the value the field type uses", () => {
    const $form = form();

    $form.$("count").set("value", undefined);
    $form.$("agree").set("value", undefined);

    expect($form.$("count").value).to.equal(0);
    expect($form.$("agree").value).to.equal(false);
  });

  it("marks the field changed", () => {
    const $form = form();

    $form.$("name").set("value", undefined);

    expect($form.$("name").changed).to.equal(1);
    expect($form.isDirty).to.equal(true);
  });

  it("sets another prop to undefined and leaves the value alone", () => {
    const $form = form();

    $form.$("name").set("label", undefined);

    expect($form.$("name").value).to.equal("Ada");
    expect($form.$("name").label).to.equal(undefined);
  });

  it("empties a nested field given undefined in add()", () => {
    const $form = form();

    $form.$("rows").add({ day: undefined });

    expect($form.$("rows[1].day").value).to.equal("");
  });

  it("keeps set(value) with a string that names a prop as a value", () => {
    const $form = form();

    $form.$("name").set("label");

    expect($form.$("name").value).to.equal("label");
  });

  it("treats a string that names no prop as the value when data is undefined", () => {
    const $form = form();
    const forward = (value: any, data?: any) =>
      $form.$("name").set(value, data);

    forward("Bob");

    expect($form.$("name").value).to.equal("Bob");
  });
});
