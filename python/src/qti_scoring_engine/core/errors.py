from __future__ import annotations


class ScoringEngineError(Exception):
    """Raised when the engine is called in a way it cannot work with, such as without results."""


class ExitResponseSignal(Exception):  # noqa: N818 - the name of the TypeScript class
    """
    Raised by qti-exit-response to unwind out of the rules that are still pending. The response
    processor catches it and persists the outcomes that were set before it.
    """

    def __init__(self) -> None:
        super().__init__("qti-exit-response")
