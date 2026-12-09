import type { CustomOperator } from '../../model/types.js';

/** ParseCommaDecimal: the first value with its decimal commas replaced by points. */
export const parseCommaDecimal: CustomOperator = (values) => {
  const value = values[0] ?? null;
  // Deviation from C#: a value without text was a NullReferenceException; it is returned as is.
  if (value?.value != null) {
    value.value = value.value.replaceAll(',', '.');
  }
  return value;
};
