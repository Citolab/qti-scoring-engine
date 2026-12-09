from __future__ import annotations

from typing import TYPE_CHECKING

from ..base import ExpressionFactory, ValueExpressionBase

if TYPE_CHECKING:
    from ...model.types import BaseValue, CustomOperator
    from ...processing.context import ProcessingContext
    from ...xml import Element


class CustomOperatorExpression(ValueExpressionBase):
    """qti-custom-operator: runs the operator registered under its definition attribute."""

    def __init__(self) -> None:
        super().__init__()
        self._custom_operator: CustomOperator | None = None

    def apply(self, ctx: ProcessingContext) -> BaseValue | None:
        values = [expression.apply(ctx) for expression in self.expressions]
        if self._custom_operator is None:
            # the C# engine throws a NullReferenceException here
            ctx.log_error(
                "qti-custom-operator has no operator for definition: "
                f"'{self.get_attribute_value('definition')}'"
            )
            return None
        return self._custom_operator(values)

    def init(self, element: Element, factory: ExpressionFactory) -> None:
        super().init(element, factory)
        definition = self.get_attribute_value("definition")
        if definition:
            self._custom_operator = factory.get_custom_operator(definition)
