"""
Where the engine reports what it does. A `logging.Logger` fits, and so does anything with
`info`, `warning` (or `warn`) and `error`. Every method is optional: leave one out and those
messages are dropped.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any, Protocol

Logger = Any
"""Anything with info, warning (or warn) and error methods; None logs nothing."""


class EngineLogger(Protocol):
    """The logger the engine uses internally: every method is there."""

    def info(self, message: str) -> None: ...

    def warn(self, message: str) -> None: ...

    def error(self, message: str) -> None: ...


def _ignore(message: str) -> None:
    pass


class _MethodLogger:
    def __init__(
        self,
        info: Callable[[str], Any] | None,
        warn: Callable[[str], Any] | None,
        error: Callable[[str], Any] | None,
    ) -> None:
        self._info = info or _ignore
        self._warn = warn or _ignore
        self._error = error or _ignore

    def info(self, message: str) -> None:
        self._info(message)

    def warn(self, message: str) -> None:
        self._warn(message)

    def error(self, message: str) -> None:
        self._error(message)


null_logger: EngineLogger = _MethodLogger(None, None, None)


def _method(logger: Any, *names: str) -> Callable[[str], Any] | None:
    for name in names:
        method = getattr(logger, name, None)
        if callable(method):
            return method
    return None


def to_engine_logger(logger: Logger | None) -> EngineLogger:
    """Fills in the methods a caller's logger leaves out. `warning` is preferred over `warn`."""
    if logger is None:
        return null_logger
    return _MethodLogger(
        _method(logger, "info"),
        _method(logger, "warning", "warn"),
        _method(logger, "error"),
    )
