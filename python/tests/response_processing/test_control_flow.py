# ruff: noqa: E501
"""
Ported from typescript/test/response-processing/control-flow.spec.ts (ControlFlowTests).

Rules that steer how the response processing itself runs, checked end to end because they only
mean something in the context of the rules around them.
"""

from __future__ import annotations

from helpers import (
    add_candidate_response,
    get_basic_assessment_result,
    get_expression_factory,
    get_score_for_item,
    parse_xml,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.processing.response_processor import process_responses

ITEM_IDENTIFIER = "ITM-CONTROL-FLOW"


def item(declarations: str, response_processing: str) -> str:
    return f"""<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="{ITEM_IDENTIFIER}" title="test">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
                    <qti-correct-response><qti-value>A</qti-value></qti-correct-response>
                    <qti-default-value><qti-value>Z</qti-value></qti-default-value>
                </qti-response-declaration>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
                    <qti-default-value><qti-value>0</qti-value></qti-default-value>
                </qti-outcome-declaration>
                {declarations}
                <qti-response-processing>{response_processing}</qti-response-processing>
            </qti-assessment-item>"""


def set_score(score: str) -> str:
    return (
        '<qti-set-outcome-value identifier="SCORE">'
        f'<qti-base-value base-type="float">{score}</qti-base-value></qti-set-outcome-value>'
    )


def process(item_xml: str, response: str) -> AssessmentResult:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, parse_xml(item_xml), get_expression_factory())
    assessment_result = add_candidate_response(
        get_basic_assessment_result(),
        ITEM_IDENTIFIER,
        "RESPONSE",
        response,
        "identifier",
        "single",
    )
    return process_responses(assessment_item, assessment_result, logger)


def test_exit_response_skips_the_rules_that_follow() -> None:
    item_xml = item(
        "",
        f"""
                <qti-response-condition>
                    <qti-response-if>
                        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
                        {set_score("1")}
                        <qti-exit-response/>
                    </qti-response-if>
                </qti-response-condition>
                {set_score("99")}""",
    )

    correct = process(item_xml, "A")
    incorrect = process(item_xml, "B")

    assert get_score_for_item(correct, ITEM_IDENTIFIER, "SCORE") == "1"
    assert get_score_for_item(incorrect, ITEM_IDENTIFIER, "SCORE") == "99"


def test_response_processing_fragment_is_processed_in_place() -> None:
    item_xml = item(
        "",
        f"""
                <qti-response-processing-fragment>
                    <qti-response-condition>
                        <qti-response-if>
                            <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
                            {set_score("1")}
                        </qti-response-if>
                        <qti-response-else>
                            {set_score("0")}
                        </qti-response-else>
                    </qti-response-condition>
                </qti-response-processing-fragment>""",
    )

    assert get_score_for_item(process(item_xml, "A"), ITEM_IDENTIFIER, "SCORE") == "1"
    assert get_score_for_item(process(item_xml, "B"), ITEM_IDENTIFIER, "SCORE") == "0"


def test_match_table_maps_the_score_to_its_target_value() -> None:
    grade_declaration = """<qti-outcome-declaration identifier="GRADE" cardinality="single" base-type="string">
                    <qti-match-table>
                        <qti-match-table-entry source-value="1" target-value="pass"/>
                        <qti-match-table-entry source-value="0" target-value="fail"/>
                    </qti-match-table>
                </qti-outcome-declaration>"""
    item_xml = item(
        grade_declaration,
        f"""
                <qti-response-condition>
                    <qti-response-if>
                        <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>
                        {set_score("1")}
                    </qti-response-if>
                    <qti-response-else>
                        {set_score("0")}
                    </qti-response-else>
                </qti-response-condition>
                <qti-lookup-outcome-value identifier="GRADE"><qti-variable identifier="SCORE"/></qti-lookup-outcome-value>""",
    )

    assert get_score_for_item(process(item_xml, "A"), ITEM_IDENTIFIER, "GRADE") == "pass"
    assert get_score_for_item(process(item_xml, "B"), ITEM_IDENTIFIER, "GRADE") == "fail"


def test_default_returns_the_declared_default_value() -> None:
    item_xml = item(
        "",
        """
                <qti-response-condition>
                    <qti-response-if>
                        <qti-match><qti-variable identifier="RESPONSE"/><qti-default identifier="RESPONSE"/></qti-match>
                        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                    </qti-response-if>
                </qti-response-condition>""",
    )

    # Z is the default of RESPONSE, so only that response matches qti-default
    assert get_score_for_item(process(item_xml, "Z"), ITEM_IDENTIFIER, "SCORE") == "1"
    assert get_score_for_item(process(item_xml, "A"), ITEM_IDENTIFIER, "SCORE") == "0"
