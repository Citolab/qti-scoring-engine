/**
 * Number parsing and formatting that behaves like the C# engine.
 *
 * C# keeps two kinds of floating point numbers apart: `float` (32 bits) and `double` (64 bits).
 * JavaScript only has the 64-bit kind. Where the C# engine works in `float`, these helpers
 * round through Math.fround, so that "0.1" + "0.2" compares equal to "0.3" here as it does
 * there. Where it works in `double`, they use the number as it is.
 */

const FLOAT_PATTERN = /^\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?\s*$/;
const SPECIAL_PATTERN = /^\s*([+-]?)(infinity|∞|nan)\s*$/i;

function parseInvariant(value: string | null | undefined): number | null {
  if (value == null) {
    return null;
  }
  if (FLOAT_PATTERN.test(value)) {
    return Number(value.trim());
  }
  const special = SPECIAL_PATTERN.exec(value);
  if (special) {
    if (special[2]!.toLowerCase() === 'nan') {
      return Number.NaN;
    }
    return special[1] === '-' ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
  }
  return null;
}

/**
 * float.TryParse(value, NumberStyles.Float, InvariantCulture): surrounding white space, a
 * sign, a decimal point and an exponent are allowed; thousands separators are not. The result
 * is rounded to 32 bits. Null when it is not a number.
 */
export function tryParseFloat(value: string | null | undefined): number | null {
  const parsed = parseInvariant(value);
  return parsed === null ? null : Math.fround(parsed);
}

/** double.TryParse(value, NumberStyles.Float, InvariantCulture). Null when it is not a number. */
export function tryParseDouble(value: string | null | undefined): number | null {
  return parseInvariant(value);
}

const DECIMAL_POINT_ONLY = /^(?:\d+\.?\d*|\.\d+)$/;

/**
 * float.TryParse(value, NumberStyles.AllowDecimalPoint, InvariantCulture), used for the
 * values of interpolation tables: digits and a decimal point only. 0 when it is not a number;
 * `onError` is told so.
 */
export function parseFloatStrict(value: string | null | undefined, onError?: (message: string) => void): number {
  if (value != null && DECIMAL_POINT_ONLY.test(value)) {
    return Math.fround(Number(value));
  }
  onError?.(`value: ${value} could not be parsed to float`);
  return 0;
}

const INTEGER_PATTERN = /^\s*[+-]?\d+(?:\.0*)?\s*$/;

/**
 * An integer, written with an optional fractional part of zeros ("2", "2.0"). Null otherwise.
 *
 * Deviation from C#: the C# engine parses with NumberStyles.AllowDecimalPoint and the current
 * culture, so it rejects a sign ("-1") and, on a machine set to a culture with a decimal comma,
 * "2.0". This accepts a sign and always reads a decimal point.
 */
export function tryParseInt(value: string | null | undefined): number | null {
  if (value == null || !INTEGER_PATTERN.test(value)) {
    return null;
  }
  const parsed = Math.trunc(Number(value.trim()));
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/** int.TryParse(value, NumberStyles.Integer, InvariantCulture): an optional sign and digits. */
export function tryParseIntLiteral(value: string | null | undefined): number | null {
  if (value == null || !/^\s*[+-]?\d+\s*$/.test(value)) {
    return null;
  }
  const parsed = Number(value.trim());
  return parsed >= -2147483648 && parsed <= 2147483647 ? parsed : null;
}

/**
 * The C# (int) cast of a double: drops the fraction. Since .NET 9 the cast saturates: a value
 * beyond the int range, infinity included, becomes int.MaxValue or int.MinValue, and NaN 0.
 */
export function toInt(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(2147483647, Math.max(-2147483648, Math.trunc(value)));
}

/** Writes a number without an exponent, the way C# custom format strings do. */
function toPlainString(value: number, maxDecimals: number): string {
  if (!Number.isFinite(value)) {
    return Number.isNaN(value) ? 'NaN' : value > 0 ? 'Infinity' : '-Infinity';
  }
  if (Math.abs(value) >= 1e21) {
    // toFixed switches to an exponent from 1e21 on; BigInt writes the digits of the integer
    return BigInt(Math.round(value)).toString();
  }
  let text = value.toFixed(maxDecimals);
  if (text.includes('.')) {
    text = text.replace(/0+$/, '').replace(/\.$/, '');
  }
  return text === '-0' ? '0' : text;
}

/**
 * float.ToString("0.############", InvariantCulture): at most 7 significant digits, at most 12
 * decimals, never an exponent, no trailing zeros. This is how the engine writes a numeric
 * outcome, so a score of 1 is written "1" and not "1.0".
 */
export function formatFloat32(value: number): string {
  if (!Number.isFinite(value)) {
    return toPlainString(value, 12);
  }
  const rounded = value === 0 ? 0 : Number(Math.fround(value).toPrecision(7));
  return toPlainString(rounded, 12);
}

/**
 * double.ToString("0.############", InvariantCulture): at most 15 significant digits and 12
 * decimals.
 */
export function formatDouble(value: number): string {
  if (!Number.isFinite(value)) {
    return toPlainString(value, 12);
  }
  const rounded = value === 0 ? 0 : Number(value.toPrecision(15));
  return toPlainString(rounded, 12);
}

/**
 * Rewrites a value that is a number in the form the C# engine writes outcomes in; any other
 * value is returned unchanged.
 */
export function formatValue(value: string | null | undefined): string | null | undefined {
  const parsed = tryParseFloat(value);
  return parsed === null ? value : formatFloat32(parsed);
}

/**
 * float.ToString(InvariantCulture): the shortest text that reads back as the same 32-bit
 * number. Used for the intermediate values of expressions that compute in float.
 */
export function float32ToString(value: number): string {
  if (!Number.isFinite(value)) {
    return toPlainString(value, 0);
  }
  const f = Math.fround(value);
  if (f === 0) return '0';
  for (let precision = 1; precision <= 9; precision++) {
    const candidate = Number(f.toPrecision(precision));
    if (Math.fround(candidate) === f) {
      return String(candidate);
    }
  }
  return String(f);
}

/** double.ToString(InvariantCulture): the shortest text that reads back as the same number. */
export function doubleToString(value: number): string {
  if (Object.is(value, -0)) return '0';
  return String(value);
}

/** An integer as C# int.ToString() writes it. */
export function intToString(value: number): string {
  return String(toInt(value));
}

/** Math.Round(value, MidpointRounding.AwayFromZero). */
export function roundAwayFromZero(value: number): number {
  if (!Number.isFinite(value)) return value;
  const rounded = Math.sign(value) * Math.round(Math.abs(value));
  return rounded === 0 ? 0 : rounded;
}

/**
 * Math.Round(value, decimals, MidpointRounding.AwayFromZero) on a double: scales by a power of
 * ten, rounds and scales back, as .NET does.
 */
export function roundToDecimals(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return value;
  if (decimals <= 0) return roundAwayFromZero(value);
  const power = 10 ** decimals;
  return roundAwayFromZero(value * power) / power;
}

/**
 * The C# engine's RoundToSignificantDigits: converts to System.Decimal (15 significant digits)
 * and rounds half away from zero to `digits` significant digits. Done here on the decimal text
 * of the number, so 1.005 rounds to 1.01 as it does in C#, not to 1.00 as binary rounding gives.
 */
export function roundToSignificantDigits(value: number, digits: number): number {
  if (value === 0 || !Number.isFinite(value) || digits <= 0) {
    return value;
  }
  // (decimal)double keeps 15 significant digits
  const [mantissa, exponentText] = Math.abs(value).toExponential(14).split('e') as [string, string];
  const exponent = Number(exponentText);
  const allDigits = mantissa.replace('.', '');
  if (digits >= allDigits.length) {
    return Number(`${value < 0 ? '-' : ''}${mantissa}e${exponent}`);
  }
  let kept = BigInt(allDigits.slice(0, digits));
  if (Number(allDigits[digits]) >= 5) {
    kept += 1n;
  }
  const result = Number(`${kept.toString()}e${exponent - digits + 1}`);
  return value < 0 ? -result : result;
}

/**
 * StripAlphanumerics: keeps only the digits of a value, and with `keepFirstDot` the first
 * decimal point, so "12 euro" compares as 12.
 */
export function stripAlphanumerics(value: string, keepFirstDot = false): string {
  let result = '';
  let dotKept = false;
  for (const c of value) {
    if (/\p{Nd}/u.test(c)) {
      result += c;
    } else if (c === '.' && keepFirstDot && !dotKept) {
      result += c;
      dotKept = true;
    }
  }
  return result;
}
