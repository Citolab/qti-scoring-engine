# ruff: noqa: E501
"""
Ported from typescript/test/response-processing/container-outcome.spec.ts (ContainerOutcomeTests).

Outcomes of multiple and ordered cardinality: written by qti-set-outcome-value, read back with
qti-variable, persisted as one value element per member and read again on a rescore.
"""

from __future__ import annotations

import pytest

from helpers import (
    add_candidate_response,
    engine,
    get_basic_assessment_result,
    get_expression_factory,
    get_score_for_item,
    parse_xml,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.processing.response_processor import process_responses
from qti_scoring_engine.core.xml import (
    Document,
    Element,
    elements,
    find_elements_by_element_and_attribute_value,
    find_elements_by_name,
    get_attribute_value,
    identifier,
    local_name,
    text_value,
)

ITEM_IDENTIFIER = "ITM-CONTAINER"
TEST_IDENTIFIER = "TST-CONTAINER"


def item(declarations: str, response_processing: str) -> str:
    return f"""<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="{ITEM_IDENTIFIER}" title="test">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
                    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
                </qti-response-declaration>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
                    <qti-default-value><qti-value>0</qti-value></qti-default-value>
                </qti-outcome-declaration>
                {declarations}
                <qti-response-processing>{response_processing}</qti-response-processing>
            </qti-assessment-item>"""


FEEDBACK_MULTIPLE = (
    '<qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier"/>'
)


def set_feedback(expression: str) -> str:
    return f'<qti-set-outcome-value identifier="FEEDBACK">{expression}</qti-set-outcome-value>'


def append_feedback_when(condition: str, value: str, container: str = "qti-multiple") -> str:
    """Adds a value to FEEDBACK when the condition is true, the way an author builds it up."""
    feedback = set_feedback(
        f'<{container}><qti-variable identifier="FEEDBACK"/><qti-base-value base-type="identifier">{value}</qti-base-value></{container}>'
    )
    return f"""<qti-response-condition>
                    <qti-response-if>
                        {condition}
                        {feedback}
                    </qti-response-if>
                </qti-response-condition>"""


def score_when(condition: str) -> str:
    return f"""<qti-response-condition>
                    <qti-response-if>
                        {condition}
                        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                    </qti-response-if>
                </qti-response-condition>"""


IS_CORRECT = (
    '<qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>'
)
IS_INCORRECT = f"<qti-not>{IS_CORRECT}</qti-not>"
ALWAYS = '<qti-base-value base-type="boolean">true</qti-base-value>'


def process(item_xml: str, assessment_result: AssessmentResult) -> AssessmentResult:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, parse_xml(item_xml), get_expression_factory())
    return process_responses(assessment_item, assessment_result, logger)


def result_with_response(response: str = "A") -> AssessmentResult:
    return add_candidate_response(
        get_basic_assessment_result(), ITEM_IDENTIFIER, "RESPONSE", response, "identifier", "single"
    )


def score_with_engine(item_xml: str, assessment_result: Document) -> Document:
    scored = engine.process_responses([parse_xml(item_xml)], [assessment_result], logger=spy_logger())
    return scored[0]


def document_of(result: AssessmentResult | Document) -> Document:
    return result.document if isinstance(result, AssessmentResult) else result


def outcome_element(
    result: AssessmentResult | Document,
    result_element_name: str,
    result_identifier: str,
    outcome_identifier: str,
) -> Element | None:
    result_elements = find_elements_by_element_and_attribute_value(
        document_of(result), result_element_name, "identifier", result_identifier
    )
    if not result_elements:
        return None
    outcomes = find_elements_by_element_and_attribute_value(
        result_elements[0], "outcomeVariable", "identifier", outcome_identifier
    )
    return outcomes[0] if outcomes else None


def item_outcome(result: AssessmentResult | Document, outcome_identifier: str) -> Element | None:
    return outcome_element(result, "itemResult", ITEM_IDENTIFIER, outcome_identifier)


def values(outcome_variable: Element | None) -> list[str]:
    assert outcome_variable is not None
    return [text_value(e) for e in elements(outcome_variable) if local_name(e) == "value"]


def test_regression_setting_a_multiple_outcome_does_not_throw() -> None:
    # 1.4.0 threw a NullReferenceException in SetOutcomeValue: a container has no single Value.
    item_xml = item(
        FEEDBACK_MULTIPLE,
        set_feedback("""<qti-multiple>
                    <qti-base-value base-type="identifier">correct</qti-base-value>
                </qti-multiple>""")
        + append_feedback_when(ALWAYS, "well_done"),
    )

    scored = score_with_engine(item_xml, result_with_response().document)

    feedback = item_outcome(scored, "FEEDBACK")
    assert feedback is not None
    assert get_attribute_value(feedback, "cardinality") == "multiple"
    assert get_attribute_value(feedback, "baseType") == "identifier"
    assert values(feedback) == ["correct", "well_done"]


def test_a_multiple_outcome_is_built_from_scratch() -> None:
    item_xml = item(
        FEEDBACK_MULTIPLE,
        set_feedback("""<qti-multiple>
                    <qti-base-value base-type="identifier">correct</qti-base-value>
                    <qti-base-value base-type="identifier">first_try</qti-base-value>
                </qti-multiple>"""),
    )

    result = process(item_xml, result_with_response())

    assert values(item_outcome(result, "FEEDBACK")) == ["correct", "first_try"]


def test_a_single_value_written_to_a_multiple_outcome_is_a_container_of_one() -> None:
    item_xml = item(
        FEEDBACK_MULTIPLE, set_feedback('<qti-base-value base-type="identifier">correct</qti-base-value>')
    )

    result = process(item_xml, result_with_response())

    assert values(item_outcome(result, "FEEDBACK")) == ["correct"]


@pytest.mark.parametrize(
    ("response", "expected"),
    [
        ("A", ["always", "correct"]),
        ("B", ["always", "incorrect"]),
    ],
)
def test_a_multiple_outcome_is_appended_to_across_conditions(response: str, expected: list[str]) -> None:
    item_xml = item(
        FEEDBACK_MULTIPLE,
        append_feedback_when(ALWAYS, "always")
        + append_feedback_when(IS_CORRECT, "correct")
        + append_feedback_when(IS_INCORRECT, "incorrect"),
    )

    result = process(item_xml, result_with_response(response))

    assert values(item_outcome(result, "FEEDBACK")) == expected


def test_an_ordered_outcome_keeps_the_order_it_was_built_in() -> None:
    declarations = (
        '<qti-outcome-declaration identifier="FEEDBACK" cardinality="ordered" base-type="identifier"/>'
    )
    item_xml = item(
        declarations,
        append_feedback_when(ALWAYS, "zeta", "qti-ordered")
        + append_feedback_when(ALWAYS, "alpha", "qti-ordered")
        + append_feedback_when(ALWAYS, "mu", "qti-ordered")
        + score_when("""<qti-match>
                    <qti-index n="2"><qti-variable identifier="FEEDBACK"/></qti-index>
                    <qti-base-value base-type="identifier">alpha</qti-base-value>
                </qti-match>"""),
    )

    result = process(item_xml, result_with_response())

    feedback = item_outcome(result, "FEEDBACK")
    assert feedback is not None
    assert get_attribute_value(feedback, "cardinality") == "ordered"
    assert values(feedback) == ["zeta", "alpha", "mu"]
    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_null_empties_a_multiple_outcome() -> None:
    item_xml = item(
        FEEDBACK_MULTIPLE,
        append_feedback_when(ALWAYS, "correct")
        + set_feedback("<qti-null/>")
        + score_when('<qti-is-null><qti-variable identifier="FEEDBACK"/></qti-is-null>'),
    )

    result = process(item_xml, result_with_response())

    feedback = item_outcome(result, "FEEDBACK")
    assert feedback is not None
    assert len(values(feedback)) == 0
    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_a_multiple_outcome_that_is_never_set_is_null() -> None:
    # only read, never written: it starts at its (missing) default, which is NULL
    item_xml = item(
        FEEDBACK_MULTIPLE,
        score_when("""<qti-and>
                    <qti-is-null><qti-variable identifier="FEEDBACK"/></qti-is-null>
                    <qti-not><qti-member><qti-base-value base-type="identifier">correct</qti-base-value><qti-variable identifier="FEEDBACK"/></qti-member></qti-not>
                    <qti-not><qti-contains><qti-variable identifier="FEEDBACK"/><qti-multiple><qti-base-value base-type="identifier">correct</qti-base-value></qti-multiple></qti-contains></qti-not>
                    <qti-not><qti-match><qti-multiple><qti-base-value base-type="identifier">correct</qti-base-value></qti-multiple><qti-variable identifier="FEEDBACK"/></qti-match></qti-not>
                </qti-and>"""),
    )

    result = process(item_xml, result_with_response())

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_a_multiple_outcome_starts_at_its_declared_default() -> None:
    declarations = """<qti-outcome-declaration identifier="FEEDBACK" cardinality="multiple" base-type="identifier">
                    <qti-default-value>
                        <qti-value>seen</qti-value>
                        <qti-value>answered</qti-value>
                    </qti-default-value>
                </qti-outcome-declaration>"""
    item_xml = item(
        declarations,
        append_feedback_when(IS_CORRECT, "correct")
        + score_when("""<qti-equal tolerance-mode="exact">
                    <qti-container-size><qti-default identifier="FEEDBACK"/></qti-container-size>
                    <qti-base-value base-type="integer">2</qti-base-value>
                </qti-equal>"""),
    )

    result = process(item_xml, result_with_response())

    assert values(item_outcome(result, "FEEDBACK")) == ["seen", "answered", "correct"]
    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


@pytest.mark.parametrize(
    "condition",
    [
        '<qti-member><qti-base-value base-type="identifier">correct</qti-base-value><qti-variable identifier="FEEDBACK"/></qti-member>',
        '<qti-contains><qti-variable identifier="FEEDBACK"/><qti-multiple><qti-base-value base-type="identifier">well_done</qti-base-value><qti-base-value base-type="identifier">correct</qti-base-value></qti-multiple></qti-contains>',
        '<qti-match><qti-variable identifier="FEEDBACK"/><qti-multiple><qti-base-value base-type="identifier">well_done</qti-base-value><qti-base-value base-type="identifier">correct</qti-base-value></qti-multiple></qti-match>',
        '<qti-equal tolerance-mode="exact"><qti-container-size><qti-variable identifier="FEEDBACK"/></qti-container-size><qti-base-value base-type="integer">2</qti-base-value></qti-equal>',
    ],
)
def test_container_operators_read_a_multiple_outcome(condition: str) -> None:
    item_xml = item(
        FEEDBACK_MULTIPLE,
        append_feedback_when(IS_CORRECT, "correct")
        + append_feedback_when(ALWAYS, "well_done")
        + score_when(condition),
    )

    result = process(item_xml, result_with_response())

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_a_multiple_outcome_round_trips_through_the_result_and_a_rescore() -> None:
    # TAGS is in the result but not written by the response processing, so it must be
    # read from the result and survive the rescore as it is.
    declarations = (
        FEEDBACK_MULTIPLE
        + '<qti-outcome-declaration identifier="TAGS" cardinality="multiple" base-type="identifier"/>'
    )
    item_xml = item(
        declarations,
        append_feedback_when(IS_CORRECT, "correct")
        + append_feedback_when(ALWAYS, "well_done")
        + score_when(
            '<qti-member><qti-base-value base-type="identifier">reviewed</qti-base-value><qti-variable identifier="TAGS"/></qti-member>'
        ),
    )
    assessment_result = parse_xml(
        f"""
                <assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001"/>
                    <itemResult identifier="{ITEM_IDENTIFIER}" datestamp="2026-10-09T10:00:00" sessionStatus="final">
                        <responseVariable identifier="RESPONSE" cardinality="single" baseType="identifier">
                            <candidateResponse><value>A</value></candidateResponse>
                        </responseVariable>
                        <outcomeVariable identifier="TAGS" cardinality="multiple" baseType="identifier">
                            <value>flagged</value>
                            <value>reviewed</value>
                        </outcomeVariable>
                    </itemResult>
                </assessmentResult>""".strip()
    )

    scored = score_with_engine(item_xml, assessment_result)
    rescored = score_with_engine(item_xml, scored)

    for result in [scored, rescored]:
        feedback = [
            o for o in find_elements_by_name(result, "outcomeVariable") if identifier(o) == "FEEDBACK"
        ]
        assert len(feedback) == 1
        assert values(feedback[0]) == ["correct", "well_done"]
        assert values(item_outcome(result, "TAGS")) == ["flagged", "reviewed"]
        assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_outcome_processing_reads_and_writes_container_outcomes() -> None:
    item_xml = item(FEEDBACK_MULTIPLE, append_feedback_when(IS_CORRECT, "correct"))
    test_xml = f"""<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="{TEST_IDENTIFIER}" title="test">
                    <qti-outcome-declaration identifier="TEST_FEEDBACK" cardinality="multiple" base-type="identifier"/>
                    <qti-outcome-declaration identifier="ALL_CORRECT" cardinality="single" base-type="float">
                        <qti-default-value><qti-value>0</qti-value></qti-default-value>
                    </qti-outcome-declaration>
                    <qti-test-part identifier="P1" navigation-mode="linear" submission-mode="individual">
                        <qti-assessment-section identifier="S1" title="s" visible="true">
                            <qti-assessment-item-ref identifier="{ITEM_IDENTIFIER}" href="item.xml"/>
                        </qti-assessment-section>
                    </qti-test-part>
                    <qti-outcome-processing>
                        <qti-set-outcome-value identifier="TEST_FEEDBACK">
                            <qti-multiple>
                                <qti-variable identifier="{ITEM_IDENTIFIER}.FEEDBACK"/>
                                <qti-base-value base-type="identifier">finished</qti-base-value>
                            </qti-multiple>
                        </qti-set-outcome-value>
                        <qti-outcome-condition>
                            <qti-outcome-if>
                                <qti-member>
                                    <qti-base-value base-type="identifier">correct</qti-base-value>
                                    <qti-variable identifier="{ITEM_IDENTIFIER}.FEEDBACK"/>
                                </qti-member>
                                <qti-set-outcome-value identifier="ALL_CORRECT"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                            </qti-outcome-if>
                        </qti-outcome-condition>
                    </qti-outcome-processing>
                </qti-assessment-test>"""
    assessment_result = result_with_response().document

    scored = engine.process_responses_and_outcomes(
        [parse_xml(item_xml)],
        parse_xml(test_xml),
        [assessment_result],
        logger=spy_logger(),
    )[0]

    assert values(outcome_element(scored, "testResult", TEST_IDENTIFIER, "TEST_FEEDBACK")) == [
        "correct",
        "finished",
    ]
    all_correct = outcome_element(scored, "testResult", TEST_IDENTIFIER, "ALL_CORRECT")
    assert all_correct is not None
    assert text_value(all_correct) == "1"
