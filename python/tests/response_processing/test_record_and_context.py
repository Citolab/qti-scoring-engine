# ruff: noqa: E501
"""
Ported from typescript/test/response-processing/record-and-context.spec.ts (RecordAndContextTests).

Record cardinality: QTI_CONTEXT, record variables in the result and qti-field-value.
"""

from __future__ import annotations

import pytest

from helpers import (
    add_candidate_response,
    get_basic_assessment_result,
    get_expression_factory,
    get_score_for_item,
    parse_xml,
    spy_logger,
)
from qti_scoring_engine.core.expressions.factory import DefaultExpressionFactory
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.model.types import BaseValue
from qti_scoring_engine.core.options import ResponseProcessingOptions
from qti_scoring_engine.core.processing.response_processor import process_responses
from qti_scoring_engine.core.xml import (
    find_elements_by_element_and_attribute_value,
    get_attribute_value,
    text_value,
)


def record_operator(values: list[BaseValue | None]) -> BaseValue | None:
    """A custom operator that returns a record, the way a delivery engine's own operator can."""
    return BaseValue(
        identifier="record",
        base_type="float",
        cardinality="record",
        fields={
            "factor": BaseValue(identifier="factor", base_type="float", cardinality="single", value="2.5"),
        },
    )


ITEM_IDENTIFIER = "ITM-RECORD"


def item(declarations: str, response_processing: str) -> str:
    return f"""<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="{ITEM_IDENTIFIER}" title="test">
                <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
                    <qti-default-value><qti-value>0</qti-value></qti-default-value>
                </qti-outcome-declaration>
                {declarations}
                <qti-response-processing>{response_processing}</qti-response-processing>
            </qti-assessment-item>"""


def score_when(condition: str) -> str:
    """Scores 1 when the expression is true, so a test can assert on a single score."""
    return f"""<qti-response-condition>
                    <qti-response-if>
                        {condition}
                        <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
                    </qti-response-if>
                </qti-response-condition>"""


def process(
    item_xml: str,
    assessment_result: AssessmentResult,
    options: ResponseProcessingOptions | None = None,
) -> AssessmentResult:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, parse_xml(item_xml), get_expression_factory())
    return process_responses(assessment_item, assessment_result, logger, options)


def result_with_response() -> AssessmentResult:
    return add_candidate_response(
        get_basic_assessment_result(), ITEM_IDENTIFIER, "RESPONSE", "A", "identifier", "single"
    )


def result_with_record_response() -> AssessmentResult:
    """A result holding a record response variable, as a delivery engine writes it."""
    logger = spy_logger()
    return AssessmentResult(
        logger,
        parse_xml(
            f"""
                <assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001" environmentIdentifier="ENV_1"/>
                    <itemResult identifier="{ITEM_IDENTIFIER}" datestamp="2026-09-17T10:00:00" sessionStatus="final">
                        <responseVariable identifier="RESPONSE" cardinality="record">
                            <candidateResponse>
                                <value fieldIdentifier="stringValue" baseType="string">hello</value>
                                <value fieldIdentifier="floatValue" baseType="float">1.5</value>
                            </candidateResponse>
                        </responseVariable>
                    </itemResult>
                </assessmentResult>""".strip()
        ),
    )


def test_field_value_reads_a_field_of_qti_context() -> None:
    item_xml = item(
        "",
        score_when("""<qti-match>
                    <qti-field-value field-identifier="candidateIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>
                    <qti-base-value base-type="identifier">900001</qti-base-value>
                </qti-match>"""),
    )

    result = process(item_xml, result_with_response())

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_field_value_of_a_field_that_is_not_there_is_null() -> None:
    item_xml = item(
        "",
        score_when("""<qti-is-null>
                    <qti-field-value field-identifier="environmentIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>
                </qti-is-null>"""),
    )

    result = process(item_xml, result_with_response())

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_qti_context_takes_the_fields_the_caller_provides() -> None:
    item_xml = item(
        "",
        score_when("""<qti-match>
                    <qti-field-value field-identifier="environmentIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>
                    <qti-base-value base-type="identifier">ENV_1</qti-base-value>
                </qti-match>"""),
    )
    options = ResponseProcessingOptions(qti_context_fields={"environmentIdentifier": "ENV_1"})

    result = process(item_xml, result_with_response(), options)

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_qti_context_reads_the_environment_identifier_of_the_result() -> None:
    item_xml = item(
        "",
        score_when("""<qti-match>
                    <qti-field-value field-identifier="environmentIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>
                    <qti-base-value base-type="identifier">ENV_1</qti-base-value>
                </qti-match>"""),
    )

    result = process(item_xml, result_with_record_response())

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_field_value_reads_a_field_of_a_record_response() -> None:
    item_xml = item(
        "",
        """<qti-set-outcome-value identifier="SCORE">
                    <qti-field-value field-identifier="floatValue"><qti-variable identifier="RESPONSE"/></qti-field-value>
                </qti-set-outcome-value>""",
    )

    result = process(item_xml, result_with_record_response())

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1.5"


def result_with_record(values: str) -> AssessmentResult:
    """
    A record response with the given values, as a PCI that reports several values (a moment and a
    position) gives it. No values: the candidate did not respond.
    """
    logger = spy_logger()
    return AssessmentResult(
        logger,
        parse_xml(
            f"""
                <assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001"/>
                    <itemResult identifier="{ITEM_IDENTIFIER}" datestamp="2026-10-14T10:00:00" sessionStatus="final">
                        <responseVariable identifier="RESPONSE" cardinality="record">
                            <candidateResponse>{values}</candidateResponse>
                        </responseVariable>
                    </itemResult>
                </assessmentResult>""".strip()
        ),
    )


TIME_BETWEEN_3_AND_5 = """<qti-and>
                <qti-gte><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">3</qti-base-value></qti-gte>
                <qti-lte><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">5</qti-base-value></qti-lte>
            </qti-and>"""


def test_a_comparison_on_a_field_of_a_record_without_a_response_is_false() -> None:
    item_xml = item("", score_when(TIME_BETWEEN_3_AND_5))

    result = process(item_xml, result_with_record(""))

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "0"


def test_every_field_of_a_record_without_a_response_is_null() -> None:
    item_xml = item(
        "",
        score_when(
            '<qti-is-null><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value></qti-is-null>'
        ),
    )

    result = process(item_xml, result_with_record(""))

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


@pytest.mark.parametrize("op", ["gt", "gte", "lt", "lte"])
def test_a_comparison_with_a_field_that_is_not_there_is_false(op: str) -> None:
    item_xml = item(
        "",
        score_when(
            f'<qti-{op}><qti-field-value field-identifier="time"><qti-variable identifier="RESPONSE"/></qti-field-value><qti-base-value base-type="float">3</qti-base-value></qti-{op}>'
        ),
    )

    result = process(
        item_xml, result_with_record('<value fieldIdentifier="point" baseType="point">455 250</value>')
    )

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "0"


def test_scores_a_moment_and_a_position_from_one_record() -> None:
    item_xml = item(
        "",
        score_when(f"""<qti-and>{TIME_BETWEEN_3_AND_5}
                <qti-inside shape="circle" coords="460,245,60"><qti-field-value field-identifier="point"><qti-variable identifier="RESPONSE"/></qti-field-value></qti-inside>
            </qti-and>"""),
    )

    hit = process(
        item_xml,
        result_with_record(
            '<value fieldIdentifier="time" baseType="float">4.1</value><value fieldIdentifier="point" baseType="point">455 250</value>'
        ),
    )
    miss = process(
        item_xml,
        result_with_record(
            '<value fieldIdentifier="time" baseType="float">4.1</value><value fieldIdentifier="point" baseType="point">100 100</value>'
        ),
    )

    assert get_score_for_item(hit, ITEM_IDENTIFIER, "SCORE") == "1"
    assert get_score_for_item(miss, ITEM_IDENTIFIER, "SCORE") == "0"


def test_field_value_on_something_that_is_not_a_record_is_null() -> None:
    item_xml = item(
        "",
        score_when("""<qti-is-null>
                    <qti-field-value field-identifier="floatValue"><qti-variable identifier="RESPONSE"/></qti-field-value>
                </qti-is-null>"""),
    )

    result = process(item_xml, result_with_response())

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "1"


def test_a_record_outcome_is_written_back_to_the_result() -> None:
    item_xml = item(
        '<qti-outcome-declaration identifier="CONTEXT_COPY" cardinality="record"/>',
        '<qti-set-outcome-value identifier="CONTEXT_COPY"><qti-variable identifier="QTI_CONTEXT"/></qti-set-outcome-value>',
    )

    result = process(item_xml, result_with_response())

    item_result = find_elements_by_element_and_attribute_value(
        result.document, "itemResult", "identifier", ITEM_IDENTIFIER
    )[0]
    outcome_variable = find_elements_by_element_and_attribute_value(
        item_result,
        "outcomeVariable",
        "identifier",
        "CONTEXT_COPY",
    )[0]
    assert get_attribute_value(outcome_variable, "cardinality") == "record"
    candidate_field = find_elements_by_element_and_attribute_value(
        outcome_variable,
        "value",
        "fieldIdentifier",
        "candidateIdentifier",
    )[0]
    assert text_value(candidate_field) == "900001"
    assert get_attribute_value(candidate_field, "baseType") == "identifier"


def test_field_value_reads_a_record_a_custom_operator_returned() -> None:
    logger = spy_logger()
    expression_factory = DefaultExpressionFactory({"test:Record": record_operator}, logger)
    item_xml = item(
        "",
        """<qti-set-outcome-value identifier="SCORE">
                    <qti-field-value field-identifier="factor">
                        <qti-custom-operator definition="test:Record"><qti-variable identifier="RESPONSE"/></qti-custom-operator>
                    </qti-field-value>
                </qti-set-outcome-value>""",
    )
    assessment_item = AssessmentItem(logger, parse_xml(item_xml), expression_factory)

    result = process_responses(assessment_item, result_with_response(), logger)

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "2.5"


def test_default_returns_the_declared_record() -> None:
    declarations = """<qti-outcome-declaration identifier="CONFIG" cardinality="record">
                    <qti-default-value>
                        <qti-value field-identifier="factor" base-type="float">0.5</qti-value>
                    </qti-default-value>
                </qti-outcome-declaration>"""
    item_xml = item(
        declarations,
        """<qti-set-outcome-value identifier="SCORE">
                    <qti-field-value field-identifier="factor"><qti-default identifier="CONFIG"/></qti-field-value>
                </qti-set-outcome-value>""",
    )

    result = process(item_xml, result_with_response())

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "0.5"


def test_a_record_outcome_starts_at_its_declared_default() -> None:
    declarations = """<qti-outcome-declaration identifier="CONFIG" cardinality="record">
                    <qti-default-value>
                        <qti-value field-identifier="factor" base-type="float">0.5</qti-value>
                    </qti-default-value>
                </qti-outcome-declaration>"""
    item_xml = item(
        declarations,
        """<qti-set-outcome-value identifier="SCORE">
                    <qti-field-value field-identifier="factor"><qti-variable identifier="CONFIG"/></qti-field-value>
                </qti-set-outcome-value>""",
    )

    result = process(item_xml, result_with_response())

    assert get_score_for_item(result, ITEM_IDENTIFIER, "SCORE") == "0.5"
