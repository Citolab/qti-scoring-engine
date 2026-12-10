"""
Ported from typescript/test/response-processing/general.spec.ts (GeneralTests).

The tests that only score fixtures are response cases: conformance/cases (see conformance/README.md).
"""

from __future__ import annotations

from typing import NamedTuple

import pytest

from helpers import (
    SpyLogger,
    get_document,
    get_expression_factory,
    logged_times,
    parse_xml,
    serialize,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.processing.response_processor import process_responses
from qti_scoring_engine.core.xml import (
    descendants,
    find_elements_by_element_and_attribute_value,
    namespace_uri,
)


class Loaded(NamedTuple):
    logger: SpyLogger
    assessment_result: AssessmentResult
    assessment_item: AssessmentItem


def load(assessment_result_file: str, assessment_item_file: str) -> Loaded:
    logger = spy_logger()
    assessment_result = AssessmentResult(logger, get_document(assessment_result_file))
    assessment_item = AssessmentItem(logger, get_document(assessment_item_file), get_expression_factory())
    return Loaded(logger, assessment_result, assessment_item)


def test_rescore_update_no_double_outcomes() -> None:
    """BUG: https://github.com/Citolab/qti-scoring-engine/issues/1"""
    logger, assessment_result, assessment_item = load(
        "2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml",
        "2x/ResponseProcessing/ITM-50066.xml",
    )

    process_responses(assessment_item, assessment_result, logger)
    item_result = find_elements_by_element_and_attribute_value(
        assessment_result.document, "itemResult", "identifier", "ITM-50066"
    )[0]
    number_of_outcome_score_total_elements = len(
        find_elements_by_element_and_attribute_value(item_result, "outcomeVariable", "identifier", "SCORE")
    )

    assert number_of_outcome_score_total_elements == 1


def test_response_processing_interpolation_logs_error_no_identifier_in_lookup_outcome_value() -> None:
    """
    Verify that an exception is thrown when an item has interpolation but no identifier/variable
    can be found in the LookupOutcomeValue element
    """
    logger, assessment_result, assessment_item = load(
        "2x/ResponseProcessing/AssessmentResult_Interpolation.xml",
        "2x/ResponseProcessing/083-Verklanking-Speciale-Tekens_No_Identifier_For_Variable_In_LookupOutcomeValue.xml",
    )

    process_responses(assessment_item, assessment_result, logger)
    # No outcome identifier could be found for the raw score to use with interpolation.
    assert (
        logged_times(
            logger.error, "No outcome identifier could be found for the raw score to use with interpolation."
        )
        == 1
    )


@pytest.mark.parametrize(
    ("assessment_result_file", "assessment_item_file"),
    [
        (
            "30/ResponseProcessing/IMS-examples/assessment_result_external_machine.xml",
            "30/ResponseProcessing/IMS-examples/text-entry-qti3.xml",
        ),
        (
            "2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml",
            "2x/ResponseProcessing/ITM-50066.xml",
        ),
    ],
)
def test_response_processing_should_keep_local_namespace(
    assessment_result_file: str, assessment_item_file: str
) -> None:
    logger, assessment_result, assessment_item = load(assessment_result_file, assessment_item_file)

    result = process_responses(assessment_item, assessment_result, logger)

    assert result is not None

    # Empty xmlns check is done on the written XML, read back:
    # //*[namespace-uri() = '' and local-name() != '']
    raw_xml = serialize(result.document)
    xml_doc = parse_xml(raw_xml)
    nodes_with_empty_xmlns = [element for element in descendants(xml_doc) if not namespace_uri(element)]

    # No empty xmlns should be found
    assert len(nodes_with_empty_xmlns) == 0
