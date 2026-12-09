"""Ported from typescript/test/interface.spec.ts."""

from __future__ import annotations

from helpers import change_response, engine, get_document, get_score_for_item, remove_item_result, spy_logger
from qti_scoring_engine.core.xml import Document, identifier, root_element

PACKAGE_FOLDER = "2x/QTI-Packages/RW"

# DirectoryInfo.GetFiles("*.xml") of each folder, in order; listed here as in the TypeScript,
# which runs in browsers too, where there is no file system.
ASSESSMENT_RESULT_FILES = ["result1.xml"]
ASSESSMENT_ITEM_FILES = ["72757.xml", "72759.xml", "72784.xml", "72833.xml"]
ASSESSMENT_TEST_FILES = ["RW_E7_4ITM.xml"]


def _load_package() -> tuple[list[Document], list[Document], Document]:
    assessment_results = [
        get_document(f"{PACKAGE_FOLDER}/AssessmentResults/{file}") for file in ASSESSMENT_RESULT_FILES
    ]
    assessment_items = [get_document(f"{PACKAGE_FOLDER}/Items/{file}") for file in ASSESSMENT_ITEM_FILES]
    assessment_test = [get_document(f"{PACKAGE_FOLDER}/Test/{file}") for file in ASSESSMENT_TEST_FILES][0]
    return assessment_results, assessment_items, assessment_test


def _item_identifier(doc: Document) -> str:
    return identifier(root_element(doc))


def test_response_processing_test() -> None:
    logger = spy_logger()
    assessment_results, assessment_items, _ = _load_package()

    scored_assessment_results = engine.process_responses(
        assessment_items,
        assessment_results,
        logger=logger,
    )

    result1 = get_score_for_item(scored_assessment_results[0], _item_identifier(assessment_items[0]), "SCORE")
    result2 = get_score_for_item(scored_assessment_results[0], _item_identifier(assessment_items[1]), "SCORE")
    result3 = get_score_for_item(scored_assessment_results[0], _item_identifier(assessment_items[2]), "SCORE")
    result4 = get_score_for_item(scored_assessment_results[0], _item_identifier(assessment_items[3]), "SCORE")

    assert result1 == "1"
    assert result2 == "1"
    assert result3 == "1"
    assert result4 == "1"


def test_response_processing_test2_incorrect() -> None:
    logger = spy_logger()
    assessment_results, assessment_items, _ = _load_package()

    # make first response incorrect
    change_response(assessment_results[0], _item_identifier(assessment_items[0]), "RESPONSE", "1")
    # remove itemResult from second
    remove_item_result(assessment_results[0], _item_identifier(assessment_items[1]))

    scored_assessment_results = engine.process_responses(
        assessment_items,
        assessment_results,
        logger=logger,
    )

    result1 = get_score_for_item(scored_assessment_results[0], _item_identifier(assessment_items[0]), "SCORE")
    result2 = get_score_for_item(scored_assessment_results[0], _item_identifier(assessment_items[1]), "SCORE")
    result3 = get_score_for_item(scored_assessment_results[0], _item_identifier(assessment_items[2]), "SCORE")
    result4 = get_score_for_item(scored_assessment_results[0], _item_identifier(assessment_items[3]), "SCORE")

    assert result1 == "0"
    assert result2 is None
    assert result3 == "1"
    assert result4 == "1"


def test_outcome_processing_test() -> None:
    logger = spy_logger()
    assessment_results, _, assessment_test = _load_package()

    engine.process_outcomes(
        assessment_test,
        assessment_results,
        logger=logger,
    )
