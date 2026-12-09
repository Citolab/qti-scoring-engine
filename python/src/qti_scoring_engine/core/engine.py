"""
The engine. The documents handed in are never changed: the engine scores copies and returns
those.

The TypeScript has createScoringEngine(platform), binding the engine to an XML parser; Python
has one parser (lxml), so these are plain functions.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence

from lxml import etree

from .errors import ScoringEngineError
from .expressions.factory import DefaultExpressionFactory
from .logger import EngineLogger, Logger, to_engine_logger
from .model.assessment_item import AssessmentItem
from .model.assessment_result import AssessmentResult
from .model.assessment_test import AssessmentTest
from .model.types import CustomOperator
from .options import ResponseProcessingOptions
from .processing.outcome_processor import process_outcomes as _process_outcomes
from .processing.response_processor import process_responses as _process_responses
from .xml import XmlInput, to_document


def _to_document(xml: XmlInput | None, what: str) -> etree._ElementTree:
    """A private copy of a document, or a fresh parse of a source."""
    if xml is None:
        raise ScoringEngineError(f"{what} cannot be null")
    return to_document(xml)


def _check_results(assessment_results: object) -> Sequence[XmlInput]:
    # a str is a sequence too, of characters
    if not isinstance(assessment_results, (list, tuple)):
        raise ScoringEngineError("assessmentResults should be an array")
    return assessment_results


def _responses(
    assessment_items: Sequence[XmlInput],
    results: list[etree._ElementTree],
    logger: EngineLogger,
    custom_operators: Mapping[str, CustomOperator] | None,
    options: ResponseProcessingOptions | None,
) -> list[etree._ElementTree]:
    # built per call, so custom operators of one call never reach another
    expression_factory = DefaultExpressionFactory(custom_operators, logger)
    # Indexed once, so each result only walks the items it actually has a result for.
    items_by_identifier: dict[str, AssessmentItem] = {}
    for xml in assessment_items:
        item = AssessmentItem(logger, _to_document(xml, "assessmentItem"), expression_factory)
        if not item.identifier:
            logger.error("Skipping an assessmentItem without an identifier.")
        elif item.identifier in items_by_identifier:
            logger.warn(f"More than one assessmentItem has identifier: {item.identifier}. Using the first.")
        else:
            items_by_identifier[item.identifier] = item
    scored: list[etree._ElementTree] = []
    for document in results:
        assessment_result = AssessmentResult(logger, document)
        # An item the candidate has no itemResult for is a no-op, so the loop is driven by the result.
        for item_identifier in list(assessment_result.item_results):
            found = items_by_identifier.get(item_identifier)
            if found is not None:
                assessment_result = _process_responses(found, assessment_result, logger, options)
        scored.append(assessment_result.document)
    return scored


def _outcomes(
    assessment_test: XmlInput,
    results: list[etree._ElementTree],
    logger: EngineLogger,
    custom_operators: Mapping[str, CustomOperator] | None,
) -> list[etree._ElementTree]:
    expression_factory = DefaultExpressionFactory(custom_operators, logger)
    test = AssessmentTest(logger, _to_document(assessment_test, "assessmentTest"), expression_factory)
    return [
        _process_outcomes(test, AssessmentResult(logger, document), logger).document for document in results
    ]


def process_responses(
    assessment_items: Sequence[XmlInput],
    assessment_results: Sequence[XmlInput],
    *,
    logger: Logger | None = None,
    custom_operators: Mapping[str, CustomOperator] | None = None,
    options: ResponseProcessingOptions | None = None,
) -> list[etree._ElementTree]:
    """Runs the response processing of every item. Returns the scored assessment results."""
    results_input = _check_results(assessment_results)
    if assessment_items is None:
        raise ScoringEngineError("assessmentItems cannot be null when calling responseProcessing")
    engine_logger = to_engine_logger(logger)
    results = [_to_document(xml, "assessmentResult") for xml in results_input]
    return _responses(assessment_items, results, engine_logger, custom_operators, options)


def process_outcomes(
    assessment_test: XmlInput,
    assessment_results: Sequence[XmlInput],
    *,
    logger: Logger | None = None,
    custom_operators: Mapping[str, CustomOperator] | None = None,
) -> list[etree._ElementTree]:
    """Runs the outcome processing of the test. Returns the scored assessment results."""
    results_input = _check_results(assessment_results)
    if assessment_test is None or (isinstance(assessment_test, (str, bytes)) and not assessment_test):
        raise ScoringEngineError("assessmentTest cannot be null when calling outcomeProcessing")
    engine_logger = to_engine_logger(logger)
    results = [_to_document(xml, "assessmentResult") for xml in results_input]
    return _outcomes(assessment_test, results, engine_logger, custom_operators)


def process_responses_and_outcomes(
    assessment_items: Sequence[XmlInput],
    assessment_test: XmlInput,
    assessment_results: Sequence[XmlInput],
    *,
    logger: Logger | None = None,
    custom_operators: Mapping[str, CustomOperator] | None = None,
    options: ResponseProcessingOptions | None = None,
) -> list[etree._ElementTree]:
    """Runs the response processing of every item, then the outcome processing of the test."""
    scored = process_responses(
        assessment_items,
        assessment_results,
        logger=logger,
        custom_operators=custom_operators,
        options=options,
    )
    return process_outcomes(assessment_test, scored, logger=logger, custom_operators=custom_operators)
