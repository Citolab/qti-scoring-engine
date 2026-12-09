from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ...model.variables import float_to_base_value
from ...numbers import fround, js_trim, try_parse_float
from ...processing.outcome_processor import OutcomeProcessorContext
from ...xml import get_attribute_value
from ..base import ExpressionFactory, ValueExpressionBase

if TYPE_CHECKING:
    from ...model.assessment_test import AssessmentItemRef
    from ...model.types import BaseValue, ProcessingType
    from ...processing.context import ProcessingContext
    from ...xml import Element


class TestVariable(ValueExpressionBase):
    """
    qti-test-variables: the sum of an outcome of the items, filtered by category and optionally
    weighted.
    """

    __test__ = False  # not a pytest test class, whatever its name says

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("responseProcessing",)

    def __init__(self) -> None:
        super().__init__()
        self._excluded_categories: list[str] | None = None
        self._include_categories: list[str] | None = None
        self._outcome_identifier = ""
        self._weight_identifier = ""

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if not isinstance(ctx, OutcomeProcessorContext):
            # Deviation from C#: C# casts and would throw an InvalidCastException.
            ctx.log_error("qti-test-variables can only be used in outcome processing")
            return float_to_base_value(0)

        def included(assessment_item_ref: AssessmentItemRef) -> bool:
            if self._excluded_categories:
                for excluded_category in self._excluded_categories:
                    if excluded_category in assessment_item_ref.categories:
                        return False
            if self._include_categories:
                # as in C#: only the first include category is looked at
                return self._include_categories[0] in assessment_item_ref.categories
            return True

        item_refs = [
            item_ref for item_ref in ctx.assessment_test.assessment_item_refs.values() if included(item_ref)
        ]

        if not js_trim(self._outcome_identifier):
            ctx.log_error("variable-identifier is required")
            return float_to_base_value(0)
        # Enumerable.Sum over floats adds them up in a double and rounds the total to a float
        total = 0.0
        for item_ref in item_refs:
            value = ctx.get_item_result_base_value(
                item_ref.identifier, self._outcome_identifier, self._weight_identifier
            )
            parsed = try_parse_float(value.value if value is not None else None)
            if parsed is None:
                # Deviation from C#: float.Parse throws on a NULL or non-numeric outcome; it is
                # skipped instead.
                shown = value.value if value is not None and value.value is not None else "NULL"
                ctx.log_error(
                    f"Cannot convert {shown} of outcome {self._outcome_identifier} in item "
                    f"{item_ref.identifier} to float"
                )
                continue
            total += parsed
        return float_to_base_value(fround(total))

    def init(self, element: Element, factory: ExpressionFactory) -> None:
        excluded_categories_string = get_attribute_value(element, "exclude-category")
        self._excluded_categories = (
            excluded_categories_string.split(" ") if js_trim(excluded_categories_string) else None
        )

        include_categories_string = get_attribute_value(element, "include-category")
        self._include_categories = (
            include_categories_string.split(" ") if js_trim(include_categories_string) else None
        )

        self._outcome_identifier = get_attribute_value(element, "variable-identifier")
        self._weight_identifier = get_attribute_value(element, "weight-identifier")
