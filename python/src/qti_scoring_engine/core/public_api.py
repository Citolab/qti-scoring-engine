"""The functions the package exports (public-api.ts and universal.ts in the TypeScript)."""

from __future__ import annotations

from lxml import etree

from .engine import process_outcomes, process_responses, process_responses_and_outcomes
from .errors import ScoringEngineError
from .logger import Logger
from .model.assessment_test import add_total_and_category_scores as _add_scores
from .model.types import BaseType, BaseValue, Cardinality, CustomOperator
from .options import ResponseProcessingOptions
from .xml import XmlInput, parse, serialize, to_document

__all__ = [
    "BaseType",
    "BaseValue",
    "Cardinality",
    "CustomOperator",
    "Logger",
    "ResponseProcessingOptions",
    "ScoringEngineError",
    "XmlInput",
    "add_total_and_category_scores",
    "parse",
    "process_outcomes",
    "process_responses",
    "process_responses_and_outcomes",
    "serialize",
]


def add_total_and_category_scores(assessment_test: XmlInput) -> etree._ElementTree:
    """
    Adds a total and a weighted score of all items to a test, and the same per category:
    SCORE_TOTAL, SCORE_TOTAL_WEIGHTED, SCORE_TOTAL_{category} and
    SCORE_TOTAL_WEIGHTED_{category}. Returns a new document, upgraded to QTI 3 when the test
    is 2.x; the one handed in is not changed.
    """
    return _add_scores(to_document(assessment_test))
