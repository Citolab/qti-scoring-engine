"""Ported from typescript/test/response-processing/item-types/choice-interaction-multiple.spec.ts."""

from __future__ import annotations

from helpers import (
    add_candidate_responses,
    get_basic_assessment_result,
    get_document,
    get_expression_factory,
    get_score_for_item,
    spy_logger,
)
from qti_scoring_engine.core.model.assessment_item import AssessmentItem
from qti_scoring_engine.core.processing.response_processor import process_responses


def _score(path: str, values: list[str]) -> str | None:
    logger = spy_logger()
    assessment_item = AssessmentItem(logger, get_document(path), get_expression_factory())
    assessment_result = get_basic_assessment_result()
    add_candidate_responses(
        assessment_result, assessment_item.identifier, "RESPONSE", values, "identifier", "multiple"
    )

    process_responses(assessment_item, assessment_result, logger)

    return get_score_for_item(assessment_result, assessment_item.identifier, "SCORE")


MR = "2x/ResponseProcessing/112505-MR.xml"
IMS_SITE = "2x/ResponseProcessing/IMS-examples/choice_multiple.xml"
QTI3 = "30/ResponseProcessing/IMS-examples/composition_of_water_qti3.xml"


def test_choice_interaction_multiple_correct() -> None:
    score_value = _score(MR, ["D", "E", "F"])
    assert score_value == "1"


def test_choice_interaction_multiple_incorrect() -> None:
    score_value = _score(MR, ["E", "F"])
    assert score_value == "0"


def test_choice_interaction_multiple_incorrect2() -> None:
    score_value = _score(MR, ["A", "D", "E", "F"])
    assert score_value == "0"


def test_choice_interaction_multiple_incorrect3() -> None:
    score_value = _score(MR, [])
    assert score_value == "0"


def test_choice_interaction_multiple_ims_site_correct() -> None:
    score_value = _score(IMS_SITE, ["H", "O"])
    assert score_value == "2"


def test_choice_interaction_multiple_ims_site_partly1() -> None:
    score_value = _score(IMS_SITE, ["O"])
    assert score_value == "1"


def test_choice_interaction_multiple_ims_site_partly2() -> None:
    score_value = _score(IMS_SITE, ["Cl", "H", "O"])
    assert score_value == "1"


def test_choice_interaction_multiple_ims_site_incorrect() -> None:
    score_value = _score(IMS_SITE, ["He", "Cl", "H", "O"])
    assert score_value == "0"


def test_choice_interaction_multiple_ims_site_correct_qti3() -> None:
    score_value = _score(QTI3, ["H", "O"])
    assert score_value == "2"


def test_choice_interaction_multiple_ims_site_partly1_qti3() -> None:
    score_value = _score(QTI3, ["O"])
    assert score_value == "1"


def test_choice_interaction_multiple_ims_site_partly2_qti3() -> None:
    score_value = _score(QTI3, ["Cl", "H", "O"])
    assert score_value == "1"


def test_choice_interaction_multiple_ims_site_incorrect_qti3() -> None:
    score_value = _score(QTI3, ["He", "Cl", "H", "O"])
    assert score_value == "0"
