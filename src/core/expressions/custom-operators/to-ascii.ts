import type { CustomOperator } from '../../model/types.js';

/** ToAscii: the first value without diacritics, so 'é' compares as 'e'. */
export const toAscii: CustomOperator = (values) => {
  const value = values[0] ?? null;
  if (value?.value != null) {
    value.value = removeDiacritics(value.value);
  }
  return value;
};

const NON_SPACING_MARK = /^\p{Mn}$/u;

function removeDiacritics(text: string): string {
  const normalizedString = text.normalize('NFD');
  let result = '';
  // per UTF-16 code unit, as C# iterates the chars of a string
  for (let i = 0; i < normalizedString.length; i++) {
    const c = normalizedString[i]!;
    if (!NON_SPACING_MARK.test(c)) {
      result += c;
    }
  }
  return result.normalize('NFC');
}
