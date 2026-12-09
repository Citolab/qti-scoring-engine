from __future__ import annotations

from typing import TYPE_CHECKING

from ..errors import ExitResponseSignal
from ..model.variables import to_variable
from .context import ProcessorContextBase, js_str

if TYPE_CHECKING:
    from ..logger import EngineLogger
    from ..model.assessment_item import AssessmentItem
    from ..model.assessment_result import AssessmentResult, ItemResult
    from ..options import ResponseProcessingOptions


class ResponseProcessorContext(ProcessorContextBase):
    def __init__(
        self,
        logger: EngineLogger,
        assessment_result: AssessmentResult,
        assessment_item: AssessmentItem | None,
        options: ResponseProcessingOptions | None = None,
    ) -> None:
        super().__init__(logger, assessment_result)
        self.options: ResponseProcessingOptions | None = options
        self.assessment_item = assessment_item
        self.item_result: ItemResult | None = None
        self.session_identifier = (
            f"{js_str(assessment_item.identifier if assessment_item is not None else None)} - "
            f"{js_str(assessment_result.sourced_id if assessment_result is not None else None)}"
        )
        item_result = (
            assessment_result.item_results.get(assessment_item.identifier)
            if assessment_item is not None
            else None
        )
        if assessment_item is not None and item_result is not None:
            self.item_result = item_result
            # only ever read, so it can stay shared.
            self.response_declarations = assessment_item.response_declarations
            # These two are written during processing: reset_outcomes can add a missing declaration
            # and qti-number-correct removes a calculated outcome. The AssessmentItem is shared by
            # every result being processed, so each context gets its own copy.
            self.outcome_declarations = dict(assessment_item.outcome_declarations)
            self.calculated_outcomes = dict(assessment_item.calculated_outcomes)

            self.outcome_variables = item_result.outcome_variables
            self.response_variables = item_result.response_variables

            # Every declared outcome gets a variable, initialised from its default, so expressions
            # like <qti-variable identifier="MAXSCORE"/> resolve even when the outcome is only read.
            for declaration in self.outcome_declarations.values():
                if declaration.identifier not in self.outcome_variables:
                    self.outcome_variables[declaration.identifier] = to_variable(declaration)
        else:
            self.log_information("Cannot find item result")
        # An adaptive item continues where the previous attempt left off: its outcomes "retain their
        # values across multiple attempts and are only updated by subsequent response processing"
        # (QTI 3 implementation guide 3.7.2). The outcomes in the itemResult are that state; the
        # ones it lacks got their default above.
        if assessment_item is None or assessment_item.adaptive is not True:
            self._reset_outcomes()
        qti_context_fields = self.options.qti_context_fields if self.options is not None else None
        for field, value in (qti_context_fields or {}).items():
            self._set_qti_context_field(field, value)


def process_responses(
    assessment_item: AssessmentItem,
    assessment_result: AssessmentResult,
    logger: EngineLogger,
    options: ResponseProcessingOptions | None = None,
) -> AssessmentResult:
    ctx = ResponseProcessorContext(logger, assessment_result, assessment_item, options)
    # nothing to do when there is no itemResult
    if ctx.item_result is not None:
        try:
            for expression in assessment_item.expressions:
                expression.execute(ctx)
        except ExitResponseSignal:
            # qti-exit-response: the rules that are left are skipped, but whatever was set before
            # it still belongs in the result.
            ctx.log_information("Response processing was ended by qti-exit-response.")
        for outcome_identifier in list(ctx.calculated_outcomes):
            assessment_result.persist_item_result_outcome(assessment_item.identifier, outcome_identifier, ctx)
    return ctx.assessment_result
