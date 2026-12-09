"""
Scores QTI assessment results: response processing of QTI 2.x and 3.0 items and outcome
processing of tests. A Python port of Citolab.QTI.ScoringEngine, by way of its TypeScript port.
"""

from __future__ import annotations

from .core.public_api import (
    BaseType,
    BaseValue,
    Cardinality,
    CustomOperator,
    Logger,
    ResponseProcessingOptions,
    ScoringEngineError,
    XmlInput,
    add_total_and_category_scores,
    parse,
    process_outcomes,
    process_responses,
    process_responses_and_outcomes,
    serialize,
)
from .package import (
    Manifest,
    QtiPackage,
    ResourceRef,
    ScorePackageResult,
    open_package,
    open_package_zip,
    read_manifest,
    score_package,
)

__all__ = [
    "BaseType",
    "BaseValue",
    "Cardinality",
    "CustomOperator",
    "Logger",
    "Manifest",
    "QtiPackage",
    "ResourceRef",
    "ResponseProcessingOptions",
    "ScorePackageResult",
    "ScoringEngineError",
    "XmlInput",
    "add_total_and_category_scores",
    "open_package",
    "open_package_zip",
    "parse",
    "process_outcomes",
    "process_responses",
    "process_responses_and_outcomes",
    "read_manifest",
    "score_package",
    "serialize",
]
