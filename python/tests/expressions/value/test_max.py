"""Ported from typescript/test/expressions/value/max.spec.ts."""

from __future__ import annotations

import re

from helpers import (
    create_assessment_item,
    get_default_response_processing_context,
    get_expression_factory,
    parse_element,
)
from qti_scoring_engine.core.expressions.value.max import Max
from qti_scoring_engine.core.numbers import float32_to_string


def float_base_value(value: float) -> str:
    """float.ToBaseValue().ToXElement()"""
    return f'<qti-base-value base-type="float">{float32_to_string(value)}</qti-base-value>'


def int_parse(value: str | None) -> int:
    """int.Parse: only an integer is accepted."""
    if value is None or not re.fullmatch(r"\s*[+-]?[0-9]+\s*", value):
        raise ValueError(f"Not an integer: {value}")
    return int(value)


def apply_max(*values: float) -> str | None:
    assessment_item = create_assessment_item([])
    context = get_default_response_processing_context(assessment_item)
    max_element = parse_element(f"<qti-max>{''.join(float_base_value(value) for value in values)}</qti-max>")
    max_ = Max()
    max_.init(max_element, get_expression_factory())
    # act
    result = max_.apply(context)
    assert result is not None
    return result.value


def test_qti_max_is_zero() -> None:
    assert int_parse(apply_max(0.0, 0.0)) == 0


def test_qti_max_is_one() -> None:
    assert int_parse(apply_max(0.0, 1.0, 0.0)) == 1


def test_qti_max_is_three() -> None:
    assert int_parse(apply_max(3.0, 1.0, 2.0)) == 3
