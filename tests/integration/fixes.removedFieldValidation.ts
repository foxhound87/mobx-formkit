import { expect } from "chai";
import validatorjs from "validatorjs";
import { Form } from "../../src";
import dvr from "../../src/validators/DVR";

const wait = 20;

const form = (options: any = {}) =>
  new Form(
    {
      struct: ["rows[].name"],
      values: { rows: [{ name: "a" }, { name: "b" }] },
      rules: { "rows[].name": "required" },
    },
    {
      plugins: { dvr: dvr({ package: validatorjs }) },
      options: {
        validateOnChange: true,
        validationDebounceWait: wait,
        ...options,
      },
    },
  );

const afterDebounce = () =>
  new Promise((resolve) => setTimeout(resolve, wait * 3));

// a validation that runs on a removed field rejects with "Invalid Field Instance"
const rejectionsDuring = async (run: () => void): Promise<string[]> => {
  const rejections: string[] = [];
  const listener = (reason: any) =>
    rejections.push(String(reason?.message ?? reason));
  process.on("unhandledRejection", listener);
  try {
    run();
    await afterDebounce();
  } finally {
    process.removeListener("unhandledRejection", listener);
  }
  return rejections;
};

describe("pending validation of removed fields", () => {
  it("is cancelled when update() removes the row", async () => {
    const $form = form();
    $form.$("rows[1].name").set("");

    const rejections = await rejectionsDuring(() =>
      $form.update({ rows: [{ name: "a" }] }),
    );

    expect(rejections).to.deep.equal([]);
    expect($form.$("rows").size).to.equal(1);
  });

  it("is cancelled when onChange() with a shorter array removes the row", async () => {
    const $form = form();
    $form.$("rows[1].name").set("");

    const rejections = await rejectionsDuring(() =>
      $form.$("rows").onChange([{ name: "a" }]),
    );

    expect(rejections).to.deep.equal([]);
    expect($form.$("rows").size).to.equal(1);
  });

  it("is cancelled when clear() empties the array", async () => {
    const $form = form();
    $form.$("rows[1].name").set("");

    const rejections = await rejectionsDuring(() => $form.$("rows").clear());

    expect(rejections).to.deep.equal([]);
    expect($form.$("rows").size).to.equal(0);
  });

  it("is cancelled when reset() drops an added row", async () => {
    const $form = form();
    $form.$("rows").add({ name: "c" });
    $form.$("rows[2].name").set("");

    const rejections = await rejectionsDuring(() => $form.$("rows").reset());

    expect(rejections).to.deep.equal([]);
    expect($form.$("rows").size).to.equal(2);
  });

  it("is cancelled when markPristine() removes a soft-deleted row", async () => {
    const $form = form({ softDelete: true });
    $form.$("rows[1].name").set("");
    $form.del("rows[1]");

    const rejections = await rejectionsDuring(() => $form.markPristine());

    expect(rejections).to.deep.equal([]);
    expect($form.$("rows").size).to.equal(1);
  });
});

describe("del() and the pending validation of other rows", () => {
  it("keeps the pending validation of a sibling row", async () => {
    const $form = form();
    $form.$("rows[0].name").set("");

    $form.del("rows[1]");
    await afterDebounce();

    expect($form.$("rows[0].name").hasError).to.equal(true);
  });

  it("cancels the pending validation of the deleted row", async () => {
    const $form = form();
    $form.$("rows[1].name").set("");

    const rejections = await rejectionsDuring(() => $form.del("rows[1]"));

    expect(rejections).to.deep.equal([]);
  });
});
