"""Ported from typescript/test/expressions/value/math-operator.spec.ts."""

from __future__ import annotations

import math

from helpers import (
    create_assessment_item,
    get_default_response_processing_context,
    get_expression_factory,
    parse_element,
)
from qti_scoring_engine.core.model.types import BaseValue


def apply(qti_xml: str) -> BaseValue | None:
    context = get_default_response_processing_context(create_assessment_item([]))
    expression = get_expression_factory().get_value_expression(parse_element(qti_xml), True)
    assert expression is not None
    return expression.apply(context)


def double_parse(value: str | None) -> float:
    """double.Parse(value, CultureInfo.InvariantCulture)"""
    if value is None or value.strip() == "":
        raise ValueError(f"Not a double: {value}")
    try:
        return float(value)
    except ValueError:
        raise ValueError(f"Not a double: {value}") from None


def number(qti_xml: str) -> float:
    result = apply(qti_xml)
    assert result is not None
    return double_parse(result.value)


def container(*values: str) -> str:
    base_values = "".join(f'<qti-base-value base-type="float">{value}</qti-base-value>' for value in values)
    return f"<qti-multiple>{base_values}</qti-multiple>"


def round_to(value: float, precision: int) -> float:
    """Assert.Equal(expected, actual, precision): both rounded to that many decimals (Math.round)."""
    factor = 10**precision
    return math.floor(value * factor + 0.5) / factor


def test_product_multiplies_its_children() -> None:
    assert (
        number("""<qti-product>
                    <qti-base-value base-type="integer">3</qti-base-value>
                    <qti-base-value base-type="integer">50</qti-base-value>
                </qti-product>""")
        == 150
    )


def test_divide_returns_a_float() -> None:
    assert (
        number("""<qti-divide>
                    <qti-base-value base-type="float">10.0</qti-base-value>
                    <qti-base-value base-type="float">2.0</qti-base-value>
                </qti-divide>""")
        == 5.0
    )


def test_divide_by_zero_is_null() -> None:
    assert (
        apply("""<qti-divide>
                    <qti-base-value base-type="float">10.0</qti-base-value>
                    <qti-base-value base-type="float">0</qti-base-value>
                </qti-divide>""")
        is None
    )


def test_integer_divide_rounds_down() -> None:
    assert (
        number("""<qti-integer-divide>
                    <qti-base-value base-type="integer">7</qti-base-value>
                    <qti-base-value base-type="integer">3</qti-base-value>
                </qti-integer-divide>""")
        == 2
    )


def test_integer_modulus_returns_the_remainder() -> None:
    assert (
        number("""<qti-integer-modulus>
                    <qti-base-value base-type="integer">7</qti-base-value>
                    <qti-base-value base-type="integer">3</qti-base-value>
                </qti-integer-modulus>""")
        == 1
    )


def test_power_raises_to_the_power_of_the_second_child() -> None:
    assert (
        number("""<qti-power>
                    <qti-base-value base-type="float">2</qti-base-value>
                    <qti-base-value base-type="float">3</qti-base-value>
                </qti-power>""")
        == 8
    )


def test_round_to_rounds_to_decimal_places() -> None:
    assert (
        number("""<qti-round-to figures="2" rounding-mode="decimalPlaces">
                    <qti-base-value base-type="float">3.14159</qti-base-value>
                </qti-round-to>""")
        == 3.14
    )


def test_round_to_rounds_to_significant_figures() -> None:
    assert (
        number("""<qti-round-to figures="3" rounding-mode="significantFigures">
                    <qti-base-value base-type="float">3.14159</qti-base-value>
                </qti-round-to>""")
        == 3.14
    )


def test_truncate_cuts_towards_zero() -> None:
    assert number('<qti-truncate><qti-base-value base-type="float">6.8</qti-base-value></qti-truncate>') == 6
    assert (
        number('<qti-truncate><qti-base-value base-type="float">-6.8</qti-base-value></qti-truncate>') == -6
    )


def test_integer_to_float_changes_the_base_type() -> None:
    result = apply(
        '<qti-integer-to-float><qti-base-value base-type="integer">3</qti-base-value></qti-integer-to-float>'
    )

    assert result is not None
    assert result.base_type == "float"
    assert double_parse(result.value) == 3.0


def test_math_operator_calculates_the_named_function() -> None:
    assert (
        number(
            '<qti-math-operator name="sqrt">'
            '<qti-base-value base-type="float">16</qti-base-value></qti-math-operator>'
        )
        == 4
    )
    assert (
        number(
            '<qti-math-operator name="abs">'
            '<qti-base-value base-type="float">-2</qti-base-value></qti-math-operator>'
        )
        == 2
    )
    assert (
        number(
            '<qti-math-operator name="log">'
            '<qti-base-value base-type="float">1000</qti-base-value></qti-math-operator>'
        )
        == 3
    )
    assert (
        number(
            '<qti-math-operator name="ln">'
            '<qti-base-value base-type="float">2.718281828459045</qti-base-value></qti-math-operator>'
        )
        == 1
    )


def test_math_operator_without_a_finite_result_is_null() -> None:
    assert (
        apply(
            '<qti-math-operator name="sqrt">'
            '<qti-base-value base-type="float">-1</qti-base-value></qti-math-operator>'
        )
        is None
    )


def test_math_constant_returns_pi_and_e() -> None:
    assert number('<qti-math-constant name="pi"/>') == math.pi
    assert number('<qti-math-constant name="e"/>') == math.e


def test_stats_operator_calculates_the_mean() -> None:
    assert number(f'<qti-stats-operator name="mean">{container("2", "4", "9")}</qti-stats-operator>') == 5


def test_stats_operator_calculates_the_median() -> None:
    assert (
        number(f'<qti-stats-operator name="median">{container("1", "3", "4", "7")}</qti-stats-operator>')
        == 3.5
    )


def test_stats_operator_calculates_the_population_standard_deviation() -> None:
    assert (
        number(
            f'<qti-stats-operator name="popSD">{container("2", "4", "4", "4", "5", "5", "7", "9")}'
            "</qti-stats-operator>"
        )
        == 2
    )


def test_stats_operator_calculates_the_sample_standard_deviation() -> None:
    # mean 4.5, sum of squares 13.5, divided by n - 1 is 2.7, the square root of which is 1.643
    assert round_to(
        number(
            f'<qti-stats-operator name="sampleSD">{container("2", "4", "4", "5", "5", "7")}'
            "</qti-stats-operator>"
        ),
        3,
    ) == round_to(1.643, 3)


def test_gcd_and_lcm() -> None:
    assert (
        number("""<qti-gcd>
                    <qti-base-value base-type="integer">12</qti-base-value>
                    <qti-base-value base-type="integer">18</qti-base-value>
                    <qti-base-value base-type="integer">24</qti-base-value>
                </qti-gcd>""")
        == 6
    )
    assert (
        number("""<qti-lcm>
                    <qti-base-value base-type="integer">4</qti-base-value>
                    <qti-base-value base-type="integer">6</qti-base-value>
                </qti-lcm>""")
        == 12
    )


def test_a_child_that_is_not_a_number_makes_the_operator_null() -> None:
    assert (
        apply("""<qti-product>
                    <qti-base-value base-type="integer">3</qti-base-value>
                    <qti-null/>
                </qti-product>""")
        is None
    )
