from __future__ import annotations

from typing import TYPE_CHECKING

from ..model.types import BaseType, BaseValue
from ..model.variables import (
    MapEntry,
    OutcomeDeclaration,
    OutcomeVariable,
    outcome_value_to_string,
    to_variable,
    try_get_number,
)
from ..numbers import (
    js_number_to_string,
    js_trim,
    js_trunc,
    strip_alphanumerics,
    try_parse_double,
    try_parse_float,
    try_parse_int,
    try_parse_int_literal,
)

if TYPE_CHECKING:
    from ..options import ResponseProcessingOptions
    from ..processing.context import ProcessingContext
    from .base import ValueExpression


def try_parse_bool(value: str | None) -> bool | None:
    """bool.TryParse: "true" or "false", ignoring case and surrounding white space."""
    trimmed = js_trim(value).lower() if value is not None else None
    if trimmed == "true":
        return True
    if trimmed == "false":
        return False
    return None


def _options_of(ctx: ProcessingContext) -> ResponseProcessingOptions | None:
    return getattr(ctx, "options", None)


def _js_value(value: str | None) -> str:
    """A value in a message, as a JavaScript template literal writes it."""
    return "null" if value is None else value


def compare_single_values(
    value1: str | None,
    value2: str | None,
    base_type: BaseType,
    ctx: ProcessingContext,
) -> bool:
    """Whether two single values are equal for their base type."""
    if not value1 or not value2:
        return False
    options = _options_of(ctx)
    if (base_type == "integer" or base_type == "float") and (
        options is not None and options.strip_alphanumerics_from_numeric_responses
    ):
        value1 = strip_alphanumerics(value1, True)
        value2 = strip_alphanumerics(value2, True)
    if base_type in ("identifier", "string", "uri", "file", "intOrIdentifier"):
        # uri, file and intOrIdentifier have no richer comparison than their literal value
        return value1 == value2
    if base_type == "boolean":
        bool1 = try_parse_bool(value1)
        bool2 = try_parse_bool(value2)
        if bool1 is not None and bool2 is not None:
            return bool1 == bool2
        ctx.log_error(f"Cannot convert {value1} and/or {value2} to boolean.")
    elif base_type == "duration":
        # a duration is a number of seconds, so it compares like a float
        duration1 = try_parse_float(value1)
        duration2 = try_parse_float(value2)
        if duration1 is not None and duration2 is not None:
            return duration1 == duration2
        ctx.log_error(f"Cannot convert {value1} and/or {value2} to a duration.")
    elif base_type == "integer":
        int1 = try_parse_int(value1)
        int2 = try_parse_int(value2)
        if int1 is not None and int2 is not None:
            return int1 == int2
        ctx.log_error(f"Cannot convert {value1} and/or {value2} to int.")
    elif base_type == "float":
        float1 = try_parse_float(value1)
        float2 = try_parse_float(value2)
        if float1 is not None and float2 is not None:
            return float1 == float2
        ctx.log_error(f"couldn't convert {value1} and/or {value2} to float.")
    elif base_type == "pair" or base_type == "directedPair":
        pair1 = value1.split(" ")
        pair2 = value2.split(" ")
        if len(pair1) == 2 and len(pair2) == 2:
            # sort values because order is not important
            # WORKAROUND TO SUPPORT DIRECT PAIRS MIXED UP. ACTUALLY SHOULD ONLY BE SORTED FOR PAIRS
            if base_type == "pair":
                pair1.sort(key=_ordinal_key)
                pair2.sort(key=_ordinal_key)
            return " ".join(pair1) == " ".join(pair2)
        ctx.log_warning(
            f"compared two pair but one of the values does not have 2 values: 1: {value1} 2: {value2}"
        )
    return False


def _ordinal_key(value: str) -> bytes:
    """
    List.Sort() on strings uses the culture's comparer; for the identifiers of a pair any
    consistent order does. The TypeScript compares UTF-16 code units, and so does this.
    """
    return value.encode("utf-16-be", "surrogatepass")


def compare_map_entry(
    map_entry: MapEntry,
    value2: str | None,
    base_type: BaseType,
    ctx: ProcessingContext,
) -> bool:
    """Whether a map entry matches a value, honouring its case-sensitive attribute."""
    if map_entry.case_sensitive:
        return compare_single_values(map_entry.map_key, value2, base_type, ctx)
    map_key = map_entry.map_key if not js_trim(map_entry.map_key or "") else map_entry.map_key.upper()
    value2_upper = value2 if not js_trim(value2 or "") else (value2 or "").upper()
    return compare_single_values(map_key, value2_upper, base_type, ctx)


def get_outcome_variable(
    id: str,
    outcome_declaration: OutcomeDeclaration | None,
    ctx: ProcessingContext,
    create_if_not_exists: bool = True,
) -> OutcomeVariable | None:
    """The outcome variable with this identifier, created from its declaration when it is missing."""
    if not id:
        ctx.log_error("Cannot find attribute identifier")
        return None
    if id not in ctx.outcome_variables:
        if create_if_not_exists and outcome_declaration is not None:
            ctx.outcome_variables[id] = to_variable(outcome_declaration)
        else:
            ctx.log_error(f"Outcome {id} couldn't be found.")
    return ctx.outcome_variables.get(id)


def get_outcome_declaration(id: str, ctx: ProcessingContext) -> OutcomeDeclaration | None:
    if not id:
        ctx.log_error("Cannot find attribute identifier")
        return None
    declaration = ctx.outcome_declarations.get(id)
    if declaration is None:
        ctx.log_error(f"Cannot find outcomeDeclaration: {id}")
        return None
    return declaration


def prepare_for_compare(
    expressions: list[ValueExpression],
    ctx: ProcessingContext,
    attributes: dict[str, str],
    force_base_type: BaseType | None = None,
) -> tuple[BaseValue, BaseValue] | None:
    """
    The two values an operator compares. Applies case-sensitive="false" by lowering both, and a
    forced base type. None when there are not two or one of them is NULL.
    """
    values = [expression.apply(ctx) for expression in expressions]
    ctx.log_information(
        "member check. Values: " + ", ".join(v.value for v in values if v is not None and v.value is not None)
    )
    case_sensitive = (
        try_parse_bool(attributes.get("case-sensitive")) if "case-sensitive" in attributes else None
    )
    if case_sensitive is False:
        ctx.log_information("member check not case-sensitive")
        for v in values:
            if v is not None:
                # a container has no single value, its members are in values
                v.value = v.value.lower() if v.value is not None else v.value
                v.values = [member.lower() for member in v.values] if v.values is not None else v.values
    if len(values) != 2:
        ctx.log_error(f"unexpected values to compare: expected: 2, retrieved: {len(values)}")
        return None
    value1, value2 = values
    if value1 is None or value2 is None:
        return None
    if force_base_type:
        value1.base_type = force_base_type
        value2.base_type = force_base_type
    if value1.base_type != value2.base_type:
        ctx.log_warning(
            f"baseType response and outcome does not match: {value1.base_type} and {value2.base_type}. "
            f"Proceeding with type: {value2.base_type}"
        )
    return value1, value2


def value_is_member_of(
    expressions: list[ValueExpression],
    ctx: ProcessingContext,
    attributes: dict[str, str],
    force_base_type: BaseType | None = None,
) -> bool:
    """Whether the first value is one of the members of the second."""
    values = prepare_for_compare(expressions, ctx, attributes, force_base_type)
    if values is None:
        return False
    value1, value2 = values
    possible_matches: list[BaseValue] = (
        [
            BaseValue(base_type=value2.base_type, identifier=value2.identifier, value=value)
            for value in value2.values
        ]
        if value2.values is not None
        else [value2]
    )
    return any(
        compare_single_values(value1.value, possible_match.value, possible_match.base_type, ctx)
        for possible_match in possible_matches
    )


def try_resolve_integer(attribute_value: str | None, ctx: ProcessingContext) -> float | None:
    """
    Resolves an attribute that is an integer or the identifier of a variable holding one, as
    the spec allows for e.g. number-repeats, min/max and figures. None when it is neither.

    A variable can hold infinity or NaN, which stay as they are (Math.trunc in the TypeScript),
    so the result is a float rather than an int.
    """
    if attribute_value is None or not js_trim(attribute_value):
        return None
    value = js_trim(attribute_value)
    literal = try_parse_int_literal(value)
    if literal is not None:
        return literal
    variable_value: str | None = None
    if value in ctx.outcome_variables:
        variable_value = outcome_value_to_string(ctx.outcome_variables[value].value)
    elif value in ctx.response_variables:
        variable_value = ctx.response_variables[value].value
    referenced = try_parse_double(variable_value)
    return None if referenced is None else js_trunc(referenced)


def get_numbers(
    expressions: list[ValueExpression], ctx: ProcessingContext, operator_name: str
) -> list[float] | None:
    """
    The numbers of every child of a numeric operator. None when one of them is NULL or not a
    number: the operator itself is then NULL, as the spec prescribes.
    """
    numbers: list[float] = []
    for expression in expressions:
        base_value = expression.apply(ctx)
        number = try_get_number(base_value)
        if number is None:
            shown = "undefined" if base_value is None else _js_value(base_value.value)
            ctx.log_information(f"{operator_name}: '{shown}' is not a number, the result is null.")
            return None
        numbers.append(number)
    return numbers


def get_durations(
    expressions: list[ValueExpression], ctx: ProcessingContext, operator_name: str
) -> list[float] | None:
    """
    The two durations a duration operator compares, in seconds. None when there are not exactly
    two or one of them is not a duration.
    """
    if len(expressions) != 2:
        ctx.log_error(f"{operator_name} should have two child expressions, found: {len(expressions)}")
        return None
    durations = get_numbers(expressions, ctx, operator_name)
    if durations is None:
        return None
    if durations[0] < 0 or durations[1] < 0:
        ctx.log_error(
            f"{operator_name} compared a negative duration: {js_number_to_string(durations[0])} "
            f"and {js_number_to_string(durations[1])}"
        )
        return None
    return durations
