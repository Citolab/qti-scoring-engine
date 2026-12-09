from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from .response_condition import ResponseCondition

if TYPE_CHECKING:
    from ...model.types import ProcessingType


class OutcomeCondition(ResponseCondition):
    """qti-outcome-condition: qti-response-condition for outcome processing."""

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("responseProcessing",)
