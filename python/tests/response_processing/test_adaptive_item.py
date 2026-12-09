# ruff: noqa: E501
"""
Ported from typescript/test/response-processing/adaptive-item.spec.ts (AdaptiveItemTests).

Adaptive items (adaptive="true"): the outcomes keep their values from one attempt to the next. A
delivery system scores attempt by attempt and passes the itemResult of the previous attempt - its
outcomeVariables - with the responses of the new one.
"""

from __future__ import annotations

import copy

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
    ElementSpec,
    create_element,
    descendants,
    elements,
    get_attribute_value,
    local_name,
    namespace_uri,
    remove_element,
    root_element,
)

ITEM_IDENTIFIER = "ITM-ADAPTIVE"
RESULT_NS = "http://www.imsglobal.org/xsd/imsqti_result_v2p2"


def item(adaptive: bool = True) -> str:
    """
    A question with a follow-up question: step 1 is a moment in a video (record response, right
    between 2 and 3 seconds), step 2 a choice (A is right) that is shown once step 1 has been
    answered. STEP picks the branch, so a step is scored in the attempt that ends it and never again.
    """
    return f"""<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="{ITEM_IDENTIFIER}" title="test"
                adaptive="{"true" if adaptive else "false"}" time-dependent="false">
                <qti-response-declaration identifier="RESPONSE" cardinality="record"/>
                <qti-response-declaration identifier="RESPONSE2" cardinality="single" base-type="identifier">
                    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
                </qti-response-declaration>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="SCORE_S1" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="SCORE_S2" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="STEP" cardinality="single" base-type="integer"><qti-default-value><qti-value>1</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="STEP_2" cardinality="single" base-type="identifier"/>
                <qti-item-body/>
                <qti-response-processing>
                    <qti-response-condition>
                        <qti-response-if>
                            <qti-match><qti-variable identifier="STEP"/><qti-base-value base-type="integer">1</qti-base-value></qti-match>
                            <qti-response-condition>
                                <qti-response-if>
                                    <qti-and>
                                        <qti-gte><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">2</qti-base-value></qti-gte>
                                        <qti-lte><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">3</qti-base-value></qti-lte>
                                    </qti-and>
                                    <qti-set-outcome-value identifier="SCORE_S1"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                                </qti-response-if>
                            </qti-response-condition>
                            <qti-set-outcome-value identifier="STEP_2"><qti-base-value base-type="identifier">SHOW</qti-base-value></qti-set-outcome-value>
                            <qti-set-outcome-value identifier="STEP"><qti-base-value base-type="integer">2</qti-base-value></qti-set-outcome-value>
                        </qti-response-if>
                        <qti-response-else-if>
                            <qti-match><qti-variable identifier="STEP"/><qti-base-value base-type="integer">2</qti-base-value></qti-match>
                            <qti-response-condition>
                                <qti-response-if>
                                    <qti-match><qti-variable identifier="RESPONSE2"/><qti-correct identifier="RESPONSE2"/></qti-match>
                                    <qti-set-outcome-value identifier="SCORE_S2"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                                </qti-response-if>
                            </qti-response-condition>
                            <qti-set-outcome-value identifier="STEP"><qti-base-value base-type="integer">3</qti-base-value></qti-set-outcome-value>
                            <qti-set-outcome-value identifier="completionStatus"><qti-base-value base-type="identifier">completed</qti-base-value></qti-set-outcome-value>
                        </qti-response-else-if>
                    </qti-response-condition>
                    <qti-set-outcome-value identifier="SCORE">
                        <qti-sum><qti-variable identifier="SCORE_S1"/><qti-variable identifier="SCORE_S2"/></qti-sum>
                    </qti-set-outcome-value>
                </qti-response-processing>
            </qti-assessment-item>"""


def responses(time: str | None, choice: str | None) -> list[ElementSpec]:
    """The responseVariables of an attempt; a None response is a candidateResponse without a value."""
    return [
        ElementSpec(
            name="responseVariable",
            attributes={"identifier": "RESPONSE", "cardinality": "record"},
            children=[
                ElementSpec(
                    name="candidateResponse",
                    children=[]
                    if time is None
                    else [
                        ElementSpec(
                            name="value",
                            attributes={"fieldIdentifier": "time", "baseType": "float"},
                            text=time,
                        )
                    ],
                )
            ],
        ),
        ElementSpec(
            name="responseVariable",
            attributes={"identifier": "RESPONSE2", "cardinality": "single", "baseType": "identifier"},
            children=[
                ElementSpec(
                    name="candidateResponse",
                    children=[] if choice is None else [ElementSpec(name="value", text=choice)],
                )
            ],
        ),
    ]


def attempts(item_xml: str, *attempts: tuple[str | None, str | None]) -> list[Document]:
    """
    Scores the attempts one after the other. Each attempt gets the itemResult the previous one
    produced, with its responses replaced by the new ones. Returns the scored result of every attempt.
    """
    item_doc = parse_xml(item_xml)
    scored: list[Document] = []
    previous: Document | None = None
    for time, choice in attempts:
        result = parse_xml(
            f'<assessmentResult xmlns="{RESULT_NS}"><context sourcedId="900001"/></assessmentResult>'
        )
        item_result: Element
        if previous is None:
            item_result = create_element(ElementSpec(name="itemResult"), RESULT_NS)
        else:
            previous_item_results = [
                e
                for e in elements(root_element(previous))
                if local_name(e) == "itemResult" and namespace_uri(e) == RESULT_NS
            ]
            assert len(previous_item_results) == 1
            item_result = copy.deepcopy(previous_item_results[0])
        item_result.set("identifier", ITEM_IDENTIFIER)
        item_result.set("datestamp", "2026-10-15T10:00:00")
        item_result.set("sessionStatus", "final")
        for response_variable in [
            e
            for e in elements(item_result)
            if local_name(e) == "responseVariable" and namespace_uri(e) == RESULT_NS
        ]:
            remove_element(response_variable)
        new_responses = [create_element(spec, RESULT_NS) for spec in responses(time, choice)]
        for response in reversed(new_responses):
            item_result.insert(0, response)
        root_element(result).append(item_result)

        processed = engine.process_responses([item_doc], [result], logger=spy_logger())
        assert len(processed) == 1
        previous = processed[0]
        scored.append(previous)
    return scored


def outcome(result: Document | None, identifier: str) -> str | None:
    assert result is not None
    return get_score_for_item(result, ITEM_IDENTIFIER, identifier)


def test_the_outcomes_of_an_attempt_are_where_the_next_attempt_starts() -> None:
    results = attempts(item(), ("2.5", None), (None, "A"))

    assert outcome(results[0], "STEP") == "2"
    assert outcome(results[0], "STEP_2") == "SHOW"
    assert outcome(results[0], "SCORE") == "1"
    assert outcome(results[1], "STEP") == "3"
    assert outcome(results[1], "SCORE_S1") == "1"
    assert outcome(results[1], "SCORE_S2") == "1"
    assert outcome(results[1], "SCORE") == "2"


@pytest.mark.parametrize(
    ("first", "later", "score_s1"),
    [
        ("2.5", "4.0", "1"),  # right first, then changed to wrong: stays right
        ("4.0", "2.5", "0"),  # wrong first, then changed to right after seeing step 2: stays wrong
    ],
)
def test_a_step_is_scored_once_and_a_later_change_of_its_response_is_ignored(
    first: str, later: str, score_s1: str
) -> None:
    results = attempts(item(), (first, None), (later, "B"))

    assert outcome(results[1], "SCORE_S1") == score_s1
    assert outcome(results[1], "SCORE_S2") == "0"
    assert outcome(results[1], "SCORE") == score_s1


def test_completion_status_is_an_identifier_set_by_the_response_processing() -> None:
    results = attempts(item(), ("2.5", None), ("2.5", "A"))

    assert outcome(results[0], "completionStatus") == "unknown"
    assert outcome(results[1], "completionStatus") == "completed"
    variables = [
        v
        for v in descendants(root_element(results[1]))
        if local_name(v) == "outcomeVariable" and v.get("identifier") == "completionStatus"
    ]
    assert len(variables) == 1
    assert get_attribute_value(variables[0], "baseType") == "identifier"


def test_an_attempt_after_the_item_was_completed_changes_nothing() -> None:
    results = attempts(item(), ("2.5", None), ("2.5", "A"), ("4.0", "B"))

    assert outcome(results[2], "STEP") == "3"
    assert outcome(results[2], "SCORE") == "2"
    assert outcome(results[2], "completionStatus") == "completed"


def test_a_non_adaptive_item_still_recalculates_its_outcomes_from_their_defaults() -> None:
    # Same item, adaptive="false": every attempt starts at STEP 1, so step 1 is scored again each time.
    results = attempts(item(False), ("2.5", None), ("4.0", "A"))

    assert outcome(results[1], "STEP") == "2"
    assert outcome(results[1], "SCORE_S1") == "0"
    assert outcome(results[1], "SCORE") == "0"


def test_num_attempts_passed_as_a_response_variable_can_be_read() -> None:
    logger = spy_logger()
    item_xml = f"""<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="{ITEM_IDENTIFIER}" title="test" adaptive="true">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-response-processing>
                    <qti-response-condition>
                        <qti-response-if>
                            <qti-gte><qti-variable identifier="numAttempts"/><qti-base-value base-type="integer">2</qti-base-value></qti-gte>
                            <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                        </qti-response-if>
                    </qti-response-condition>
                </qti-response-processing>
            </qti-assessment-item>"""
    assessment_item = AssessmentItem(logger, parse_xml(item_xml), get_expression_factory())

    # numAttempts as a delivery system reports it: a response variable of the itemResult.
    assessment_result = AssessmentResult(
        logger,
        parse_xml(
            f"""
                <assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001"/>
                    <itemResult identifier="{ITEM_IDENTIFIER}" datestamp="2026-10-15T10:00:00" sessionStatus="final">
                        <responseVariable identifier="numAttempts" cardinality="single" baseType="integer">
                            <candidateResponse><value>2</value></candidateResponse>
                        </responseVariable>
                        <responseVariable identifier="RESPONSE" cardinality="single" baseType="identifier">
                            <candidateResponse><value>A</value></candidateResponse>
                        </responseVariable>
                    </itemResult>
                </assessmentResult>""".strip()
        ),
    )

    result = process_responses(assessment_item, assessment_result, logger)

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_an_outcome_without_a_value_is_null() -> None:
    logger = spy_logger()
    item_xml = f"""<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="{ITEM_IDENTIFIER}" title="test">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-outcome-declaration identifier="UNSET" cardinality="single" base-type="identifier"/>
                <qti-outcome-declaration identifier="SET" cardinality="single" base-type="identifier"><qti-default-value><qti-value>X</qti-value></qti-default-value></qti-outcome-declaration>
                <qti-response-processing>
                    <qti-response-condition>
                        <qti-response-if>
                            <qti-and>
                                <qti-is-null><qti-variable identifier="UNSET"/></qti-is-null>
                                <qti-not><qti-is-null><qti-variable identifier="SET"/></qti-is-null></qti-not>
                            </qti-and>
                            <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                        </qti-response-if>
                    </qti-response-condition>
                </qti-response-processing>
            </qti-assessment-item>"""
    assessment_item = AssessmentItem(logger, parse_xml(item_xml), get_expression_factory())

    result = process_responses(
        assessment_item,
        add_candidate_response(
            get_basic_assessment_result(), ITEM_IDENTIFIER, "RESPONSE", "A", "identifier", "single"
        ),
        logger,
    )

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"
