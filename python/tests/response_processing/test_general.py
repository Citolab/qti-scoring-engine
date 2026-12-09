"""Ported from typescript/test/response-processing/general.spec.ts (GeneralTests)."""

from __future__ import annotations

from typing import NamedTuple

import pytest

from helpers import (
    SpyLogger,
    change_response,
    get_document,
    get_expression_factory,
    get_score_for_item,
    logged_times,
    parse_xml,
    serialize,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.model.assessment_result import AssessmentResult
from qti_scoring_engine.core.options import ResponseProcessingOptions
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


def test_rescore_update_outcome_variable() -> None:
    logger, assessment_result, assessment_item = load(
        "2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml",
        "2x/ResponseProcessing/ITM-50066.xml",
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "ITM-50066", "SCORE")
    assert score_value == "1"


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


def test_rescore_update_outcome_variable_incorrect() -> None:
    logger, assessment_result, assessment_item = load(
        "2x/ResponseProcessing/AssessmentResult_Update_OutcomeVariable.xml",
        "2x/ResponseProcessing/ITM-50066.xml",
    )
    change_response(assessment_result, "ITM-50066", "RESPONSE", "A")
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "ITM-50066", "SCORE")
    assert score_value == "0"


def test_add_outcome_variable_not_in_assessment_result() -> None:
    logger, assessment_result, assessment_item = load(
        "2x/ResponseProcessing/AssessmentResult_Add_OutcomeVariable.xml",
        "2x/ResponseProcessing/ITM-50066.xml",
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "ITM-50066", "SCORE")
    assert score_value == "1"


def test_response_processing_no_correct_response() -> None:
    logger, assessment_result, assessment_item = load(
        "2x/ResponseProcessing/AssessmentResult_Add_OutcomeVariable.xml",
        "2x/ResponseProcessing/ITM-50066_No_Correct_Response.xml",
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "ITM-50066", "SCORE")
    assert score_value == "1"


def test_no_response_declaring_dont_change_manual_score() -> None:
    logger, assessment_result, assessment_item = load(
        "2x/OutcomeProcessing/AssessmentResult_Manual_Scored.xml",
        "2x/ResponseProcessing/IMS-examples/extended_text.xml",
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "extendedTextEntry", "SCORE")
    assert score_value == "2"


def test_no_candidate_response() -> None:
    logger, assessment_result, assessment_item = load(
        "2x/ResponseProcessing/AssessmentResult_No_Candidate_Response.xml",
        "2x/ResponseProcessing/ITM-50069.xml",
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "ITM-50069", "SCORE")
    assert score_value == "0"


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


def test_response_processing_30_external_machine() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/IMS-examples/assessment_result_external_machine.xml",
        "30/ResponseProcessing/IMS-examples/text-entry-qti3.xml",
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "textEntry", "SCORE")
    assert score_value == "0.5"


def test_response_processing_30_human() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/IMS-examples/assessment_result_human.xml",
        "30/ResponseProcessing/IMS-examples/text-entry-qti3.xml",
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "textEntry", "SCORE")
    # variable should be untouched when human scored
    assert score_value == "1"


def test_response_processing_dst_human() -> None:
    logger, assessment_result, assessment_item = load(
        "2x/ResponseProcessing/AssessmentResult_DST_pap.xml", "2x/ResponseProcessing/ITM-equal.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "ITM-equal", "SCORE")
    # variable should be untouched when human scored
    assert score_value == "1"


def test_response_processing_dst_raw_score() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/assessmentresult_DOE.xml",
        "30/ResponseProcessing/d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e.xml",
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e", "SCORE")
    raw_score = get_score_for_item(assessment_result, "_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e", "RAWSCORE")
    # variable should be untouched when human scored
    assert score_value == "0"
    assert raw_score == "0"


def test_response_processing_doe_gap_match() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/gap-match-result.xml", "30/ResponseProcessing/gap-match-item.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_gap_match", "SCORE")
    raw_score = get_score_for_item(assessment_result, "_gap_match", "RAWSCORE")
    # variable should be untouched when human scored
    assert score_value == "1"
    assert raw_score == "1"


def test_response_processing_doe_hotspot_correct_1() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/hs-result-correct-1.xml", "30/ResponseProcessing/hs.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_111", "SCORE")
    assert score_value == "1"


def test_response_processing_doe_workaround_hotspot_correct_1() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/hs-result-correct-1.xml", "30/ResponseProcessing/hs-workaround.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_111", "SCORE")
    assert score_value == "1"


def test_response_processing_doe_hotspot_correct_2() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/hs-result-correct-2.xml", "30/ResponseProcessing/hs.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_111", "SCORE")
    assert score_value == "1"


def test_response_processing_doe_workaround_hotspot_correct_2() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/hs-result-correct-2.xml", "30/ResponseProcessing/hs-workaround.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_111", "SCORE")
    assert score_value == "1"


def test_response_processing_doe_hotspot_incorrect_1() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/hs-result-incorrect-1.xml", "30/ResponseProcessing/hs.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_111", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_workaround_hotspot_incorrect_1() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/hs-result-incorrect-1.xml", "30/ResponseProcessing/hs-workaround.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_111", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_hotspot_incorrect_2() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/hs-result-incorrect-2.xml", "30/ResponseProcessing/hs.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_111", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_workaround_hotspot_incorrect_2() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/hs-result-incorrect-2.xml", "30/ResponseProcessing/hs-workaround.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_111", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_2gaps_correct_1() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-correct-1.xml", "30/ResponseProcessing/2gaps.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "1"


def test_response_processing_doe_2gaps_workaround_correct_1() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-correct-1.xml", "30/ResponseProcessing/2gaps-workaround.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "1"


def test_response_processing_doe_2gaps_correct_2() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-correct-2.xml", "30/ResponseProcessing/2gaps.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "1"


def test_response_processing_doe_2gaps_workaround_correct_2() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-correct-2.xml", "30/ResponseProcessing/2gaps-workaround.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "1"


def test_response_processing_doe_2gaps_incorrect_1() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-incorrect-1.xml", "30/ResponseProcessing/2gaps.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_2gaps_workaround_incorrect_1() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-incorrect-1.xml", "30/ResponseProcessing/2gaps-workaround.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_2gaps_incorrect_2() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-incorrect-2.xml", "30/ResponseProcessing/2gaps.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_2gaps_workaround_incorrect_2() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-incorrect-2.xml", "30/ResponseProcessing/2gaps-workaround.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_2gaps_incorrect_3() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-incorrect-3.xml", "30/ResponseProcessing/2gaps.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_2gaps_workaround_incorrect_3() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/2gaps-result-incorrect-3.xml", "30/ResponseProcessing/2gaps-workaround.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_2gaps", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_gap_match_fout() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/gap-match-result-fout.xml", "30/ResponseProcessing/gap-match-item.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_gap_match", "SCORE")
    raw_score = get_score_for_item(assessment_result, "_gap_match", "RAWSCORE")
    # variable should be untouched when human scored
    assert score_value == "0"
    assert raw_score == "0"


def test_response_processing_doe_sum_all_correct() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/sum_result.xml", "30/ResponseProcessing/sum_item.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_sum", "SCORE")
    assert score_value == "1"


def test_response_processing_doe_sum_3_correct() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/sum_result.xml", "30/ResponseProcessing/sum_item.xml"
    )
    change_response(assessment_result, "_sum", "RESPONSE_1", "fout")
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_sum", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_sum_2_correct_different_result_file() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/sum_result_2.xml", "30/ResponseProcessing/sum_item.xml"
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_sum", "SCORE")
    assert score_value == "0"


def test_response_processing_doe_sum_0_correct() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/sum_result.xml", "30/ResponseProcessing/sum_item.xml"
    )
    change_response(assessment_result, "_sum", "RESPONSE_1", "fout")
    change_response(assessment_result, "_sum", "RESPONSE_2", "fout")
    change_response(assessment_result, "_sum", "RESPONSE_3", "fout")
    change_response(assessment_result, "_sum", "RESPONSE_4", "fout")
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_sum", "SCORE")
    assert score_value == "0"


NUMERIC_ITEM = "_e726a093-a5dd-456e-8cc4-fd987cd05438"


def test_response_processing_doe_numeric_correct() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/result_numeric.xml",
        "30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml",
    )
    process_responses(assessment_item, assessment_result, logger)
    text_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE1")
    int_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE2")
    float_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE3")
    assert text_score == "1"
    assert int_score == "1"
    assert float_score == "1"


def test_response_processing_doe_numeric_incorrect() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/result_numeric.xml",
        "30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml",
    )
    change_response(assessment_result, NUMERIC_ITEM, "RESPONSE_1", "fout!")
    change_response(assessment_result, NUMERIC_ITEM, "RESPONSE_2", "100cm")
    change_response(assessment_result, NUMERIC_ITEM, "RESPONSE_3", "2,14 denk ik")
    process_responses(assessment_item, assessment_result, logger)
    text_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE1")
    int_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE2")
    float_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE3")
    assert text_score == "0"
    assert int_score == "0"
    assert float_score == "0"


def test_response_processing_doe_numeric_as_string() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/result_numeric.xml",
        "30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml",
    )
    change_response(assessment_result, NUMERIC_ITEM, "RESPONSE_3", "03,14")
    process_responses(assessment_item, assessment_result, logger)
    float_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE3")
    assert float_score == "1"


def test_response_processing_doe_numeric_without_remove_aplha_numerics() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/result_numeric.xml",
        "30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml",
    )
    change_response(assessment_result, NUMERIC_ITEM, "RESPONSE_2", "100cm")
    change_response(assessment_result, NUMERIC_ITEM, "RESPONSE_3", "3,14 denk ik")
    process_responses(assessment_item, assessment_result, logger)
    int_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE2")
    float_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE3")
    assert int_score == "0"
    assert float_score == "0"


def test_response_processing_doe_numeric_with_remove_aplha_numerics() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/result_numeric.xml",
        "30/ResponseProcessing/e726a093-a5dd-456e-8cc4-fd987cd05438.xml",
    )
    change_response(assessment_result, NUMERIC_ITEM, "RESPONSE_2", "100cm")
    change_response(assessment_result, NUMERIC_ITEM, "RESPONSE_3", "3,14 denk ik")
    options = ResponseProcessingOptions(strip_alphanumerics_from_numeric_responses=True)
    process_responses(assessment_item, assessment_result, logger, options)
    int_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE2")
    float_score = get_score_for_item(assessment_result, NUMERIC_ITEM, "RAWSCORE_RESPONSE3")
    assert int_score == "1"
    assert float_score == "1"


def test_response_processing_dst_raw_score_correct() -> None:
    logger, assessment_result, assessment_item = load(
        "30/ResponseProcessing/assessmentresult_DOE.xml",
        "30/ResponseProcessing/d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e.xml",
    )
    change_response(
        assessment_result,
        "_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e",
        "RESPONSE",
        "_a65fab45-67d1-4bbd-92e0-47a8eef2d72b",
    )
    process_responses(assessment_item, assessment_result, logger)
    score_value = get_score_for_item(assessment_result, "_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e", "SCORE")
    raw_score = get_score_for_item(assessment_result, "_d3fc4cde-5dc0-451c-b2a5-3df3ba554e3e", "RAWSCORE")
    # variable should be untouched when human scored
    assert score_value == "1"
    assert raw_score == "1"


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
