from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ...model.variables import int_to_base_value
from ...numbers import js_trim
from ...processing.outcome_processor import OutcomeProcessorContext
from ...xml import get_attribute_value
from ..base import ExpressionFactory, ValueExpressionBase

if TYPE_CHECKING:
    from ...model.assessment_test import AssessmentItemRef
    from ...model.types import BaseValue, ProcessingType
    from ...processing.context import ProcessingContext
    from ...xml import Element


class NumberSelected(ValueExpressionBase):
    """qti-number-selected: the number of items, filtered by category, that have an item result."""

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("responseProcessing",)

    def __init__(self) -> None:
        super().__init__()
        self._excluded_categories: list[str] | None = None
        self._include_categories: list[str] | None = None

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        if not isinstance(ctx, OutcomeProcessorContext):
            # Deviation from C#: C# casts and would throw an InvalidCastException.
            ctx.log_error("qti-number-selected can only be used in outcome processing")
            return int_to_base_value(0)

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
        count = len([item_ref for item_ref in item_refs if ctx.item_result_exists(item_ref.identifier)])
        return int_to_base_value(count)

    def init(self, element: Element, factory: ExpressionFactory) -> None:
        excluded_categories_string = get_attribute_value(element, "exclude-category")
        self._excluded_categories = (
            excluded_categories_string.split(" ") if js_trim(excluded_categories_string) else None
        )

        include_categories_string = get_attribute_value(element, "include-category")
        self._include_categories = (
            include_categories_string.split(" ") if js_trim(include_categories_string) else None
        )
