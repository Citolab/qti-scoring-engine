from __future__ import annotations

from typing import TYPE_CHECKING

from ..model.types import BaseValue
from ..model.variables import float_to_base_value, outcome_variable_to_base_value
from ..numbers import float32_to_string, fround, try_parse_float
from .context import ProcessorContextBase, js_str

if TYPE_CHECKING:
    from ..logger import EngineLogger
    from ..model.assessment_result import AssessmentResult, TestResult
    from ..model.assessment_test import AssessmentTest


class OutcomeProcessorContext(ProcessorContextBase):
    def __init__(
        self, assessment_result: AssessmentResult, assessment_test: AssessmentTest, logger: EngineLogger
    ) -> None:
        super().__init__(logger, assessment_result)
        self.session_identifier = (
            f"{js_str(assessment_test.identifier if assessment_test is not None else None)} - "
            f"{js_str(assessment_result.sourced_id if assessment_result is not None else None)}"
        )
        self.assessment_test = assessment_test
        # Response declarations and variables stay empty: outcome and response processing share
        # the expressions, and so the shape of the context.
        # Copied rather than shared: reset_outcomes writes to it and the test is shared by every result.
        self.outcome_declarations = dict(assessment_test.outcome_declarations)
        if assessment_test.identifier not in assessment_result.test_results:
            assessment_result.add_test_result(assessment_test.identifier)
        self.test_result: TestResult = assessment_result.test_results[assessment_test.identifier]
        self.outcome_variables = self.test_result.outcome_variables
        self.calculated_outcomes = dict(assessment_test.calculated_outcomes)
        # the base class reads this from the result, which has no testResult yet on a first run
        self._set_qti_context_field("testIdentifier", assessment_test.identifier)

        self._reset_outcomes()

    def item_result_exists(self, item_identifier: str) -> bool:
        return item_identifier in self.assessment_result.item_results

    def get_item_result_base_value(
        self, item_identifier: str, outcome_identifier: str, weight_identifier: str
    ) -> BaseValue | None:
        """An outcome of an item, weighted when a weight identifier is given. 0 when there is none."""
        item_result = self.assessment_result.item_results.get(item_identifier)
        if item_result is None:
            self.log_information(f"Cannot find itemResult: {item_identifier}")
            return float_to_base_value(0)
        outcome = item_result.outcome_variables.get(outcome_identifier)
        if outcome is None:
            self.log_information(f"Cannot find outcome: {outcome_identifier} in itemResult {item_identifier}")
            return float_to_base_value(0)
        base_value = outcome_variable_to_base_value(outcome)
        # NULL (an empty container) has nothing to weigh
        if base_value is not None and weight_identifier:
            item_ref = self.assessment_test.assessment_item_refs.get(item_identifier)
            if item_ref is None:
                self.log_error(f"Cannot find itemRef: {item_identifier} to get weight")
            elif weight_identifier not in item_ref.weights:
                self.log_error(f"Cannot find weight: {weight_identifier} for item: {item_identifier}")
            else:
                weight = item_ref.weights[weight_identifier]
                value = try_parse_float(base_value.value)
                if value is not None:
                    # float * float in C#
                    base_value.value = float32_to_string(fround(value * weight))
        return base_value


def process_outcomes(
    assessment_test: AssessmentTest,
    assessment_result: AssessmentResult,
    logger: EngineLogger,
) -> AssessmentResult:
    ctx = OutcomeProcessorContext(assessment_result, assessment_test, logger)
    # reset everything that is recalculated
    for identifier, outcome in ctx.test_result.outcome_variables.items():
        if identifier in ctx.calculated_outcomes:
            outcome.value = 0
    if len(assessment_test.expressions) > 0:
        for expression in assessment_test.expressions:
            expression.execute(ctx)
        for outcome_identifier in list(ctx.calculated_outcomes):
            assessment_result.persist_test_result_outcome(assessment_test.identifier, outcome_identifier)
    else:
        ctx.log_information("No qti-outcome-processing found")
    return ctx.assessment_result
