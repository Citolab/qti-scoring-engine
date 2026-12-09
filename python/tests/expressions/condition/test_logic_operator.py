"""Ported from typescript/test/expressions/condition/logic-operator.spec.ts."""

from __future__ import annotations

from helpers import (
    create_assessment_item,
    get_default_response_processing_context,
    get_expression_factory,
    parse_element,
)

TRUE = (
    '<qti-gte><qti-base-value base-type="float">1</qti-base-value>'
    '<qti-base-value base-type="float">1</qti-base-value></qti-gte>'
)
FALSE = (
    '<qti-gte><qti-base-value base-type="float">0</qti-base-value>'
    '<qti-base-value base-type="float">1</qti-base-value></qti-gte>'
)


def execute(qti_xml: str) -> bool:
    context = get_default_response_processing_context(create_assessment_item([]))
    expression = get_expression_factory().get_condition_expression(parse_element(qti_xml), True)
    assert expression is not None
    return expression.execute(context)


def test_any_n_is_true_between_min_and_max() -> None:
    assert execute(f'<qti-any-n min="2" max="3">{TRUE}{TRUE}{FALSE}</qti-any-n>') is True


def test_any_n_is_false_below_min() -> None:
    assert execute(f'<qti-any-n min="2" max="3">{TRUE}{FALSE}{FALSE}</qti-any-n>') is False


def test_any_n_is_false_above_max() -> None:
    assert execute(f'<qti-any-n min="1" max="2">{TRUE}{TRUE}{TRUE}</qti-any-n>') is False


def test_pattern_match_matches_the_whole_value() -> None:
    assert (
        execute(
            '<qti-pattern-match pattern="[0-9]{3}">'
            '<qti-base-value base-type="string">123</qti-base-value></qti-pattern-match>'
        )
        is True
    )
    assert (
        execute(
            '<qti-pattern-match pattern="[0-9]{3}">'
            '<qti-base-value base-type="string">1234</qti-base-value></qti-pattern-match>'
        )
        is False
    )
    assert (
        execute(
            '<qti-pattern-match pattern="[0-9]{3}">'
            '<qti-base-value base-type="string">12a</qti-base-value></qti-pattern-match>'
        )
        is False
    )


def test_pattern_match_with_an_invalid_pattern_is_false() -> None:
    assert (
        execute(
            '<qti-pattern-match pattern="[0-9">'
            '<qti-base-value base-type="string">123</qti-base-value></qti-pattern-match>'
        )
        is False
    )


def test_inside_checks_a_point_against_a_shape() -> None:
    assert (
        execute(
            '<qti-inside shape="circle" coords="100,100,15">'
            '<qti-base-value base-type="point">100 105</qti-base-value></qti-inside>'
        )
        is True
    )
    assert (
        execute(
            '<qti-inside shape="circle" coords="100,100,15">'
            '<qti-base-value base-type="point">200 200</qti-base-value></qti-inside>'
        )
        is False
    )


def test_inside_supports_a_rect() -> None:
    assert (
        execute(
            '<qti-inside shape="rect" coords="0,0,100,100">'
            '<qti-base-value base-type="point">50 50</qti-base-value></qti-inside>'
        )
        is True
    )
    assert (
        execute(
            '<qti-inside shape="rect" coords="0,0,100,100">'
            '<qti-base-value base-type="point">150 50</qti-base-value></qti-inside>'
        )
        is False
    )


def test_duration_lt_compares_two_durations() -> None:
    assert (
        execute(
            '<qti-duration-lt><qti-base-value base-type="duration">10.5</qti-base-value>'
            '<qti-base-value base-type="duration">20</qti-base-value></qti-duration-lt>'
        )
        is True
    )
    assert (
        execute(
            '<qti-duration-lt><qti-base-value base-type="duration">20</qti-base-value>'
            '<qti-base-value base-type="duration">20</qti-base-value></qti-duration-lt>'
        )
        is False
    )


def test_duration_gte_compares_two_durations() -> None:
    assert (
        execute(
            '<qti-duration-gte><qti-base-value base-type="duration">20</qti-base-value>'
            '<qti-base-value base-type="duration">20</qti-base-value></qti-duration-gte>'
        )
        is True
    )
    assert (
        execute(
            '<qti-duration-gte><qti-base-value base-type="duration">10</qti-base-value>'
            '<qti-base-value base-type="duration">20</qti-base-value></qti-duration-gte>'
        )
        is False
    )
