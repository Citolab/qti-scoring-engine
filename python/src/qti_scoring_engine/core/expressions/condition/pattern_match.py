from __future__ import annotations

import re
import sys
import unicodedata
from functools import cache
from typing import TYPE_CHECKING

from ...numbers import JS_WHITESPACE
from ..base import ConditionExpressionBase, ExpressionFactory

if TYPE_CHECKING:
    from ...processing.context import ProcessingContext
    from ...xml import Element


class PatternMatch(ConditionExpressionBase):
    """
    qti-pattern-match: whether a string matches the regular expression in the pattern
    attribute. The pattern has to match the whole value, as XML Schema patterns do.
    """

    # the pattern comes from the item, so it is built once. The C# engine also guards against a
    # pattern that backtracks forever with a match timeout; Python's re (like JavaScript) has
    # no timeout, so that guard (and its log message) is dropped here.
    def __init__(self) -> None:
        super().__init__()
        self._regex: re.Pattern[str] | None = None
        self._pattern = ""

    def init(self, element: Element, factory: ExpressionFactory) -> None:
        super().init(element, factory)
        self._pattern = self.get_attribute_value("pattern")
        if self._pattern:
            self._regex = build_regex(self._pattern)

    def execute(self, ctx: ProcessingContext) -> bool:
        if self._regex is None:
            ctx.log_error(f"qti-pattern-match has a missing or invalid pattern attribute: '{self._pattern}'")
            return False
        if len(self.expressions) != 1:
            ctx.log_error(
                f"qti-pattern-match should have exactly one child expression, found: {len(self.expressions)}"
            )
            return False
        base_value = self.expressions[0].apply(ctx)
        if base_value is None or base_value.value is None:
            return False
        return self._regex.search(base_value.value) is not None


def build_regex(pattern: str) -> re.Pattern[str] | None:
    """
    The pattern anchored at both ends, read as JavaScript reads it. Unicode mode first, as .NET
    reads \\p{..} classes; a pattern that is only valid without it (such as an escaped character
    Unicode mode rejects) is tried without. None when it is not a valid pattern either way.

    The TypeScript hands the pattern to JavaScript's RegExp; Python's re reads some syntax
    differently, so the pattern is translated first (see _translate).
    """
    for unicode_mode in (True, False):
        try:
            translated = _translate(pattern, unicode_mode)
            # re.ASCII: \d, \w and \b are ASCII-only in JavaScript
            return re.compile(f"^(?:{translated})\\Z", re.ASCII)
        except _UnsupportedPattern:
            return None
        except (_InvalidPattern, re.error, OverflowError, RecursionError):
            continue
    return None


class _InvalidPattern(Exception):
    """The pattern is not valid in this mode of JavaScript."""


class _UnsupportedPattern(Exception):
    """The pattern is valid JavaScript, but uses something this translation cannot express."""


# JavaScript's . matches anything but a line terminator; Python's anything but \n
_JS_DOT = "[^\\n\\r\\u2028\\u2029]"
_HEX = "0123456789abcdefABCDEF"

# The general categories, by their short and long names, as \p{..} takes them.
_CATEGORY_ALIASES: dict[str, str] = {
    "L": "L",
    "Letter": "L",
    "LC": "LC",
    "Cased_Letter": "LC",
    "Lu": "Lu",
    "Uppercase_Letter": "Lu",
    "Ll": "Ll",
    "Lowercase_Letter": "Ll",
    "Lt": "Lt",
    "Titlecase_Letter": "Lt",
    "Lm": "Lm",
    "Modifier_Letter": "Lm",
    "Lo": "Lo",
    "Other_Letter": "Lo",
    "M": "M",
    "Mark": "M",
    "Combining_Mark": "M",
    "Mn": "Mn",
    "Nonspacing_Mark": "Mn",
    "Mc": "Mc",
    "Spacing_Mark": "Mc",
    "Me": "Me",
    "Enclosing_Mark": "Me",
    "N": "N",
    "Number": "N",
    "Nd": "Nd",
    "Decimal_Number": "Nd",
    "digit": "Nd",
    "Nl": "Nl",
    "Letter_Number": "Nl",
    "No": "No",
    "Other_Number": "No",
    "P": "P",
    "Punctuation": "P",
    "punct": "P",
    "Pc": "Pc",
    "Connector_Punctuation": "Pc",
    "Pd": "Pd",
    "Dash_Punctuation": "Pd",
    "Ps": "Ps",
    "Open_Punctuation": "Ps",
    "Pe": "Pe",
    "Close_Punctuation": "Pe",
    "Pi": "Pi",
    "Initial_Punctuation": "Pi",
    "Pf": "Pf",
    "Final_Punctuation": "Pf",
    "Po": "Po",
    "Other_Punctuation": "Po",
    "S": "S",
    "Symbol": "S",
    "Sm": "Sm",
    "Math_Symbol": "Sm",
    "Sc": "Sc",
    "Currency_Symbol": "Sc",
    "Sk": "Sk",
    "Modifier_Symbol": "Sk",
    "So": "So",
    "Other_Symbol": "So",
    "Z": "Z",
    "Separator": "Z",
    "Zs": "Zs",
    "Space_Separator": "Zs",
    "Zl": "Zl",
    "Line_Separator": "Zl",
    "Zp": "Zp",
    "Paragraph_Separator": "Zp",
    "C": "C",
    "Other": "C",
    "Cc": "Cc",
    "Control": "Cc",
    "cntrl": "Cc",
    "Cf": "Cf",
    "Format": "Cf",
    "Cs": "Cs",
    "Surrogate": "Cs",
    "Co": "Co",
    "Private_Use": "Co",
    "Cn": "Cn",
    "Unassigned": "Cn",
}

Ranges = list[tuple[int, int]]


@cache
def _category_ranges() -> dict[str, Ranges]:
    """The code point ranges of every two-letter general category, built once."""
    ranges: dict[str, Ranges] = {}
    start = 0
    current = unicodedata.category(chr(0))
    for code_point in range(1, sys.maxunicode + 2):
        category = unicodedata.category(chr(code_point)) if code_point <= sys.maxunicode else ""
        if category != current:
            ranges.setdefault(current, []).append((start, code_point - 1))
            start = code_point
            current = category
    return ranges


def _merge(ranges: Ranges) -> Ranges:
    merged: Ranges = []
    for start, end in sorted(ranges):
        if merged and start <= merged[-1][1] + 1:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    return merged


def _complement(ranges: Ranges) -> Ranges:
    result: Ranges = []
    next_start = 0
    for start, end in _merge(ranges):
        if start > next_start:
            result.append((next_start, start - 1))
        next_start = end + 1
    if next_start <= sys.maxunicode:
        result.append((next_start, sys.maxunicode))
    return result


# Properties JavaScript knows but Python's unicodedata cannot express: the binary properties
# (short and long names) and the scripts. A pattern that uses one is not accepted (None).
_BINARY_PROPERTIES = frozenset(
    [
        "ASCII_Hex_Digit",
        "AHex",
        "Alphabetic",
        "Alpha",
        "Bidi_Control",
        "Bidi_C",
        "Bidi_Mirrored",
        "Bidi_M",
        "Case_Ignorable",
        "CI",
        "Cased",
        "Changes_When_Casefolded",
        "CWCF",
        "Changes_When_Casemapped",
        "CWCM",
        "Changes_When_Lowercased",
        "CWL",
        "Changes_When_NFKC_Casefolded",
        "CWKCF",
        "Changes_When_Titlecased",
        "CWT",
        "Changes_When_Uppercased",
        "CWU",
        "Dash",
        "Default_Ignorable_Code_Point",
        "DI",
        "Deprecated",
        "Dep",
        "Diacritic",
        "Dia",
        "Emoji",
        "Emoji_Component",
        "EComp",
        "Emoji_Modifier",
        "EMod",
        "Emoji_Modifier_Base",
        "EBase",
        "Emoji_Presentation",
        "EPres",
        "Extended_Pictographic",
        "ExtPict",
        "Extender",
        "Ext",
        "Grapheme_Base",
        "Gr_Base",
        "Grapheme_Extend",
        "Gr_Ext",
        "Hex_Digit",
        "Hex",
        "IDS_Binary_Operator",
        "IDSB",
        "IDS_Trinary_Operator",
        "IDST",
        "ID_Continue",
        "IDC",
        "ID_Start",
        "IDS",
        "Ideographic",
        "Ideo",
        "Join_Control",
        "Join_C",
        "Logical_Order_Exception",
        "LOE",
        "Lowercase",
        "Lower",
        "Math",
        "Noncharacter_Code_Point",
        "NChar",
        "Pattern_Syntax",
        "Pat_Syn",
        "Pattern_White_Space",
        "Pat_WS",
        "Quotation_Mark",
        "QMark",
        "Radical",
        "Regional_Indicator",
        "RI",
        "Sentence_Terminal",
        "STerm",
        "Soft_Dotted",
        "SD",
        "Terminal_Punctuation",
        "Term",
        "Unified_Ideograph",
        "UIdeo",
        "Uppercase",
        "Upper",
        "Variation_Selector",
        "VS",
        "White_Space",
        "space",
        "XID_Continue",
        "XIDC",
        "XID_Start",
        "XIDS",
    ]
)
_SCRIPT_KEYS = frozenset({"sc", "Script", "scx", "Script_Extensions"})


@cache
def _property_ranges(name: str) -> tuple[tuple[int, int], ...]:
    """
    The code points of a \\p{..} property. Only the general categories (and Any, ASCII and
    Assigned) can be built from Python's unicodedata. A name JavaScript does not know is a syntax
    error in Unicode mode, so the pattern is read without it, as JavaScript does.
    """
    value = name
    if "=" in name:
        key, value = name.split("=", 1)
        if key in _SCRIPT_KEYS:
            raise _UnsupportedPattern(name)
        if key not in ("gc", "General_Category"):
            raise _InvalidPattern(name)
    elif value in _BINARY_PROPERTIES:
        raise _UnsupportedPattern(name)
    if value == "Any" and "=" not in name:
        return ((0, sys.maxunicode),)
    if value == "ASCII" and "=" not in name:
        return ((0, 0x7F),)
    if value == "Assigned" and "=" not in name:
        return tuple(_complement(_category_ranges().get("Cn", [])))
    category = _CATEGORY_ALIASES.get(value)
    if category is None:
        raise _InvalidPattern(name)
    all_ranges = _category_ranges()
    if category == "LC":
        members = ["Lu", "Ll", "Lt"]
    elif len(category) == 1:
        members = [key for key in all_ranges if key.startswith(category)]
    else:
        members = [category]
    return tuple(_merge([r for member in members for r in all_ranges.get(member, [])]))


def _escape_code_point(code_point: int) -> str:
    return f"\\U{code_point:08x}" if code_point > 0xFFFF else f"\\u{code_point:04x}"


def _class_body(ranges: Ranges) -> str:
    """The inside of a character class for some ranges."""
    return "".join(
        _escape_code_point(start)
        if start == end
        else f"{_escape_code_point(start)}-{_escape_code_point(end)}"
        for start, end in ranges
    )


def _set(ranges: Ranges, in_class: bool) -> str:
    body = _class_body(ranges)
    if in_class:
        return body
    return f"[{body}]" if body else "(?!)"


@cache
def _whitespace_ranges() -> tuple[tuple[int, int], ...]:
    ranges: Ranges = []
    for item in re.findall(r".-.|.", JS_WHITESPACE, re.DOTALL):
        if len(item) == 3:
            ranges.append((ord(item[0]), ord(item[2])))
        else:
            ranges.append((ord(item), ord(item)))
    return tuple(_merge(ranges))


def _translate(pattern: str, unicode_mode: bool) -> str:
    """
    A JavaScript pattern in Python's syntax. What differs and is translated:

    - \\p{..} and \\P{..} (Unicode mode only): Python's re has no property classes, so the code
      points of the general category are written out. Scripts and binary properties (Alphabetic,
      White_Space, ...) are not in Python's unicodedata; a pattern that uses them is not accepted
      (None, logged as an invalid pattern) where JavaScript would match.
    - \\s and \\S: JavaScript's white space, which is not Python's.
    - . does not match \\r, \\u2028 and \\u2029 either; $ only matches at the very end (Python's
      also matches before a final newline).
    - (?<name>..) and \\k<name> are (?P<name>..) and (?P=name); \\u{..} is a code point.
    - [^] matches anything and [] nothing; a [ inside a class is a literal.
    - \\cX is a control character; \\0 is NUL.
    - Other escaped letters are an error in Unicode mode and the letter itself without it.
    """
    out: list[str] = []
    i = 0
    n = len(pattern)
    in_class = False
    while i < n:
        c = pattern[i]
        if c == "\\":
            if i + 1 >= n:
                raise _InvalidPattern("\\ at end of pattern")
            d = pattern[i + 1]
            i += 2
            if d in "pP":
                if not unicode_mode:
                    out.append(d)
                    continue
                end = pattern.find("}", i)
                if not pattern.startswith("{", i) or end == -1:
                    raise _InvalidPattern("\\p without {name}")
                ranges = list(_property_ranges(pattern[i + 1 : end]))
                out.append(_set(_complement(ranges) if d == "P" else ranges, in_class))
                i = end + 1
            elif d in "sS":
                ranges = list(_whitespace_ranges())
                out.append(_set(_complement(ranges) if d == "S" else ranges, in_class))
            elif d in "dDwWbBfnrtv":
                out.append("\\" + d)
            elif d == "0" and not (i < n and pattern[i] in "0123456789"):
                out.append("\\x00")
            elif d in "123456789":
                # a back reference
                out.append("\\" + d)
            elif d == "c" and i < n and pattern[i].isascii() and pattern[i].isalpha():
                out.append(f"\\x{ord(pattern[i]) % 32:02x}")
                i += 1
            elif d == "x" and i + 2 <= n and all(h in _HEX for h in pattern[i : i + 2]):
                out.append("\\x" + pattern[i : i + 2])
                i += 2
            elif d == "u" and i + 4 <= n and all(h in _HEX for h in pattern[i : i + 4]):
                out.append("\\u" + pattern[i : i + 4])
                i += 4
            elif d == "u" and unicode_mode and pattern.startswith("{", i):
                end = pattern.find("}", i)
                digits = pattern[i + 1 : end] if end != -1 else ""
                if not digits or not all(h in _HEX for h in digits) or int(digits, 16) > sys.maxunicode:
                    raise _InvalidPattern("invalid \\u{..}")
                out.append(_escape_code_point(int(digits, 16)))
                i = end + 1
            elif d == "k" and pattern.startswith("<", i):
                end = pattern.find(">", i)
                if end == -1:
                    raise _InvalidPattern("invalid \\k<name>")
                out.append(f"(?P={pattern[i + 1 : end]})")
                i = end + 1
            elif d.isascii() and d.isalnum():
                if unicode_mode:
                    raise _InvalidPattern(f"invalid escape \\{d}")
                out.append(d)
            else:
                # an escaped character that is not a letter or digit stands for itself
                out.append(re.escape(d))
            continue
        if in_class:
            if c == "]":
                in_class = False
                out.append(c)
            elif c in "[&~|":
                # literal in JavaScript; Python reads [ as a nested set and warns about && ~~ ||
                out.append("\\" + c)
            else:
                out.append(c)
            i += 1
            continue
        if c == "[":
            if pattern.startswith("[^]", i):
                out.append("(?s:.)")
                i += 3
                continue
            if pattern.startswith("[]", i):
                out.append("(?!)")
                i += 2
                continue
            in_class = True
            if pattern.startswith("[^", i):
                out.append("[^")
                i += 2
            else:
                out.append("[")
                i += 1
            continue
        if c == ".":
            out.append(_JS_DOT)
        elif c == "$":
            out.append("\\Z")
        elif c == "(" and pattern.startswith("(?<", i) and not pattern.startswith(("(?<=", "(?<!"), i):
            out.append("(?P<")
            i += 3
            continue
        else:
            out.append(c)
        i += 1
    if in_class:
        raise _InvalidPattern("unterminated character class")
    return "".join(out)
