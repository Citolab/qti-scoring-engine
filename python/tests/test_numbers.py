"""Ported from typescript/test/numbers.spec.ts. The expected values were produced by the C#
engine (.NET 9, InvariantCulture)."""

from __future__ import annotations

import math

import pytest

from qti_scoring_engine.core.numbers import (
    float32_to_string,
    format_float32,
    format_value,
    fround,
    round_to_decimals,
    round_to_significant_digits,
    to_int,
    try_parse_float,
    try_parse_int,
)


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("0.1", "0.1"),
        ("0.3", "0.3"),
        ("1.5", "1.5"),
        ("2", "2"),
        ("1234567.8", "1234568"),
        ("12345678", "12345680"),
        ("0.000001", "0.000001"),
        ("1e-7", "0.0000001"),
        ("0.30000000000000004", "0.3"),
        ("3.14159265358979", "3.141593"),
        ("-0.5", "-0.5"),
        ("1e20", "100000000000000000000"),
        ("100.25", "100.25"),
    ],
)
def test_writes_like_float_to_string_with_a_custom_format(value: str, expected: str) -> None:
    """float.ToString("0.############")"""
    assert format_value(value) == expected


def test_leaves_a_value_that_is_not_a_number_alone() -> None:
    assert format_value("A") == "A"
    assert format_value(None) is None


def test_adds_0_1_and_0_2_up_to_0_3_in_float_as_csharp_does() -> None:
    a = try_parse_float("0.1")
    b = try_parse_float("0.2")
    assert a is not None and b is not None
    total = fround(a + b)
    assert format_float32(total) == "0.3"
    assert try_parse_float(float32_to_string(total)) == try_parse_float("0.3")


def test_writes_the_shortest_text_of_a_float_like_float_to_string() -> None:
    assert float32_to_string(fround(3.14159265358979)) == "3.1415927"
    assert float32_to_string(fround(1234567.8)) == "1234567.8"
    assert float32_to_string(0) == "0"


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("  2 ", 2),
        (".5", 0.5),
        ("5.", 5),
        ("NaN", math.nan),
        ("Infinity", math.inf),
        ("1,5", None),
        ("12 euro", None),
        ("", None),
    ],
)
def test_parses_like_float_try_parse(value: str, expected: float | None) -> None:
    """float.TryParse(NumberStyles.Float)"""
    parsed = try_parse_float(value)
    if expected is None:
        assert parsed is None
    elif math.isnan(expected):
        assert parsed is not None and math.isnan(parsed)
    else:
        assert parsed == expected


def test_reads_integers_written_with_a_zero_fraction_and_with_a_sign() -> None:
    assert try_parse_int("1.0") == 1
    assert try_parse_int("-1") == -1
    assert try_parse_int("1.5") is None


def test_rounds_half_away_from_zero() -> None:
    assert round_to_decimals(2.5, 0) == 3
    assert round_to_decimals(-2.5, 0) == -3
    assert round_to_decimals(1.235, 2) == pytest.approx(1.24, abs=0.5e-10)


def test_rounds_to_significant_digits_on_the_decimal_value_like_system_decimal() -> None:
    assert round_to_significant_digits(1.005, 3) == 1.01
    assert round_to_significant_digits(3.175, 3) == 3.18
    assert round_to_significant_digits(3.1749, 3) == 3.17
    assert round_to_significant_digits(-1234.5, 2) == -1200


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (3.7, 3),
        (-3.7, -3),
        (2147483647.9, 2147483647),
        (1e10, 2147483647),
        (-1e10, -2147483648),
        (math.inf, 2147483647),
        (-math.inf, -2147483648),
        (math.nan, 0),
    ],
)
def test_casts_to_int_like_dotnet_9_truncating_and_saturating(value: float, expected: int) -> None:
    assert to_int(value) == expected
