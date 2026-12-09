from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal, TypeAlias

from ..numbers import js_trim

BaseType: TypeAlias = Literal[
    "identifier",
    "string",
    "float",
    "boolean",
    "integer",
    "point",
    "pair",
    "directedPair",
    "duration",
    "file",
    "uri",
    "intOrIdentifier",
]
"""The base types of QTI, spelled as in the specification."""

Cardinality: TypeAlias = Literal["single", "multiple", "ordered", "record"]

Shape: TypeAlias = Literal["circle", "ellipse", "poly", "rect", "default"]

ProcessingType: TypeAlias = Literal["responseProcessing", "outcomeProcessing"]
"""Which processing an expression sits in."""


@dataclass
class BaseValue:
    """
    A value as expressions pass it around. Numbers, booleans and points are all kept as the text
    QTI writes them in.
    """

    base_type: BaseType
    value: str | None = None
    """The value of a single value."""
    identifier: str | None = None
    cardinality: Cardinality | None = None
    values: list[str] | None = None
    """The members of a multiple or ordered value, in order."""
    fields: dict[str, BaseValue] | None = None
    """
    The fields of a record, by field identifier. Only set when the cardinality is record;
    qti-field-value reads a single one of them.
    """


CustomOperator: TypeAlias = Callable[[list["BaseValue | None"]], "BaseValue | None"]
"""
An operator for qti-custom-operator, registered by the value of its `definition` attribute.
It gets the values of the child expressions, in order, and returns the result; None is NULL.
"""

_BASE_TYPES: dict[str, BaseType] = {
    "identifier": "identifier",
    "float": "float",
    "integer": "integer",
    "string": "string",
    "pair": "pair",
    "directedpair": "directedPair",
    "point": "point",
    "boolean": "boolean",
    "duration": "duration",
    "file": "file",
    "uri": "uri",
    "intoridentifier": "intOrIdentifier",
}


def to_base_type(value: str | None, warn: Callable[[str], None] | None = None) -> BaseType:
    """
    The base type a base-type attribute names, ignoring case. Falls back to string, as the C#
    engine does, but says so.
    """
    if not value:
        return "string"
    base_type = _BASE_TYPES.get(js_trim(value).lower())
    if base_type:
        return base_type
    if warn is not None:
        warn(f"Unknown base-type: {value}. Treating it as a string.")
    return "string"


_CARDINALITIES: dict[str, Cardinality] = {"multiple": "multiple", "ordered": "ordered", "record": "record"}
_SHAPES: dict[str, Shape] = {"ellipse": "ellipse", "poly": "poly", "rect": "rect", "default": "default"}


def to_cardinality(value: str | None) -> Cardinality:
    return _CARDINALITIES.get(value or "", "single")


def to_shape(value: str | None) -> Shape:
    return _SHAPES.get(value or "", "circle")


def is_container_cardinality(cardinality: Cardinality | None) -> bool:
    return cardinality == "multiple" or cardinality == "ordered"
