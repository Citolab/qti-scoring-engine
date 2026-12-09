"""Ported from typescript/test/expressions/value/map-response.spec.ts."""

from __future__ import annotations

import re

from helpers import (
    create_assessment_item,
    get_default_response_processing_context,
    get_expression_factory,
    parse_element,
    to_response_variable,
)
from qti_scoring_engine.core.expressions.general.map_response import MapResponse
from qti_scoring_engine.core.model.variables import MapEntry, Mapping, ResponseDeclaration


def int_parse(value: str | None) -> int:
    """int.Parse: only an integer is accepted."""
    if value is None or not re.fullmatch(r"\s*[+-]?[0-9]+\s*", value):
        raise ValueError(f"Not an integer: {value}")
    return int(value)


def response_declaration() -> ResponseDeclaration:
    return ResponseDeclaration(
        base_type="string",
        cardinality="single",
        identifier="RESPONSE",
        mapping=Mapping(
            default_value=0,
            map_entries=[
                MapEntry(map_key="A", mapped_value=1, case_sensitive=False),
                MapEntry(map_key="B", mapped_value=2, case_sensitive=False),
                MapEntry(map_key="C", mapped_value=3, case_sensitive=False),
            ],
        ),
    )


def score_for(response: str) -> str | None:
    # arrange
    response_variable = to_response_variable(response)
    assessment_item = create_assessment_item([], [response_declaration()])
    context = get_default_response_processing_context(assessment_item)
    assert context.item_result is not None
    context.item_result.response_variables = {response_variable.identifier: response_variable}
    context.response_variables = context.item_result.response_variables

    map_response_element = parse_element('<mapResponse identifier="RESPONSE"/>')
    map_response = MapResponse()
    # act
    map_response.init(map_response_element, get_expression_factory())
    score = map_response.apply(context)
    assert score is not None
    return score.value


def test_map_a() -> None:
    assert int_parse(score_for("A")) == 1


def test_map_b() -> None:
    assert int_parse(score_for("B")) == 2


def test_map_c() -> None:
    assert int_parse(score_for("C")) == 3
