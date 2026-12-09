"""Ported from typescript/test/expressions/condition/round.spec.ts."""

from __future__ import annotations

from helpers import get_default_response_processing_context, get_expression_factory, parse_element
from qti_scoring_engine.core.expressions.value.round import Round
from qti_scoring_engine.core.numbers import float32_to_string, fround


def float_base_value(value: float) -> str:
    """float.ToBaseValue().ToXElement()"""
    return f'<qti-base-value base-type="float">{float32_to_string(value)}</qti-base-value>'


def parse_float32(value: str | None) -> float:
    """float.Parse(value, CultureInfo.InvariantCulture)"""
    if value is None or value.strip() == "":
        raise ValueError(f"Not a float: {value}")
    try:
        result = float(value)
    except ValueError:
        raise ValueError(f"Not a float: {value}") from None
    return fround(result)


def test_round6_5() -> None:
    context = get_default_response_processing_context(None)
    round_ = Round()
    round_element = parse_element(f"<qti-round>{float_base_value(6.5)}</qti-round>")

    round_.init(round_element, get_expression_factory())
    score = round_.apply(context)

    assert parse_float32(score.value if score is not None else None) == 7


def test_round6_8() -> None:
    context = get_default_response_processing_context(None)
    round_ = Round()
    round_element = parse_element(f"<qti-round>{float_base_value(6.8)}</qti-round>")
    round_.init(round_element, get_expression_factory())
    score = round_.apply(context)

    assert parse_float32(score.value if score is not None else None) == 7


def test_round6_49() -> None:
    context = get_default_response_processing_context(None)
    round_ = Round()
    round_element = parse_element(f"<qti-round>{float_base_value(6.49)}</qti-round>")
    round_.init(round_element, get_expression_factory())
    score = round_.apply(context)

    assert parse_float32(score.value if score is not None else None) == 6
