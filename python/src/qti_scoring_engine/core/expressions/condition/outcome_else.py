from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from .response_else import ResponseElse

if TYPE_CHECKING:
    from ...model.types import ProcessingType


class OutcomeElse(ResponseElse):
    """qti-outcome-else: qti-response-else for outcome processing."""

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("responseProcessing",)
