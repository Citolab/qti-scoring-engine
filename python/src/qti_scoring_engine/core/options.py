from __future__ import annotations

from dataclasses import dataclass


@dataclass
class ResponseProcessingOptions:
    """Options for response processing."""

    strip_alphanumerics_from_numeric_responses: bool = False
    """
    A best effort to compare a response like "12 euro" as the number 12: everything that is not
    a digit or the first dot is dropped before an integer or float is compared.
    """

    qti_context_fields: dict[str, str] | None = None
    """
    Fields for the QTI_CONTEXT record, by field identifier. The engine fills candidateIdentifier
    and testIdentifier from the assessmentResult itself; everything else, environmentIdentifier
    above all, is only known to the delivery engine. A field given here overrides the one the
    engine worked out.
    """
