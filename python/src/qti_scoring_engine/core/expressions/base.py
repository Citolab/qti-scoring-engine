from __future__ import annotations

from abc import ABC, abstractmethod
from typing import TYPE_CHECKING, ClassVar, Protocol

from ..xml import Element, attribute_map, elements

if TYPE_CHECKING:
    from ..model.types import BaseValue, CustomOperator, ProcessingType
    from ..processing.context import ProcessingContext


class ExpressionFactory(Protocol):
    """Builds the expression for an element, as ExpressionFactory does in the C# engine."""

    def get_condition_expression(
        self, element: Element, log_error_if_not_found: bool
    ) -> ConditionExpression | None: ...

    def get_value_expression(
        self, element: Element, log_error_if_not_found: bool
    ) -> ValueExpression | None: ...

    def get_custom_operator(self, definition: str) -> CustomOperator | None: ...


class ExpressionBase(ABC):
    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ()
    """The processing this expression does not work in; the factory skips it there."""

    @abstractmethod
    def init(self, element: Element, factory: ExpressionFactory) -> None: ...


class ConditionExpression(ExpressionBase):
    """A rule or a condition: something that runs and answers true or false."""

    @abstractmethod
    def execute(self, ctx: ProcessingContext) -> bool: ...


class ValueExpression(ExpressionBase):
    """An expression that results in a value; None is NULL."""

    @abstractmethod
    def apply(self, ctx: ProcessingContext) -> BaseValue | None: ...


class ConditionExpressionBase(ConditionExpression):
    """
    The base of rules and conditions. Its children are built twice, once as conditions and once
    as values, and each list keeps the ones that are of that kind - an element can only be one.
    """

    def __init__(self) -> None:
        self.expressions: list[ValueExpression] = []
        self.conditional_expressions: list[ConditionExpression] = []
        self.attributes: dict[str, str] = {}

    def init(self, element: Element, factory: ExpressionFactory) -> None:
        children = elements(element)
        self.conditional_expressions = [
            expression
            for expression in (factory.get_condition_expression(child, False) for child in children)
            if expression is not None
        ]
        self.expressions = [
            expression
            for expression in (factory.get_value_expression(child, False) for child in children)
            if expression is not None
        ]
        self.attributes = attribute_map(element)

    def get_attribute_value(self, name: str) -> str:
        """The value of an attribute by its exact local name; '' when it is not there."""
        return self.attributes.get(name, "")


class ValueExpressionBase(ValueExpression):
    """The base of expressions that result in a value."""

    def __init__(self) -> None:
        self.expressions: list[ValueExpression] = []
        self.attributes: dict[str, str] = {}

    def init(self, element: Element, factory: ExpressionFactory) -> None:
        self.expressions = [
            expression
            for expression in (factory.get_value_expression(child, True) for child in elements(element))
            if expression is not None
        ]
        self.attributes = attribute_map(element)

    def get_attribute_value(self, name: str) -> str:
        """The value of an attribute by its exact local name; '' when it is not there."""
        return self.attributes.get(name, "")
