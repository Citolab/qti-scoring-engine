from __future__ import annotations

from typing import TYPE_CHECKING, Protocol

from ..model.types import BaseValue
from ..model.variables import (
    OutcomeDeclaration,
    OutcomeVariable,
    ResponseDeclaration,
    ResponseVariable,
    to_variable,
)
from ..xml import find_element_by_name, get_attribute_value

if TYPE_CHECKING:
    from ..logger import EngineLogger
    from ..model.assessment_result import AssessmentResult


class ProcessingContext(Protocol):
    """What an expression can read and write while it runs."""

    response_declarations: dict[str, ResponseDeclaration]
    outcome_declarations: dict[str, OutcomeDeclaration]
    response_variables: dict[str, ResponseVariable]
    outcome_variables: dict[str, OutcomeVariable]
    context_variables: dict[str, BaseValue]
    """
    Variables the delivery engine provides rather than the result, QTI_CONTEXT above all.
    qti-variable falls back to these when a response or outcome variable does not match.
    """
    calculated_outcomes: dict[str, None]
    """The outcomes that are recalculated, in order: a dict used as an ordered set."""

    def log_information(self, message: str) -> None: ...

    def log_warning(self, message: str) -> None: ...

    def log_error(self, message: str) -> None: ...


QTI_CONTEXT_IDENTIFIER = "QTI_CONTEXT"


def js_str(value: object) -> str:
    """A value in a message, as a JavaScript template literal writes it: None is "null"."""
    return "null" if value is None else str(value)


class ProcessorContextBase:
    def __init__(self, logger: EngineLogger, assessment_result: AssessmentResult) -> None:
        self.logger = logger
        self.assessment_result = assessment_result
        self.session_identifier = ""
        self.response_declarations: dict[str, ResponseDeclaration] = {}
        self.outcome_declarations: dict[str, OutcomeDeclaration] = {}
        self.response_variables: dict[str, ResponseVariable] = {}
        self.outcome_variables: dict[str, OutcomeVariable] = {}
        self.context_variables: dict[str, BaseValue] = {}
        self.calculated_outcomes: dict[str, None] = {}
        self._init_qti_context()

    def _init_qti_context(self) -> None:
        """
        QTI_CONTEXT is the record the delivery engine is expected to provide. What is known of it
        here comes from the assessmentResult: the candidate it is of and the test it belongs to.
        Fields that are unknown are left out, so qti-field-value returns NULL for them rather than
        an empty string.
        """
        fields: dict[str, BaseValue] = {}
        result = self.assessment_result
        _set_field(fields, "candidateIdentifier", result.sourced_id if result is not None else None)
        _set_field(
            fields,
            "testIdentifier",
            next(iter(result.test_results), None) if result is not None else None,
        )
        context_element = find_element_by_name(result.document, "context") if result is not None else None
        _set_field(
            fields,
            "environmentIdentifier",
            get_attribute_value(context_element, "environmentIdentifier", "environment-identifier")
            if context_element is not None
            else None,
        )
        self.context_variables[QTI_CONTEXT_IDENTIFIER] = BaseValue(
            identifier=QTI_CONTEXT_IDENTIFIER,
            base_type="identifier",
            cardinality="record",
            fields=fields,
        )

    def _set_qti_context_field(self, field_identifier: str, value: str | None) -> None:
        """
        Adds or replaces a field of QTI_CONTEXT. An empty value removes the field, because a field
        that is not there is NULL and a field that is there but empty is not.
        """
        qti_context = self.context_variables.get(QTI_CONTEXT_IDENTIFIER)
        if qti_context is not None and qti_context.fields is not None:
            _set_field(qti_context.fields, field_identifier, value)

    def _reset_outcomes(self) -> None:
        for calculated_outcome in self.calculated_outcomes:
            self.outcome_variables.pop(calculated_outcome, None)
            if calculated_outcome not in self.outcome_declarations:
                # this is tricky but probably is ok in most cases. Therefore log a warning.
                self.log_warning(
                    f"outcome declaration: {calculated_outcome} does not exist. Adding value and continue"
                )
                self.outcome_declarations[calculated_outcome] = OutcomeDeclaration(
                    identifier=calculated_outcome,
                    base_type="float",
                    cardinality="single",
                )
            variable = to_variable(self.outcome_declarations[calculated_outcome])
            self.outcome_variables[variable.identifier] = variable

    def log_information(self, message: str) -> None:
        self.logger.info(f"{self.session_identifier}: {message}")

    def log_warning(self, message: str) -> None:
        self.logger.warn(f"{self.session_identifier}: {message}")

    def log_error(self, message: str) -> None:
        self.logger.error(f"{self.session_identifier}: {message}")


def _set_field(fields: dict[str, BaseValue], field_identifier: str, value: str | None) -> None:
    if not value:
        fields.pop(field_identifier, None)
        return
    fields[field_identifier] = BaseValue(
        identifier=field_identifier,
        base_type="identifier",
        cardinality="single",
        value=value,
    )
