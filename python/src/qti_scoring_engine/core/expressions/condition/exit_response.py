from __future__ import annotations

from typing import TYPE_CHECKING, ClassVar

from ...errors import ExitResponseSignal
from ..base import ConditionExpressionBase

if TYPE_CHECKING:
    from ...model.types import ProcessingType
    from ...processing.context import ProcessingContext


class ExitResponse(ConditionExpressionBase):
    """
    qti-exit-response: ends response processing for this attempt. The rules that follow it
    are skipped; the outcomes that were already set are kept.
    """

    unsupported_processing_types: ClassVar[tuple[ProcessingType, ...]] = ("outcomeProcessing",)

    def execute(self, ctx: ProcessingContext) -> bool:
        ctx.log_information("qti-exit-response: response processing ends here.")
        raise ExitResponseSignal()
