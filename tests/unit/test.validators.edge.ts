import { expect } from "chai";
import validatorjs from "validatorjs";
import Ajv from "ajv";
import Joi from "joi";
import { z } from "zod";
import * as yup from "yup";

import { Form } from "../../src";
import dvr from "../../src/validators/DVR";
import vjf from "../../src/validators/VJF";
import ajv from "../../src/validators/AJV";
import joiValidator from "../../src/validators/JOI";
import zodValidator from "../../src/validators/ZOD";
import yupValidator from "../../src/validators/YUP";
import validator from "validator";

describe("Validator Edge Cases", () => {
  describe("custom DVR rules with literal arguments", () => {
    for (const rule of [
      "same_or_after_moment",
      "different_from_value",
      "required_for_date",
      "before_date",
      "after_date",
    ]) {
      it(`passes the literal to ${rule} without looking up a field`, async () => {
        validatorjs.register(rule, (value, date) => value === date, "Wrong date");
        const form = new Form(
          {
            fields: {
              day: { value: "2026-01-01", rules: `${rule}:2026-01-02` },
            },
          },
          { plugins: { dvr: dvr({ package: validatorjs }) } },
        );

        await form.validate();
        expect(form.$("day").validationErrorStack[0]).to.equal("Wrong date");

        form.$("day").set("2026-01-02");
        await form.validate();
        expect(form.$("day").isValid).to.be.true;
      });
    }
  });

  describe("AJV - errors of other fields", () => {
    const text = { type: "string", minLength: 6 };

    it("should not put the error of a field on one whose path is part of it", async () => {
      const schema = {
        type: "object",
        properties: {
          password: text,
          passwordConfirm: text,
          name: text,
          user: { type: "object", properties: { name: text } },
          team: {
            type: "object",
            properties: { user: { type: "object", properties: { name: text } } },
          },
          tags: { type: "array", items: text },
        },
      };

      const form = new Form(
        {
          fields: [
            "password",
            "passwordConfirm",
            "name",
            "user",
            "user.name",
            "team",
            "team.user",
            "team.user.name",
            "tags",
            "tags[]",
          ],
          values: {
            password: "secret1",
            passwordConfirm: "x",
            name: "Alice Smith",
            user: { name: "Alice Smith" },
            team: { user: { name: "x" } },
            tags: Array.from({ length: 11 }, (_, i) => (i === 10 ? "x" : "long enough")),
          },
        },
        { plugins: { ajv: ajv({ package: Ajv, schema }) } },
      );
      await form.validate({ showErrors: true });

      for (const path of ["password", "name", "user", "user.name", "tags.1"]) {
        expect(form.$(path).error, path).to.be.null;
      }
      for (const path of ["passwordConfirm", "team", "team.user", "team.user.name", "tags", "tags.10"]) {
        expect(form.$(path).error, path).to.contain("must NOT have fewer than 6 characters");
      }
    });

    it("should read the paths of Ajv 6", async () => {
      class Ajv6 {
        compile() {
          const errors = [
            { dataPath: "['first-name']", message: "is short" },
            { dataPath: ".rows[1]['last-name']", message: "is short" },
          ];
          return Object.assign(() => false, { errors });
        }
      }

      const form = new Form(
        {
          fields: ["first-name", "name", "rows", "rows[]", "rows[].last-name"],
          values: { rows: [{ "last-name": "a" }, { "last-name": "b" }] },
        },
        { plugins: { ajv: ajv({ package: Ajv6, schema: {} }) } },
      );
      await form.validate({ showErrors: true });

      for (const path of ["name", "rows.0", "rows.0.last-name"]) {
        expect(form.$(path).error, path).to.be.null;
      }
      for (const path of ["first-name", "rows", "rows.1", "rows.1.last-name"]) {
        expect(form.$(path).error, path).to.contain("is short");
      }
    });
  });

  describe("JOI - nested path errors", () => {
    let form: Form;

    beforeEach(() => {
      const schema = Joi.object({
        user: Joi.object({
          email: Joi.string().email().required(),
          address: Joi.object({
            zip: Joi.string()
              .regex(/^\d{5}$/)
              .required(),
          }),
        }),
      });

      form = new Form(
        {
          fields: {
            user: {
              fields: [
                { name: "email", label: "Email", value: "invalid-email" },
                {
                  name: "address",
                  fields: [
                    { name: "zip", label: "ZIP", value: "abc" },
                  ],
                },
              ],
            },
          },
        },
        {
          name: "JOINested",
          plugins: {
            joi: joiValidator({ package: Joi, schema }),
          },
          options: { validateOnInit: true },
        },
      );
    });

    it("should validate nested fields with JOI", () => {
      expect(form.$("user.email").hasError).to.be.true;
    });

    it("should set validationErrorStack on nested fields", () => {
      expect(form.$("user.email").validationErrorStack).to.not.be.empty;
    });

    it("should show correct error message for nested path", () => {
      const errorMsg = form.$("user.email").validationErrorStack[0];
      expect(errorMsg).to.be.a("string");
      expect(errorMsg).to.include("email");
    });

    it("should handle deeply nested field errors", () => {
      expect(form.$("user.address.zip").hasError).to.be.true;
    });
  });

  describe("JOI - no error on valid data", () => {
    it("should not set errors when data is valid", () => {
      const schema = Joi.object({
        email: Joi.string().email().required(),
      });

      const validForm = new Form(
        {
          fields: {
            email: { label: "Email", value: "valid@email.com" },
          },
        },
        {
          name: "JOIValid",
          plugins: {
            joi: joiValidator({ package: Joi, schema }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(validForm.$("email").hasError).to.be.false;
    });
  });

  describe("ZOD - schema validation", () => {
    let form: Form;

    beforeEach(() => {
      const schema = z.object({
        email: z.string().email(),
        age: z.number().min(18),
      });

      form = new Form(
        {
          fields: {
            email: { label: "Email", value: "not-an-email" },
            age: { label: "Age", value: 15 },
          },
        },
        {
          name: "ZODTest",
          plugins: {
            zod: zodValidator({ package: z, schema }),
          },
          options: { validateOnInit: true },
        },
      );
    });

    it("should detect invalid email", () => {
      expect(form.$("email").hasError).to.be.true;
    });

    it("should set validationErrorStack", () => {
      expect(form.$("email").validationErrorStack).to.not.be.empty;
    });

    it("should detect min value violation", () => {
      expect(form.$("age").hasError).to.be.true;
    });

    it("should pass on valid data", () => {
      const validSchema = z.object({
        name: z.string().min(1),
      });

      const validForm = new Form(
        {
          fields: {
            name: { label: "Name", value: "John" },
          },
        },
        {
          name: "ZODValid",
          plugins: {
            zod: zodValidator({ package: z, schema: validSchema }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(validForm.$("name").hasError).to.be.false;
    });
  });

  describe("YUP - schema validation", () => {
    it("should detect validation errors", () => {
      const form = new Form(
        {
          fields: {
            email: { label: "Email", value: "invalid" },
          },
        },
        {
          name: "YUPTest",
          plugins: {
            yup: yupValidator({
              package: yup,
              schema: (y: any) =>
                y.object().shape({
                  email: y.string().email().required(),
                }),
            }),
          },
          options: { validateOnInit: false },
        },
      );

      return form.validate().then(() => {
        expect(form.$("email").hasError).to.be.true;
      });
    });

    it("should pass on valid data", () => {
      const form = new Form(
        {
          fields: {
            email: { label: "Email", value: "test@test.com" },
          },
        },
        {
          name: "YUPValid",
          plugins: {
            yup: yupValidator({
              package: yup,
              schema: (y: any) =>
                y.object().shape({
                  email: y.string().email().required(),
                }),
            }),
          },
          options: { validateOnInit: false },
        },
      );

      return form.validate().then(() => {
        expect(form.$("email").hasError).to.be.false;
      });
    });

    it("should handle validation with strictNullChecks", () => {
      const form = new Form(
        {
          fields: {
            name: { label: "Name", value: "" },
          },
        },
        {
          name: "YUPStrict",
          plugins: {
            yup: yupValidator({
              package: yup,
              schema: (y: any) =>
                y.object().shape({
                  name: y.string().required(),
                }),
            }),
          },
          options: { validateOnInit: false },
        },
      );

      return form.validate().then(() => {
        expect(form.$("name").hasError).to.be.true;
      });
    });
  });

  describe("DVR - edge cases", () => {
    it("should handle rule with colon in value", () => {
      const form = new Form(
        {
          fields: {
            password: {
              label: "Password",
              value: "short",
              rules: "min:6|max:20",
            },
          },
        },
        {
          name: "DVRMin",
          plugins: {
            dvr: dvr({ package: validatorjs }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("password").hasError).to.be.true;
    });

    it("should pass validation when rule condition is met", () => {
      const form = new Form(
        {
          fields: {
            password: {
              label: "Password",
              value: "longenoughpassword",
              rules: "min:6|max:20",
            },
          },
        },
        {
          name: "DVRPass",
          plugins: {
            dvr: dvr({ package: validatorjs }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("password").hasError).to.be.false;
    });

    it("should handle required rule", () => {
      const form = new Form(
        {
          fields: {
            username: {
              label: "Username",
              value: "",
              rules: "required",
            },
          },
        },
        {
          name: "DVRRequired",
          plugins: {
            dvr: dvr({ package: validatorjs }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("username").hasError).to.be.true;
    });
  });

  describe("VJF - edge cases", () => {
    it("should handle validator that returns a boolean", () => {
      const form = new Form(
        {
          fields: {
            email: {
              label: "Email",
              value: "valid@email.com",
              validators: [
                ({ field }: any) => {
                  return field.value.indexOf("@") > 0;
                },
              ],
            },
          },
        },
        {
          name: "VJFBoolean",
          plugins: {
            vjf: vjf({ package: validator }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("email").hasError).to.be.false;
    });

    it("should handle validator that returns a string (error message)", () => {
      const form = new Form(
        {
          fields: {
            email: {
              label: "Email",
              value: "invalid",
              validators: [
                ({ field }: any) => {
                  if (field.value.indexOf("@") <= 0) {
                    return "Custom error message";
                  }
                  return true;
                },
              ],
            },
          },
        },
        {
          name: "VJFString",
          plugins: {
            vjf: vjf({ package: validator }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("email").hasError).to.be.true;
    });

    it("should handle validator with false and message array", () => {
      const form = new Form(
        {
          fields: {
            username: {
              label: "Username",
              value: "",
              validators: [
                ({ field }: any) => {
                  if (!field.value) {
                    return [false, "Username is required"];
                  }
                  return [true];
                },
              ],
            },
          },
        },
        {
          name: "VJFArray",
          plugins: {
            vjf: vjf({ package: validator }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("username").hasError).to.be.true;
    });

    it("should handle multiple validators on same field", () => {
      const form = new Form(
        {
          fields: {
            email: {
              label: "Email",
              value: "invalid",
              validators: [
                ({ field }: any) => {
                  if (!field.value) return [false, "Required"];
                  return [true];
                },
                ({ field }: any) => {
                  if (field.value.indexOf("@") <= 0)
                    return [false, "Invalid email"];
                  return [true];
                },
              ],
            },
          },
        },
        {
          name: "VJFMulti",
          plugins: {
            vjf: vjf({ package: validator }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("email").hasError).to.be.true;
    });
  });

  describe("Validation with multiple plugins", () => {
    it("should work with both dvr and vjf together", () => {
      const form = new Form(
        {
          fields: {
            username: {
              label: "Username",
              value: "ab",
              rules: "min:3",
              validators: [
                ({ field }: any) => {
                  if (field.value === "ab") return [false, "Custom error"];
                  return [true];
                },
              ],
            },
          },
        },
        {
          name: "MultiPlugin",
          plugins: {
            dvr: dvr({ package: validatorjs }),
            vjf: vjf({ package: validator }),
          },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("username").hasError).to.be.true;
    });
  });

  describe("stopValidationOnError", () => {
    it("should stop validation after first plugin fails", () => {
      const form = new Form(
        {
          fields: {
            username: {
              label: "Username",
              value: "",
              rules: "required",
            },
          },
        },
        {
          name: "StopOnError",
          plugins: {
            dvr: dvr({ package: validatorjs }),
            vjf: vjf({ package: validator }),
          },
          options: {
            validateOnInit: true,
            stopValidationOnError: true,
            validationPluginsOrder: ["dvr", "vjf"],
          },
        },
      );

      // DVR fails on empty "required", VJF is skipped
      expect(form.$("username").hasError).to.be.true;
    });
  });

  describe("ZOD v4 - schema validation", () => {
    let schema: any;

    beforeEach(() => {
      schema = z.object({
        email: z.string().email(),
        age: z.number().min(18),
        user: z.object({
          zip: z.string().min(5),
        }),
      });
    });

    it("should pass on valid data", () => {
      const form = new Form(
        {
          fields: {
            email: { label: "Email", value: "valid@email.com" },
            age: { label: "Age", value: 30 },
            user: { fields: [{ name: "zip", label: "ZIP", value: "12345" }] },
          },
        },
        {
          name: "ZOD4Valid",
          plugins: { zod: zodValidator({ package: z, schema }) },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("email").hasError).to.be.false;
      expect(form.$("age").hasError).to.be.false;
      expect(form.$("user.zip").hasError).to.be.false;
    });

    it("should detect invalid email", () => {
      const form = new Form(
        {
          fields: {
            email: { label: "Email", value: "not-an-email" },
            age: { label: "Age", value: 30 },
            user: { fields: [{ name: "zip", label: "ZIP", value: "12345" }] },
          },
        },
        {
          name: "ZOD4Invalid",
          plugins: { zod: zodValidator({ package: z, schema }) },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("email").hasError).to.be.true;
      expect(form.$("email").validationErrorStack).to.not.be.empty;
    });

    it("should detect min value violation", () => {
      const form = new Form(
        {
          fields: {
            email: { label: "Email", value: "valid@email.com" },
            age: { label: "Age", value: 15 },
            user: { fields: [{ name: "zip", label: "ZIP", value: "12345" }] },
          },
        },
        {
          name: "ZOD4Min",
          plugins: { zod: zodValidator({ package: z, schema }) },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("age").hasError).to.be.true;
    });

    it("should handle nested field errors", () => {
      const form = new Form(
        {
          fields: {
            email: { label: "Email", value: "valid@email.com" },
            age: { label: "Age", value: 30 },
            user: { fields: [{ name: "zip", label: "ZIP", value: "123" }] },
          },
        },
        {
          name: "ZOD4Nested",
          plugins: { zod: zodValidator({ package: z, schema }) },
          options: { validateOnInit: true },
        },
      );

      expect(form.$("user.zip").hasError).to.be.true;
    });

    it("should support validationPluginsOrder with other plugins", () => {
      const form = new Form(
        {
          fields: {
            username: {
              label: "Username",
              value: "ab",
              rules: "min:5|max:20",
            },
            email: { label: "Email", value: "valid@email.com" },
            age: { label: "Age", value: 30 },
            user: { fields: [{ name: "zip", label: "ZIP", value: "12345" }] },
          },
        },
        {
          name: "ZOD4Order",
          plugins: {
            zod: zodValidator({ package: z, schema }),
            dvr: dvr({ package: validatorjs }),
          },
          options: {
            validateOnInit: true,
            validationPluginsOrder: ["zod", "dvr"],
          },
        },
      );

      expect(form.$("email").hasError).to.be.false;
      expect(form.$("username").hasError).to.be.true;
    });
  });
});
