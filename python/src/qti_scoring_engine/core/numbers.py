"""
Number parsing and formatting that behaves like the C# engine.

C# keeps two kinds of floating point numbers apart: `float` (32 bits) and `double` (64 bits).
Python, like JavaScript, only has the 64-bit kind. Where the C# engine works in `float`, these
helpers round through `fround`, so that "0.1" + "0.2" compares equal to "0.3" here as it does
there. Where it works in `double`, they use the number as it is.

The TypeScript port is the reference for this module. Python's own number handling differs
from JavaScript's in ways that matter here, so the JavaScript behaviour the TypeScript relies
on is written out below: `js_number_to_string` (String(n)), `js_trim` (String.prototype.trim),
`js_round` (Math.round), `js_pow` (**), `js_mod` (%) and the decimal rounding of toFixed,
toPrecision and toExponential, which round half up on the exact binary value where Python's
`format` rounds half to even.
"""

from __future__ import annotations

import math
import re
import struct
import unicodedata
from collections.abc import Callable
from decimal import ROUND_HALF_UP, Context, Decimal, localcontext

# ---- JavaScript behaviour the TypeScript port relies on ----

# The characters JavaScript's \s and String.prototype.trim treat as white space. Python's
# str.strip() and re's \s use a different set (they include \x1c-\x1f, not ﻿).
JS_WHITESPACE = "\t\n\v\f\r    -     　﻿"
_WS = f"[{JS_WHITESPACE}]"
_JS_WHITESPACE_CHARS = "".join(chr(c) for c in range(0x2000, 0x200B)) + "\t\n\v\f\r       　﻿"


def js_trim(value: str) -> str:
    """String.prototype.trim."""
    return value.strip(_JS_WHITESPACE_CHARS)


def fround(value: float) -> float:
    """Math.fround: the nearest 32-bit float, infinity when it is out of range."""
    try:
        return float(struct.unpack("f", struct.pack("f", value))[0])
    except OverflowError:
        return math.copysign(math.inf, value)


def js_trunc(value: float) -> float:
    """Math.trunc: infinity and NaN stay as they are, where Python's math.trunc throws."""
    if not math.isfinite(value):
        return value
    return float(math.trunc(value))


def js_floor(value: float) -> float:
    """Math.floor."""
    if not math.isfinite(value):
        return value
    return float(math.floor(value))


def js_ceil(value: float) -> float:
    """Math.ceil."""
    if not math.isfinite(value):
        return value
    return float(math.ceil(value))


def js_round(value: float) -> float:
    """Math.round: half up (towards +infinity), where Python's round goes half to even."""
    if not math.isfinite(value):
        return value
    floor = math.floor(value)
    # exact: below 2**52 a double minus its floor loses nothing, above it there is no fraction
    return float(floor + 1 if value - floor >= 0.5 else floor)


def js_min(*values: float) -> float:
    """Math.min: NaN when any of them is NaN, where Python's min depends on the order."""
    return math.nan if any(math.isnan(v) for v in values) else min(values)


def js_max(*values: float) -> float:
    """Math.max: NaN when any of them is NaN."""
    return math.nan if any(math.isnan(v) for v in values) else max(values)


def js_mod(a: float, b: float) -> float:
    """The % operator: the remainder of a truncating division, NaN where Python throws."""
    if math.isnan(a) or math.isnan(b) or math.isinf(a) or b == 0:
        return math.nan
    if math.isinf(b):
        return a
    return math.fmod(a, b)


def _is_odd_integer(value: float) -> bool:
    return math.isfinite(value) and value == math.floor(value) and math.fmod(value, 2) != 0


def js_pow(x: float, y: float) -> float:
    """The ** operator (IEEE 754 pow), with infinity and NaN where Python throws."""
    if math.isnan(y):
        return math.nan
    if y == 0:
        return 1.0
    if math.isnan(x):
        return math.nan
    if abs(x) == 1 and math.isinf(y):
        return math.nan
    try:
        return math.pow(x, y)
    except OverflowError:
        return -math.inf if x < 0 and _is_odd_integer(y) else math.inf
    except ValueError:
        if x == 0:
            # 0 to a negative power
            negative = math.copysign(1.0, x) < 0 and _is_odd_integer(y)
            return -math.inf if negative else math.inf
        # a negative number to a fractional power
        return math.nan


def js_imul(a: float, b: float) -> int:
    """Math.imul: 32-bit integer multiplication that wraps around."""
    result = (_to_int32(a) * _to_int32(b)) & 0xFFFFFFFF
    return result - 0x100000000 if result >= 0x80000000 else result


def _to_int32(value: float) -> int:
    if not math.isfinite(value):
        return 0
    result = math.trunc(value) & 0xFFFFFFFF
    return result - 0x100000000 if result >= 0x80000000 else result


def _shortest_digits(value: float) -> tuple[str, int]:
    """The shortest digits that read back as the value, and n: value = 0.digits * 10**n."""
    sign_digits_exponent = Decimal(repr(value)).as_tuple()
    digits = "".join(str(d) for d in sign_digits_exponent.digits).rstrip("0") or "0"
    stripped = len("".join(str(d) for d in sign_digits_exponent.digits)) - len(digits)
    exponent = int(sign_digits_exponent.exponent) + stripped
    return digits, len(digits) + exponent


def js_number_to_string(value: float) -> str:
    """String(n), Number.prototype.toString(): "1" rather than Python's "1.0", "1e+21"."""
    value = float(value)
    if math.isnan(value):
        return "NaN"
    if value == 0:
        return "0"
    if math.isinf(value):
        return "Infinity" if value > 0 else "-Infinity"
    if value < 0:
        return "-" + js_number_to_string(-value)
    digits, n = _shortest_digits(value)
    k = len(digits)
    if k <= n <= 21:
        return digits + "0" * (n - k)
    if 0 < n <= 21:
        return f"{digits[:n]}.{digits[n:]}"
    if -6 < n <= 0:
        return "0." + "0" * (-n) + digits
    exponent = n - 1
    sign = "+" if exponent >= 0 else "-"
    mantissa = digits if k == 1 else f"{digits[0]}.{digits[1:]}"
    return f"{mantissa}e{sign}{abs(exponent)}"


_DECIMAL_CONTEXT = Context(prec=400, Emax=999999, Emin=-999999)


def _round_half_up(value: Decimal, exponent: int) -> Decimal:
    """The value rounded to a multiple of 10**exponent, ties away from zero."""
    with localcontext(_DECIMAL_CONTEXT):
        return value.quantize(Decimal(1).scaleb(exponent), rounding=ROUND_HALF_UP)


def js_to_precision_number(value: float, precision: int) -> float:
    """Number(value.toPrecision(precision)): rounded half up on the exact binary value."""
    if value == 0 or not math.isfinite(value):
        return value
    exact = Decimal(value)
    rounded = _round_half_up(exact, exact.adjusted() - precision + 1)
    return float(rounded)


def js_to_fixed(value: float, decimals: int) -> str:
    """value.toFixed(decimals) for |value| < 1e21: rounded half up on the exact binary value."""
    rounded = _round_half_up(Decimal(value), -decimals)
    return format(rounded, "f")


# ---- the engine's number helpers ----

_FLOAT_PATTERN = re.compile(rf"{_WS}*[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?{_WS}*")
# re.ASCII: JavaScript's /i without the u flag never folds a non-ASCII letter to an ASCII one
_SPECIAL_PATTERN = re.compile(rf"{_WS}*([+-]?)(infinity|∞|nan){_WS}*", re.IGNORECASE | re.ASCII)


def _parse_invariant(value: str | None) -> float | None:
    if value is None:
        return None
    if _FLOAT_PATTERN.fullmatch(value):
        return float(js_trim(value))
    special = _SPECIAL_PATTERN.fullmatch(value)
    if special:
        if special.group(2).lower() == "nan":
            return math.nan
        return -math.inf if special.group(1) == "-" else math.inf
    return None


def try_parse_float(value: str | None) -> float | None:
    """
    float.TryParse(value, NumberStyles.Float, InvariantCulture): surrounding white space, a
    sign, a decimal point and an exponent are allowed; thousands separators are not. The result
    is rounded to 32 bits. None when it is not a number.
    """
    parsed = _parse_invariant(value)
    return None if parsed is None else fround(parsed)


def try_parse_double(value: str | None) -> float | None:
    """double.TryParse(value, NumberStyles.Float, InvariantCulture). None when it is not a number."""
    return _parse_invariant(value)


_DECIMAL_POINT_ONLY = re.compile(r"(?:[0-9]+\.?[0-9]*|\.[0-9]+)")


def parse_float_strict(value: str | None, on_error: Callable[[str], None] | None = None) -> float:
    """
    float.TryParse(value, NumberStyles.AllowDecimalPoint, InvariantCulture), used for the
    values of interpolation tables: digits and a decimal point only. 0 when it is not a number;
    `on_error` is told so.
    """
    if value is not None and _DECIMAL_POINT_ONLY.fullmatch(value):
        return fround(float(value))
    if on_error is not None:
        on_error(f"value: {'null' if value is None else value} could not be parsed to float")
    return 0.0


_INTEGER_PATTERN = re.compile(rf"{_WS}*[+-]?[0-9]+(?:\.0*)?{_WS}*")
_MAX_SAFE_INTEGER = 2**53 - 1


def try_parse_int(value: str | None) -> int | None:
    """
    An integer, written with an optional fractional part of zeros ("2", "2.0"). None otherwise.

    Deviation from C#: the C# engine parses with NumberStyles.AllowDecimalPoint and the current
    culture, so it rejects a sign ("-1") and, on a machine set to a culture with a decimal comma,
    "2.0". This accepts a sign and always reads a decimal point.
    """
    if value is None or not _INTEGER_PATTERN.fullmatch(value):
        return None
    parsed = js_trunc(float(js_trim(value)))
    if not math.isfinite(parsed) or abs(parsed) > _MAX_SAFE_INTEGER:
        return None
    return int(parsed)


_INTEGER_LITERAL_PATTERN = re.compile(rf"{_WS}*[+-]?[0-9]+{_WS}*")


def try_parse_int_literal(value: str | None) -> int | None:
    """int.TryParse(value, NumberStyles.Integer, InvariantCulture): an optional sign and digits."""
    if value is None or not _INTEGER_LITERAL_PATTERN.fullmatch(value):
        return None
    parsed = float(js_trim(value))
    return int(parsed) if -2147483648 <= parsed <= 2147483647 else None


def to_int(value: float) -> float:
    """
    The C# (int) cast of a double: drops the fraction. Since .NET 9 the cast saturates: a value
    beyond the int range, infinity included, becomes int.MaxValue or int.MinValue, and NaN 0.
    Kept a float, as the TypeScript keeps a number.
    """
    if math.isnan(value):
        return 0.0
    return min(2147483647.0, max(-2147483648.0, js_trunc(value)))


def _to_plain_string(value: float, max_decimals: int) -> str:
    """Writes a number without an exponent, the way C# custom format strings do."""
    if not math.isfinite(value):
        return "NaN" if math.isnan(value) else ("Infinity" if value > 0 else "-Infinity")
    if abs(value) >= 1e21:
        # toFixed switches to an exponent from 1e21 on; the digits of the integer are written
        return str(int(js_round(value)))
    text = js_to_fixed(value, max_decimals)
    if "." in text:
        text = text.rstrip("0")
        if text.endswith("."):
            text = text[:-1]
    return "0" if text == "-0" else text


def format_float32(value: float) -> str:
    """
    float.ToString("0.############", InvariantCulture): at most 7 significant digits, at most 12
    decimals, never an exponent, no trailing zeros. This is how the engine writes a numeric
    outcome, so a score of 1 is written "1" and not "1.0".
    """
    if not math.isfinite(value):
        return _to_plain_string(value, 12)
    rounded = 0.0 if value == 0 else js_to_precision_number(fround(value), 7)
    return _to_plain_string(rounded, 12)


def format_double(value: float) -> str:
    """
    double.ToString("0.############", InvariantCulture): at most 15 significant digits and 12
    decimals.
    """
    if not math.isfinite(value):
        return _to_plain_string(value, 12)
    rounded = 0.0 if value == 0 else js_to_precision_number(value, 15)
    return _to_plain_string(rounded, 12)


def format_value(value: str | None) -> str | None:
    """
    Rewrites a value that is a number in the form the C# engine writes outcomes in; any other
    value is returned unchanged.
    """
    parsed = try_parse_float(value)
    return value if parsed is None else format_float32(parsed)


def float32_to_string(value: float) -> str:
    """
    float.ToString(InvariantCulture): the shortest text that reads back as the same 32-bit
    number. Used for the intermediate values of expressions that compute in float.
    """
    if not math.isfinite(value):
        return _to_plain_string(value, 0)
    f = fround(value)
    if f == 0:
        return "0"
    for precision in range(1, 10):
        candidate = js_to_precision_number(f, precision)
        if fround(candidate) == f:
            return js_number_to_string(candidate)
    return js_number_to_string(f)


def double_to_string(value: float) -> str:
    """double.ToString(InvariantCulture): the shortest text that reads back as the same number."""
    return js_number_to_string(value)


def int_to_string(value: float) -> str:
    """An integer as C# int.ToString() writes it."""
    return js_number_to_string(to_int(value))


def round_away_from_zero(value: float) -> float:
    """Math.Round(value, MidpointRounding.AwayFromZero)."""
    if not math.isfinite(value):
        return value
    rounded = math.copysign(js_round(abs(value)), value)
    return 0.0 if rounded == 0 else rounded


def round_to_decimals(value: float, decimals: float) -> float:
    """
    Math.Round(value, decimals, MidpointRounding.AwayFromZero) on a double: scales by a power of
    ten, rounds and scales back, as .NET does.
    """
    if not math.isfinite(value):
        return value
    if decimals <= 0:
        return round_away_from_zero(value)
    power = js_pow(10.0, decimals)
    return round_away_from_zero(value * power) / power


def round_to_significant_digits(value: float, digits: float) -> float:
    """
    The C# engine's RoundToSignificantDigits: converts to System.Decimal (15 significant digits)
    and rounds half away from zero to `digits` significant digits. Done here on the decimal text
    of the number, so 1.005 rounds to 1.01 as it does in C#, not to 1.00 as binary rounding gives.
    """
    if value == 0 or not math.isfinite(value) or digits <= 0:
        return value
    if math.isnan(digits):
        # what the TypeScript arrives at: slice(0, NaN) keeps nothing and the exponent is NaN
        return math.nan
    # (decimal)double keeps 15 significant digits: value.toExponential(14)
    exact = Decimal(abs(value))
    exponent = exact.adjusted()
    kept15 = int(_round_half_up(exact, exponent - 14).scaleb(14 - exponent))
    if kept15 >= 10**15:
        kept15 //= 10
        exponent += 1
    all_digits = str(kept15)
    mantissa = f"{all_digits[0]}.{all_digits[1:]}"
    if digits >= len(all_digits):
        return float(f"{'-' if value < 0 else ''}{mantissa}e{exponent}")
    count = int(digits)
    kept = int(all_digits[:count])
    if int(all_digits[count]) >= 5:
        kept += 1
    result = float(f"{kept}e{exponent - count + 1}")
    return -result if value < 0 else result


def strip_alphanumerics(value: str, keep_first_dot: bool = False) -> str:
    """
    StripAlphanumerics: keeps only the digits of a value, and with `keep_first_dot` the first
    decimal point, so "12 euro" compares as 12.
    """
    result = ""
    dot_kept = False
    for c in value:
        if unicodedata.category(c) == "Nd":
            result += c
        elif c == "." and keep_first_dot and not dot_kept:
            result += c
            dot_kept = True
    return result
