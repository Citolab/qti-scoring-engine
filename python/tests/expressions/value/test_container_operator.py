"""Ported from typescript/test/expressions/value/container-operator.spec.ts."""

from __future__ import annotations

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


def execute(qti_xml: str) -> bool:
    context = get_default_response_processing_context(create_assessment_item([]))
    expression = get_expression_factory().get_condition_expression(parse_element(qti_xml), True)
    assert expression is not None
    return expression.execute(context)


def test_multiple_builds_a_container() -> None:
    result = apply("""<qti-multiple>
                    <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                    <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                </qti-multiple>""")

    assert result is not None
    assert result.cardinality == "multiple"
    assert result.values == ["ChoiceA", "ChoiceB"]


def test_multiple_flattens_containers_and_skips_nulls() -> None:
    result = apply("""<qti-multiple>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                    <qti-null/>
                    <qti-base-value base-type="identifier">ChoiceC</qti-base-value>
                </qti-multiple>""")

    assert result is not None
    assert result.values == ["ChoiceA", "ChoiceB", "ChoiceC"]


def test_container_size_counts_the_values() -> None:
    result = apply("""<qti-container-size>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                </qti-container-size>""")

    assert result is not None
    assert result.value == "2"
    assert result.base_type == "integer"


def test_container_size_of_null_is_zero() -> None:
    result = apply("<qti-container-size><qti-null/></qti-container-size>")

    assert result is not None
    assert result.value == "0"


def test_contains_finds_a_value() -> None:
    assert (
        execute("""<qti-contains>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                    </qti-multiple>
                </qti-contains>""")
        is True
    )


def test_contains_is_false_when_the_value_is_not_there() -> None:
    assert (
        execute("""<qti-contains>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceC</qti-base-value>
                    </qti-multiple>
                </qti-contains>""")
        is False
    )


def test_contains_needs_every_value_of_the_second_container() -> None:
    assert (
        execute("""<qti-contains>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                    </qti-multiple>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                </qti-contains>""")
        is False
    )


def test_contains_ordered_finds_a_subsequence() -> None:
    assert (
        execute("""<qti-contains>
                    <qti-ordered>
                        <qti-base-value base-type="identifier">A</qti-base-value>
                        <qti-base-value base-type="identifier">B</qti-base-value>
                        <qti-base-value base-type="identifier">C</qti-base-value>
                    </qti-ordered>
                    <qti-ordered>
                        <qti-base-value base-type="identifier">B</qti-base-value>
                        <qti-base-value base-type="identifier">C</qti-base-value>
                    </qti-ordered>
                </qti-contains>""")
        is True
    )


def test_contains_ordered_needs_the_same_order() -> None:
    assert (
        execute("""<qti-contains>
                    <qti-ordered>
                        <qti-base-value base-type="identifier">A</qti-base-value>
                        <qti-base-value base-type="identifier">B</qti-base-value>
                        <qti-base-value base-type="identifier">C</qti-base-value>
                    </qti-ordered>
                    <qti-ordered>
                        <qti-base-value base-type="identifier">C</qti-base-value>
                        <qti-base-value base-type="identifier">B</qti-base-value>
                    </qti-ordered>
                </qti-contains>""")
        is False
    )


def test_delete_removes_every_occurrence() -> None:
    result = apply("""<qti-delete>
                    <qti-base-value base-type="identifier">DoorA</qti-base-value>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">DoorA</qti-base-value>
                        <qti-base-value base-type="identifier">DoorB</qti-base-value>
                        <qti-base-value base-type="identifier">DoorA</qti-base-value>
                        <qti-base-value base-type="identifier">DoorC</qti-base-value>
                    </qti-multiple>
                </qti-delete>""")

    assert result is not None
    assert result.values == ["DoorB", "DoorC"]


def test_random_returns_a_value_of_the_container() -> None:
    result = apply("""<qti-random>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                </qti-random>""")

    assert result is not None
    assert result.cardinality == "single"
    assert result.value in ["ChoiceA", "ChoiceB"]


def test_repeat_builds_an_ordered_container() -> None:
    result = apply("""<qti-repeat number-repeats="3">
                    <qti-base-value base-type="identifier">A</qti-base-value>
                    <qti-base-value base-type="identifier">B</qti-base-value>
                </qti-repeat>""")

    assert result is not None
    assert result.cardinality == "ordered"
    assert result.values == ["A", "B", "A", "B", "A", "B"]


def test_repeat_without_repeats_is_null() -> None:
    assert (
        apply("""<qti-repeat number-repeats="0">
                    <qti-base-value base-type="identifier">A</qti-base-value>
                </qti-repeat>""")
        is None
    )
