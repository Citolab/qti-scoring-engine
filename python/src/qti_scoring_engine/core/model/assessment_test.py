from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from ..numbers import try_parse_float
from ..xml import (
    Document,
    Element,
    ElementSpec,
    create_element,
    default_namespace,
    elements,
    find_element_by_name,
    find_elements_by_element_and_attribute_value,
    find_elements_by_name,
    get_attribute_value,
    identifier,
    local_name,
    root_element,
)
from .qti_document import QtiDocument, upgrade_to_qti3
from .variables import OutcomeDeclaration, outcome_declaration_to_element, to_outcome_declaration

if TYPE_CHECKING:
    from ..expressions.base import ConditionExpression, ExpressionFactory
    from ..logger import EngineLogger


@dataclass
class AssessmentItemRef:
    identifier: str
    weights: dict[str, float] = field(default_factory=dict)
    categories: set[str] = field(default_factory=set)


class AssessmentTest(QtiDocument):
    def __init__(
        self, logger: EngineLogger, assessment_test: Document, expression_factory: ExpressionFactory
    ) -> None:
        super().__init__(logger, assessment_test)
        self.outcome_declarations: dict[str, OutcomeDeclaration] = {}
        self.assessment_item_refs: dict[str, AssessmentItemRef] = {}
        self.categories: list[str] = []
        # a dict as an ordered set: the outcomes are written in this order
        self.calculated_outcomes: dict[str, None] = {}
        self.expressions: list[ConditionExpression] = []
        self.init(expression_factory)

    @property
    def outcome_processing_element(self) -> Element | None:
        return find_element_by_name(self.content, "qti-outcome-processing")

    def init(self, expression_factory: ExpressionFactory) -> None:
        self.outcome_declarations = {}
        for element in find_elements_by_name(self.content, "qti-outcome-declaration"):
            declaration = self.get_outcome_declaration(element)
            if declaration is not None and declaration.identifier not in self.outcome_declarations:
                self.outcome_declarations[declaration.identifier] = declaration

        self.assessment_item_refs = {}
        # the categories in the order they are first met, as a JavaScript Set keeps them
        ordered_categories: dict[str, None] = {}
        for item_ref_element in find_elements_by_name(self.content, "qti-assessment-item-ref"):
            weights: dict[str, float] = {}
            for weight in find_elements_by_name(item_ref_element, "qti-weight"):
                weight_string = get_attribute_value(weight, "value")
                # parse weight to float with invariant culture
                weight_value = try_parse_float(weight_string)
                if weight_value is None:
                    self.logger.error(f"sourceId weight: {weight_string} cannot be parsed to int.")
                elif identifier(weight) not in weights:
                    weights[identifier(weight)] = weight_value
            category_list = get_attribute_value(item_ref_element, "category").split(" ")
            item_ref = AssessmentItemRef(
                identifier=identifier(item_ref_element),
                weights=weights,
                categories=set(category_list),
            )
            if item_ref.identifier not in self.assessment_item_refs:
                self.assessment_item_refs[item_ref.identifier] = item_ref
                ordered_categories.update(dict.fromkeys(category_list))
        self.categories = list(ordered_categories)

        outcome_processing = self.outcome_processing_element
        self.calculated_outcomes = dict.fromkeys(
            [
                identifier(element)
                for element in find_elements_by_name(outcome_processing, "qti-set-outcome-value")
            ]
            if outcome_processing is not None
            else []
        )
        if outcome_processing is not None:
            for child in elements(outcome_processing):
                # an unknown or unsupported rule comes back None; it is already logged
                expression = expression_factory.get_condition_expression(child, True)
                if expression is not None:
                    self.expressions.append(expression)

    @staticmethod
    def upgrade_document(doc: Document) -> None:
        """Upgrades a document that is not wrapped in an AssessmentTest yet (AssessmentTest.upgrade in TS)."""
        upgrade_to_qti3(doc)


@dataclass
class SumTestVariables:
    """A qti-set-outcome-value that sums an outcome of the items, optionally weighted and by category."""

    identifier: str | None = None
    item_identifier: str | None = None
    weight_identifier: str | None = None
    included_categories: list[str] | None = None
    excluded_categories: list[str] | None = None


def to_summed_set_outcome_element(sum: SumTestVariables) -> ElementSpec:
    attributes: dict[str, str] = {
        "variable-identifier": sum.item_identifier if sum.item_identifier is not None else "SCORE"
    }
    if sum.included_categories:
        attributes["include-category"] = " ".join(sum.included_categories)
    if sum.excluded_categories:
        attributes["exclude-category"] = " ".join(sum.excluded_categories)
    if sum.weight_identifier:
        attributes["weight-identifier"] = sum.weight_identifier
    return ElementSpec(
        name="qti-set-outcome-value",
        attributes={"identifier": sum.identifier if sum.identifier is not None else "SCORE"},
        children=[
            ElementSpec(
                name="qti-sum", children=[ElementSpec(name="qti-test-variables", attributes=attributes)]
            )
        ],
    )


def _add_test_outcome(
    assessment_test: Document,
    outcome_identifier: str,
    weight_identifier: str,
    included_categories: list[str] | None,
) -> None:
    outcome_processing = find_element_by_name(assessment_test, "qti-outcome-processing")
    if (
        outcome_processing is not None
        and len(
            find_elements_by_element_and_attribute_value(
                outcome_processing, "qti-set-outcome-value", "identifier", outcome_identifier
            )
        )
        > 0
    ):
        # the outcome already exists
        return
    namespace = default_namespace(assessment_test)
    root = root_element(assessment_test)
    sum = SumTestVariables(
        identifier=outcome_identifier,
        weight_identifier=weight_identifier,
        included_categories=included_categories,
    )
    root.append(
        create_element(
            outcome_declaration_to_element(to_outcome_declaration(0, outcome_identifier)), namespace
        )
    )
    if outcome_processing is None:
        outcome_processing = create_element(ElementSpec(name="qti-outcome-processing"), namespace)
        root.append(outcome_processing)
    outcome_processing.append(create_element(to_summed_set_outcome_element(sum), namespace))


def add_total_and_category_scores(assessment_test: Document) -> Document:
    """
    Adds a total and a weighted score of all items to a test, and the same per category:
    SCORE_TOTAL, SCORE_TOTAL_WEIGHTED, SCORE_TOTAL_{category} and SCORE_TOTAL_WEIGHTED_{category}.
    Outcomes the test already sets are left alone. Changes the document it is given, which is
    upgraded to QTI 3 first when it is 2.x.
    """
    if local_name(root_element(assessment_test)) == "assessmentTest":
        AssessmentTest.upgrade_document(assessment_test)
    _add_test_outcome(assessment_test, "SCORE_TOTAL", "", None)
    _add_test_outcome(assessment_test, "SCORE_TOTAL_WEIGHTED", "WEIGHT", None)
    categories = list(
        dict.fromkeys(
            category
            for item_ref in find_elements_by_name(assessment_test, "qti-assessment-item-ref")
            for category in get_attribute_value(item_ref, "category").split(" ")
        )
    )
    for prefix, weight_identifier in (("SCORE_TOTAL", ""), ("SCORE_TOTAL_WEIGHTED", "WEIGHT")):
        for category in categories:
            _add_test_outcome(assessment_test, f"{prefix}_{category}", weight_identifier, [category])
    return assessment_test
