import type { CustomOperator } from '../../model/types.js';

/** Trim: the first value without surrounding white space. */
export const trim: CustomOperator = (values) => {
  const value = values[0] ?? null;
  if (value?.value != null) {
    value.value = value.value.trim();
  }
  return value;
};
