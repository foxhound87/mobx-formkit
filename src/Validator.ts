import { action, observable } from "mobx";
import { makeObservable } from "./compat";
import { each } from "lodash";
import { $try } from "./utils";
import ValidatorInterface, {
  DriversMap,
  ValidateOptions,
  ValidationPluginInterface,
  ValidationPlugins,
  ValidatorConstructor,
} from "./models/ValidatorInterface";
import { FormInterface } from "./models/FormInterface";
import { FieldInterface } from "./models/FieldInterface";
import { OptionsEnum } from "./models/OptionsModel";

export default class Validator implements ValidatorInterface {
  promises: Promise<any>[] = [];

  form: FormInterface | null = null;

  drivers: DriversMap = {};

  plugins: ValidationPlugins = {
    vjf: undefined,
    dvr: undefined,
    ajv: undefined,
    yup: undefined,
    zod: undefined,
    joi: undefined,
    valibot: undefined,
    vinejs: undefined,
  };

  error: string | null = null;

  constructor(obj: ValidatorConstructor) {
    makeObservable(this, {
      error: observable,
      validate: action,
      validateField: action,
    });

    this.form = obj.form;
    Object.assign(this.plugins, obj.plugins);

    this.initDrivers();
  }

  initDrivers(): void {
    Object.entries(this.plugins).forEach(([key, plugin]) => {
      this.drivers[key] = (plugin && (plugin as any).class) &&
        new ((plugin as any).class)({
          config: (plugin as any).config,
          state: this.form!.state,
          promises: this.promises,
        });
    });
  }

  validate(opt: ValidateOptions, obj: ValidateOptions): Promise<any> {
    const path: string = $try((opt as any)?.path, opt);
    const instance = $try((opt as any)?.field, this.form!.select(path, null, false), this.form!);
    const related: boolean = $try((opt as any)?.related, (obj as any)?.related, true);
    const showErrors: boolean = $try((opt as any)?.showErrors, (obj as any)?.showErrors, false);
    instance.$validating = true;
    instance.$validated += 1;
    // the fields nested in a soft-deleted field are skipped with it
    this.deletedPaths = this.collectDeletedPaths(instance);

    this.error = null;

    return new Promise((resolve) => {
      // validate instance (form or filed)
      if (instance.path || typeof path === 'string') {
        this.validateField({
          field: instance,
          showErrors,
          related,
          path,
        });
      }

      // validate nested fields
      instance.each((field: any) =>
        this.validateField({
          path: field.path,
          field: field,
          showErrors,
          related,
        })
      );

      // wait all promises
      resolve(Promise.all(this.promises.splice(0)));
    })
      .then(
        action(() => {
          instance.$validating = false;
          instance.$clearing = false;
          instance.$resetting = false;
        })
      )
      .catch(
        action((err) => {
          instance.$validating = false;
          instance.$clearing = false;
          instance.$resetting = false;
          throw err;
        })
      )
      .then(() => instance);
  }

  /**
    The paths of the soft-deleted fields that contain or are nested in the
    validated instance, collected once per validation run
   */
  deletedPaths: string[] = [];

  collectDeletedPaths(instance: any): string[] {
    const paths: string[] = [];
    const isDeleted = (field: any) => field?.$deletedFlag && field.deleted;
    let path: string = instance.path ?? "";
    while (path) {
      if (isDeleted(this.form!.select(path, null, false))) paths.push(path);
      path = path.includes(".") ? path.slice(0, path.lastIndexOf(".")) : "";
    }
    instance.each((field: any) => isDeleted(field) && paths.push(field.path));
    return paths;
  }

  inDeletedField(instance: any): boolean {
    return (
      instance.deleted ||
      this.deletedPaths.some((path) => instance.path.startsWith(`${path}.`))
    );
  }

  validateField({
    showErrors = false,
    related = false,
    field = null,
    path,
  }: { showErrors?: boolean; related?: boolean; field?: any; path?: any }): void {
    const instance = field || this.form!.select(path);
    const { options } = this.form!.state;
    // check if the field is a valid instance
    if (!instance.path) throw new Error("Validation Error: Invalid Field Instance");
    // do not validate soft deleted fields, nor the fields nested in them
    if (
      !options.get(OptionsEnum.validateDeletedFields, instance) &&
      this.inDeletedField(instance)
    ) return;
    // do not validate disabled fields
    if (instance.disabled && !options.get(OptionsEnum.validateDisabledFields, instance)) return;
    // do not validate pristine fields
    if (instance.isPristine && !options.get(OptionsEnum.validatePristineFields, instance)) return;
    // reset validation before validate
    if (options.get(OptionsEnum.resetValidationBeforeValidate, instance)) instance.resetValidation();
    // trim string value before validation
    if (options.get(OptionsEnum.validateTrimmedValue, instance)) instance.trim();

    // get stop on error
    const stopOnError: boolean = options.get(
      OptionsEnum.stopValidationOnError,
      instance
    );

    // get validation plugin order
    const validationPluginOrder = options.get(
      OptionsEnum.validationPluginsOrder,
      instance
    );

    const drivers: DriversMap = validationPluginOrder
      ? validationPluginOrder.map((n: string) => this.drivers[n])
      : this.drivers;

    // validate with all enabled drivers
    each(drivers, (driver: ValidationPluginInterface) => {
      driver && driver.validate(instance);
      if (stopOnError && instance.hasError) return;
    });

    // send error to the view
    instance.showErrors(showErrors, false);

    // related validation
    if (related) this.validateRelatedFields(instance, showErrors);
  }

  /**
    Validate 'related' fields if specified
    and related validation allowed (recursive)
  */
  validateRelatedFields(field: FieldInterface, showErrors: boolean): void {
    if (!field.related || !field.related.length) return;

    field.related.map((path) =>
      this.validateField({
        related: false,
        showErrors,
        path,
      })
    );
  }
}
