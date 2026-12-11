import {
  observable,
  action,
  toJS,
  set,
} from "mobx";
import { makeObservable } from "./compat";

import { get, has } from "lodash";

import { uniqueId } from "./utils";

import {OptionsModel} from "./models/OptionsModel";
import {OptionsInterface} from "./models/OptionsInterface";

export default class Options implements OptionsInterface {
  options: OptionsModel = {
    uniqueId,
    fallback: true,
    fallbackValue: "",
    defaultGenericError: null,
    submitThrowsError: true,
    showErrorsOnInit: false,
    showErrorsOnSubmit: true,
    showErrorsOnBlur: true,
    showErrorsOnChange: true,
    showErrorsOnClear: false,
    showErrorsOnReset: true,
    showErrorsOnRestore: false,
    validateOnInit: true,
    validateOnSubmit: true,
    validateOnBlur: true,
    validateOnChange: false,
    validateOnChangeAfterInitialBlur: false,
    validateOnChangeAfterSubmit: false,
    validateOnClear: false,
    validateOnReset: false,
    validateOnRestore: false,
    validateDisabledFields: false,
    validateDeletedFields: false,
    validatePristineFields: true,
    strictSet: false,
    strictUpdate: false,
    strictArrayFields: false,
    strictDelete: true,
    strictSelect: true,
    softDelete: false,
    retrieveOnlyDirtyFieldsValues: false,
    retrieveOnlyEnabledFieldsValues: false,
    retrieveOnlyEnabledFieldsErrors: false,
    retrieveNullifiedEmptyStrings: false,
    autoTrimValue: false,
    autoParseNumbers: false,
    removeNullishValuesInArrays: false,
    preserveDeletedFieldsValues: false,
    outputDeletedFields: false,
    validationDebounceWait: 250,
    validationDebounceOptions: {
      leading: false,
      trailing: true,
    },
    stopValidationOnError: false,
    validationPluginsOrder: undefined,
    resetValidationBeforeValidate: true,
    validateTrimmedValue: false,
    applyInputConverterOnInit: true,
    applyInputConverterOnSet: true,
    applyInputConverterOnUpdate: true,
    bubbleUpErrorMessages: false,
  };

  constructor() {
    makeObservable(this, {
      options: observable,
      set: action,
    });
  }

  get(key: string = '', field: any = null): OptionsModel {
    // handle field option
    if (has(field, "path")) {
      if (has(field.$options, key)) {
        return field.$options[key];
      }
    }

    // fallback on global form options
    if (key) return get(this.options, key);
    return toJS(this.options);
  }

  /**
    Soft delete options are read from the field, then from its container,
    then from the form, so an option set on an array field applies to its
    rows wherever the call is made from
   */
  getDeleteOption(key: string, field: any, container?: any): any {
    if (has(field?.$options, key)) return field.$options[key];
    const $container = container ?? (field?.path ? field.container() : null);
    if (has($container?.$options, key)) return $container.$options[key];
    return get(this.options, key);
  }

  set(options: OptionsModel): void {
    set(this.options, options);
  }
}
