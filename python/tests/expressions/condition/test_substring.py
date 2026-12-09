"""Ported from typescript/test/expressions/condition/substring.spec.ts."""

from __future__ import annotations

from helpers import get_default_response_processing_context, get_expression_factory, parse_element
from qti_scoring_engine.core.expressions.condition.substring import Substring


def string_value(value: str) -> str:
    """ "value".ToBaseValue().ToXElement()"""
    return f'<qti-base-value base-type="string">{value}</qti-base-value>'


def test_is_substring() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    substring = Substring()
    substring_element = parse_element(
        f"<qti-substring>{string_value('Me')}{string_value('TestMe!')}</qti-substring>"
    )

    # act
    substring.init(substring_element, get_expression_factory())
    result = substring.execute(context)

    # assert
    assert result is True


def test_is_substring_in_correct() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    substring = Substring()
    substring_element = parse_element(
        f"<qti-substring>{string_value('Not')}{string_value('TestMe!')}</qti-substring>"
    )

    # act
    substring.init(substring_element, get_expression_factory())
    result = substring.execute(context)

    # assert
    assert result is False


def test_is_substring_incorrect_casing() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    substring = Substring()
    substring_element = parse_element(
        f"<qti-substring>{string_value('me')}{string_value('TestMe!')}</qti-substring>"
    )

    # act
    substring.init(substring_element, get_expression_factory())
    result = substring.execute(context)

    # assert
    assert result is False


def test_is_substring_correct_casing() -> None:
    # arrange
    context = get_default_response_processing_context(None)
    substring = Substring()
    substring_element = parse_element(
        f'<qti-substring case-sensitive="false">{string_value("me")}{string_value("TestMe!")}</qti-substring>'
    )

    # act
    substring.init(substring_element, get_expression_factory())
    result = substring.execute(context)

    # assert
    assert result is True
