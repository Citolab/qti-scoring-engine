from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from .response_if import ResponseIf

if TYPE_CHECKING:
    from ...model.types import ProcessingType


class OutcomeIf(ResponseIf):
    """qti-outcome-if: qti-response-if for outcome processing."""

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("responseProcessing",)
