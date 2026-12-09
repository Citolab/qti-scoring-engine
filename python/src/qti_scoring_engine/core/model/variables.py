from __future__ import annotations

from dataclasses import dataclass, field
from typing import TypeAlias

from ..numbers import (
    double_to_string,
    float32_to_string,
    format_value,
    js_number_to_string,
    js_trunc,
    try_parse_double,
)
from ..xml import ElementSpec
from .types import BaseType, BaseValue, Cardinality, Shape, is_container_cardinality


@dataclass
class MapEntry:
    map_key: str
    mapped_value: float
    case_sensitive: bool


@dataclass
class Mapping:
    """<qti-mapping default-value="0" lower-bound="0" upper-bound="1"> with its map entries."""

    default_value: float
    lower_bound: float | None = None
    upper_bound: float | None = None
    map_entries: list[MapEntry] = field(default_factory=list)


@dataclass
class AreaMapEntry:
    coords: str
    shape: Shape
    mapped_value: float


@dataclass
class AreaMapping:
    default_value: float
    lower_bound: float | None = None
    upper_bound: float | None = None
    area_mappings: list[AreaMapEntry] = field(default_factory=list)


@dataclass
class InterpolationTableEntry:
    source_value: float
    target_value: float


@dataclass
class MatchTableEntry:
    """
    An entry of a qti-match-table: an exact source value and what it maps to. Unlike the
    interpolation table it does not cover a range, so the source value is kept as written.
    """

    source_value: str
    target_value: str


@dataclass
class ResponseDeclaration:
    identifier: str
    cardinality: Cardinality
    base_type: BaseType
    correct_response: str | None = None
    correct_responses: list[str] | None = None
    correct_response_interpretation: str | None = None
    default_values: list[str] | None = None
    default_fields: dict[str, BaseValue] | None = None
    """The default of a record declaration, by field identifier."""
    mapping: Mapping | None = None
    area_mapping: AreaMapping | None = None


OutcomeValue: TypeAlias = str | float | None
"""A value an outcome holds: text, or a number the engine set itself (such as a reset to 0)."""


@dataclass
class OutcomeDeclaration:
    identifier: str
    cardinality: Cardinality
    base_type: BaseType
    default_value: OutcomeValue = None
    default_fields: dict[str, BaseValue] | None = None
    """The default of a record declaration: one qti-value per field."""
    default_values: list[str] | None = None
    """
    The default of a multiple or ordered declaration: every qti-value of qti-default-value, in
    order. None when there is none, which makes the outcome start as NULL.
    """
    interpolation_table: list[InterpolationTableEntry | None] | None = None
    match_table: list[MatchTableEntry] | None = None


@dataclass
class OutcomeVariable:
    identifier: str
    cardinality: Cardinality
    base_type: BaseType
    value: OutcomeValue = None
    values: list[str] | None = None
    """
    The values of a multiple or ordered outcome, in order. None or empty is NULL. Not used for
    single and record outcomes.
    """
    fields: dict[str, BaseValue] | None = None
    """The fields of a record variable, by field identifier. None for every other cardinality."""


@dataclass
class ResponseVariable:
    identifier: str
    cardinality: Cardinality
    base_type: BaseType
    value: str | None = None
    """The values joined with '&' once there is more than one."""
    values: list[str] | None = None
    fields: dict[str, BaseValue] | None = None
    """The fields of a record variable, by field identifier. None for every other cardinality."""


def is_container(
    variable: OutcomeDeclaration | OutcomeVariable | ResponseDeclaration | ResponseVariable | None,
) -> bool:
    return is_container_cardinality(variable.cardinality if variable is not None else None)


def outcome_value_to_string(value: OutcomeValue) -> str | None:
    """The text of an outcome value, as C# object.ToString() writes it."""
    if value is None:
        return None
    return str(value) if isinstance(value, str) else float32_to_string(value)


def get_default_value_by_base_type(base_type: BaseType) -> str | None:
    """What an outcome starts as when its declaration has no default: 0 for a number."""
    return "0" if base_type == "float" or base_type == "integer" else None


def copy_fields(fields: dict[str, BaseValue] | None) -> dict[str, BaseValue] | None:
    """
    A copy of a record, so that a variable built from a declaration does not write through to
    the declaration that every result shares.
    """
    if fields is None:
        return None
    return {
        key: BaseValue(
            identifier=field.identifier if field is not None else None,
            base_type=field.base_type if field is not None else "string",
            cardinality=field.cardinality if field is not None else None,
            value=field.value if field is not None else None,
        )
        for key, field in fields.items()
    }


def to_variable(declaration: OutcomeDeclaration) -> OutcomeVariable:
    """A new outcome variable that starts at the default of its declaration."""
    if is_container(declaration):
        value: OutcomeValue = None
    elif declaration.default_value is None:
        value = get_default_value_by_base_type(declaration.base_type)
    else:
        value = declaration.default_value
    return OutcomeVariable(
        identifier=declaration.identifier,
        base_type=declaration.base_type,
        cardinality=declaration.cardinality,
        fields=copy_fields(declaration.default_fields),
        # a copy, so that a variable does not write through to the shared declaration
        values=list(declaration.default_values) if declaration.default_values is not None else None,
        value=value,
    )


create_variable = to_variable
"""Same as to_variable; the C# engine has both names."""


def outcome_variable_to_base_value(variable: OutcomeVariable) -> BaseValue | None:
    """The value of an outcome variable as expressions read it. An empty container is NULL."""
    if variable.cardinality == "record":
        return BaseValue(
            identifier=variable.identifier,
            base_type=variable.base_type,
            cardinality="record",
            fields=variable.fields,
        )
    if is_container(variable):
        if not variable.values:
            return None
        return BaseValue(
            identifier=variable.identifier,
            base_type=variable.base_type,
            cardinality=variable.cardinality,
            values=list(variable.values),
        )
    return BaseValue(
        base_type=variable.base_type,
        value=(
            get_default_value_by_base_type(variable.base_type)
            if variable.value is None
            else outcome_value_to_string(variable.value)
        ),
    )


def to_record_value_elements(fields: dict[str, BaseValue] | None) -> list[ElementSpec]:
    """The value elements of a record variable, as they are written back to a result."""
    if fields is None:
        return []
    return [
        ElementSpec(
            name="value",
            attributes={
                "fieldIdentifier": key,
                "baseType": field.base_type if field is not None else "string",
            },
            text=(field.value if field is not None else None) or "",
        )
        for key, field in fields.items()
    ]


def outcome_variable_to_element(variable: OutcomeVariable) -> ElementSpec:
    """The outcomeVariable element of a result, as the engine writes it."""
    identifier = variable.identifier or ""
    if variable.cardinality == "record":
        # a record has no base-type of its own: every field carries its own.
        return ElementSpec(
            name="outcomeVariable",
            attributes={"identifier": identifier, "cardinality": variable.cardinality},
            children=to_record_value_elements(variable.fields),
        )
    if is_container(variable):
        # Results Reporting: one value element per member, none at all when it is NULL. Members
        # are only reformatted when they are numbers: an identifier such as "01" is not a score.
        is_numeric = variable.base_type == "float" or variable.base_type == "integer"
        return ElementSpec(
            name="outcomeVariable",
            attributes={
                "identifier": identifier,
                "cardinality": variable.cardinality,
                "baseType": variable.base_type,
            },
            children=[
                ElementSpec(name="value", text=(format_value(member) if is_numeric else member) or "")
                for member in (variable.values or [])
            ],
        )
    value = format_value(outcome_value_to_string(variable.value))
    return ElementSpec(
        name="outcomeVariable",
        attributes={
            "identifier": identifier,
            "cardinality": variable.cardinality,
            "baseType": variable.base_type,
        },
        children=[ElementSpec(name="value", text=value or "")],
    )


def to_candidate_values(response_variable: ResponseVariable | None) -> list[str | None]:
    """
    The values of a response, one by one, the way the mapping operators need them. Values holds
    them separately; Value holds them joined with an '&' once there is more than one, which
    matches no map key and no point, so anything but a single response is mapped from Values.
    A single response that carries several values is mapped from Values as well - the same
    workaround for invalid response declarations that qti-variable makes.
    """
    if response_variable is None:
        return []
    has_more_than_one_value = response_variable.values is not None and len(response_variable.values) > 1
    if response_variable.cardinality == "single" and not has_more_than_one_value:
        # changing a response writes Value, so for a single response that is the one to map
        return [response_variable.value]
    if response_variable.values is not None:
        return list(response_variable.values)
    return [response_variable.value]


def to_value_list(base_value: BaseValue | None) -> list[str] | None:
    """
    The members of a container. A single value is a container of one and NULL is no container
    at all, which is how the container operators treat them.
    """
    if base_value is None:
        return None
    if base_value.values is not None:
        return base_value.values
    return [] if base_value.value is None else [base_value.value]


def try_get_number(base_value: BaseValue | None) -> float | None:
    """
    The numeric value of an expression result. A NULL or non-numeric value has none, which
    makes the operator reading it NULL as well.
    """
    if base_value is None or base_value.value is None:
        return None
    return try_parse_double(base_value.value)


def float_to_base_value(value: float) -> BaseValue:
    """A C# float as a value: the shortest text that reads back as the same 32-bit number."""
    return BaseValue(base_type="float", value=float32_to_string(value))


def double_to_base_value(value: float) -> BaseValue:
    """A C# double as a value."""
    return BaseValue(base_type="float", value=double_to_string(value))


def int_to_base_value(value: float) -> BaseValue:
    """A C# int as a value."""
    return BaseValue(base_type="integer", value=js_number_to_string(js_trunc(value)))


def string_to_base_value(value: str | None) -> BaseValue:
    return BaseValue(base_type="string", value=value)


def bool_to_base_value(value: bool) -> BaseValue:
    return BaseValue(base_type="boolean", value="true" if value else "false")


def to_outcome_declaration(value: float, identifier: str = "SCORE") -> OutcomeDeclaration:
    """A float outcome declaration with a default, as the engine adds for summed test scores."""
    return OutcomeDeclaration(
        identifier=identifier, base_type="float", cardinality="single", default_value=value
    )


def outcome_declaration_to_element(declaration: OutcomeDeclaration) -> ElementSpec:
    """The qti-outcome-declaration element of a declaration."""
    return ElementSpec(
        name="qti-outcome-declaration",
        attributes={
            "identifier": declaration.identifier or "",
            "cardinality": declaration.cardinality,
            "base-type": declaration.base_type,
        },
        children=[
            ElementSpec(
                name="qti-default-value",
                children=[
                    ElementSpec(
                        name="qti-value", text=outcome_value_to_string(declaration.default_value) or ""
                    )
                ],
            )
        ],
    )
