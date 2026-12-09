"""Ported from typescript/test/engine/serialization-and-base-type.spec.ts."""

from __future__ import annotations

import pytest

from helpers import (
    add_candidate_response,
    engine,
    get_basic_assessment_result,
    get_default_response_processing_context,
    logged_times,
    parse_xml,
    spy_logger,
)
from qti_scoring_engine.core.expressions.helpers import compare_single_values
from qti_scoring_engine.core.model.types import to_base_type
from qti_scoring_engine.core.xml import (
    Document,
    find_elements_by_name,
    get_attribute_value,
    identifier,
    text_value,
)


def _item_writing_string_outcome(outcome_value: str) -> Document:
    """
    An item that copies a literal into a string outcome, so whatever is in
    outcome_value ends up being written to the assessmentResult.
    """
    return parse_xml(f"""<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="ITM-TEXT" title="t" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="string">
    <correctResponse><value>test</value></correctResponse>
  </responseDeclaration>
  <outcomeDeclaration identifier="FEEDBACK" cardinality="single" baseType="string"/>
  <responseProcessing><responseCondition><responseIf>
    <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
    <setOutcomeValue identifier="FEEDBACK"><baseValue baseType="string">{outcome_value}</baseValue></setOutcomeValue>
  </responseIf></responseCondition></responseProcessing>
</assessmentItem>""")  # noqa: E501


def _score(item: Document, item_identifier: str) -> Document:
    result = get_basic_assessment_result()
    add_candidate_response(result, item_identifier, "RESPONSE", "test", "string", "single")
    return engine.process_responses(
        [item],
        [result.document],
        logger=spy_logger(),
    )[0]


@pytest.mark.parametrize(
    ("literal_in_item", "expected"),
    [
        # written as XML entities in the item, so these are the decoded values the engine handles
        ("Jip &amp; Janneke", "Jip & Janneke"),
        ("2 &lt; 3", "2 < 3"),
        ("3 &gt; 2", "3 > 2"),
        ("she said &quot;yes&quot;", 'she said "yes"'),
        ("a &amp; b &lt; c &gt; d", "a & b < c > d"),
    ],
)
def test_outcome_values_needing_xml_escaping_round_trip(literal_in_item: str, expected: str) -> None:
    # These used to be interpolated straight into an XML string and parsed back,
    # so an ampersand or angle bracket in an outcome threw XmlException.
    scored = _score(_item_writing_string_outcome(literal_in_item), "ITM-TEXT")

    outcome = next(o for o in find_elements_by_name(scored, "outcomeVariable") if identifier(o) == "FEEDBACK")
    value = text_value(find_elements_by_name(outcome, "value")[0])
    assert value == expected


# BaseType is a string Literal in Python, spelled as in the specification, so GetString() is the value itself.
@pytest.mark.parametrize(
    ("name", "expected", "expected_name"),
    [
        ("identifier", "identifier", "identifier"),
        ("float", "float", "float"),
        ("integer", "integer", "integer"),
        ("string", "string", "string"),
        ("pair", "pair", "pair"),
        ("directedPair", "directedPair", "directedPair"),
        ("point", "point", "point"),
        ("boolean", "boolean", "boolean"),
        ("duration", "duration", "duration"),
        ("file", "file", "file"),
        ("uri", "uri", "uri"),
        ("intOrIdentifier", "intOrIdentifier", "intOrIdentifier"),
    ],
)
def test_every_base_type_round_trips_through_its_spec_name(
    name: str, expected: str, expected_name: str
) -> None:
    assert to_base_type(name) == expected
    assert expected == expected_name


def test_an_unknown_base_type_falls_back_to_string_and_is_logged() -> None:
    log = spy_logger()
    assert to_base_type("somethingElse", log.warn) == "string"
    assert logged_times(log.warn) == 1


def test_a_boolean_outcome_is_written_back_as_boolean() -> None:
    item = parse_xml("""<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="ITM-BOOL" title="t" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="string">
    <correctResponse><value>test</value></correctResponse>
  </responseDeclaration>
  <outcomeDeclaration identifier="PASSED" cardinality="single" baseType="boolean"/>
  <responseProcessing><responseCondition><responseIf>
    <match><variable identifier="RESPONSE"/><correct identifier="RESPONSE"/></match>
    <setOutcomeValue identifier="PASSED"><baseValue baseType="boolean">true</baseValue></setOutcomeValue>
  </responseIf></responseCondition></responseProcessing>
</assessmentItem>""")  # noqa: E501

    outcome = next(
        o
        for o in find_elements_by_name(_score(item, "ITM-BOOL"), "outcomeVariable")
        if identifier(o) == "PASSED"
    )

    # it used to come back as baseType="string", which is not what the item declared
    assert get_attribute_value(outcome, "baseType") == "boolean"
    assert text_value(find_elements_by_name(outcome, "value")[0]) == "true"


def test_boolean_values_compare_as_booleans_not_text() -> None:
    ctx = get_default_response_processing_context(None)
    assert compare_single_values("true", "TRUE", "boolean", ctx) is True
    assert compare_single_values("true", "false", "boolean", ctx) is False
