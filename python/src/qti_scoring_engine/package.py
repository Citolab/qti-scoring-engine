"""
Scoring the assessment results of a QTI package, from files on disk: the port of the C#
Console.ScoringEngine (node/package.ts in the TypeScript).
"""

from __future__ import annotations

import contextlib
import posixpath
import re
import time
import zipfile
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from io import BytesIO
from os import PathLike
from pathlib import Path
from typing import Literal
from urllib.parse import unquote

from lxml import etree

from .core.engine import process_outcomes, process_responses, process_responses_and_outcomes
from .core.errors import ScoringEngineError
from .core.logger import Logger, to_engine_logger
from .core.model.types import CustomOperator
from .core.options import ResponseProcessingOptions
from .core.xml import find_elements_by_name, get_attribute_value, parse, root_element, serialize

__all__ = [
    "Manifest",
    "QtiPackage",
    "ResourceRef",
    "ScorePackageResult",
    "open_package",
    "open_package_zip",
    "read_manifest",
    "score_package",
]

Run = Literal["responses", "outcomes", "both"]


@dataclass
class ResourceRef:
    """A resource of a package manifest: an item or a test."""

    identifier: str
    href: str
    """The path of the resource, relative to the package root."""


@dataclass
class Manifest:
    """The items and the test a package manifest lists."""

    items: list[ResourceRef]
    test: ResourceRef | None


@dataclass
class QtiPackage:
    """A QTI package, unzipped or as a folder: its files by path, relative to the manifest."""

    manifest: Manifest
    read_text: Callable[[str], str]
    """Reads a file of the package as text, by its path relative to the manifest."""


def read_manifest(manifest_xml: str | bytes) -> Manifest:
    """
    Reads the resources of an imsmanifest.xml. Items are the resources whose type contains
    "_item_" (imsqti_item_xmlv2p1, imsqti_item_xmlv3p0), the test the first whose type contains
    "_test_", as the C# tool does.
    """
    resources = [
        (
            get_attribute_value(resource, "type").lower(),
            ResourceRef(get_attribute_value(resource, "identifier"), get_attribute_value(resource, "href")),
        )
        for resource in find_elements_by_name(root_element(parse(manifest_xml)), "resource")
    ]
    return Manifest(
        items=[ref for resource_type, ref in resources if "_item_" in resource_type],
        test=next((ref for resource_type, ref in resources if "_test_" in resource_type), None),
    )


_MALFORMED_ESCAPE = re.compile(r"%(?![0-9A-Fa-f]{2})")


def _href_to_path(href: str) -> str:
    """A href of a manifest as a path: hrefs are URIs, so "my%20item.xml" is "my item.xml"."""
    decoded = href
    # decodeURIComponent throws on a malformed escape; the href is then used as it is
    if not _MALFORMED_ESCAPE.search(href):
        with contextlib.suppress(UnicodeDecodeError):  # not encoded after all
            decoded = unquote(href, errors="strict")
    normalized = posixpath.normpath(decoded.replace("\\", "/"))
    return re.sub(r"^(\./)+", "", normalized)


def _find_manifest_path(paths: list[str]) -> str | None:
    """The shallowest imsmanifest.xml among some paths, as the package root."""
    manifests = sorted(
        (p for p in paths if posixpath.basename(p).lower() == "imsmanifest.xml"),
        key=lambda p: len(p.split("/")),
    )
    return manifests[0] if manifests else None


def _decode(data: bytes) -> str:
    # TextDecoder('utf-8'): a byte order mark is dropped and invalid bytes are replaced
    return data.decode("utf-8-sig", errors="replace")


def open_package_zip(zip_bytes: bytes) -> QtiPackage:
    """Opens a QTI package from the bytes of its zip file. Nothing is written to disk."""
    with zipfile.ZipFile(BytesIO(zip_bytes)) as archive:
        files = {
            info.filename: archive.read(info)
            for info in archive.infolist()
            if not info.filename.endswith("/")
        }
    paths = list(files)
    manifest_path = _find_manifest_path(paths)
    if manifest_path is None:
        raise ScoringEngineError("The package has no imsmanifest.xml")
    root = posixpath.dirname(manifest_path)
    by_lower_path = {p.lower(): p for p in paths}

    def read(relative: str) -> str:
        full = posixpath.normpath(f"{root}/{relative}" if root else relative)
        # zip paths are case-sensitive, but packages made on Windows are not always consistent
        entry = files.get(full)
        if entry is None:
            entry = files.get(by_lower_path.get(full.lower(), ""))
        if entry is None:
            raise ScoringEngineError(f"The package has no file: {relative}")
        return _decode(entry)

    return QtiPackage(
        manifest=read_manifest(read(posixpath.basename(manifest_path))),
        read_text=lambda href: read(_href_to_path(href)),
    )


def _list_files(folder: Path, prefix: str = "") -> list[str]:
    files: list[str] = []
    for entry in sorted((folder / prefix).iterdir() if prefix else folder.iterdir(), key=lambda e: e.name):
        relative = f"{prefix}/{entry.name}" if prefix else entry.name
        if entry.is_dir():
            files.extend(_list_files(folder, relative))
        elif entry.is_file():
            files.append(relative)
    return files


def open_package(package_path: str | PathLike[str]) -> QtiPackage:
    """Opens a QTI package from a zip file or from the folder it was unzipped to."""
    path = Path(package_path)
    if path.is_file():
        return open_package_zip(path.read_bytes())
    if not path.exists():
        raise ScoringEngineError(f"There is no file or folder: {path}")
    manifest_path = _find_manifest_path(_list_files(path))
    if manifest_path is None:
        raise ScoringEngineError(f"There is no imsmanifest.xml in {path}")
    root = path / posixpath.dirname(manifest_path)

    def read_text(href: str) -> str:
        return _decode((root / _href_to_path(href)).read_bytes())

    return QtiPackage(
        manifest=read_manifest(_decode((root / posixpath.basename(manifest_path)).read_bytes())),
        read_text=read_text,
    )


@dataclass
class ScorePackageResult:
    output_folder: str
    files: list[str]
    """The files written, by name."""
    items: int
    test: str | None
    milliseconds: float


def _code_unit_order(name: str) -> bytes:
    # Array.prototype.sort() without a comparator compares UTF-16 code units
    return name.encode("utf-16-be", "surrogatepass")


def score_package(
    package_path: str | PathLike[str],
    results_folder: str | PathLike[str],
    *,
    output_folder: str | PathLike[str] | None = None,
    run: Run = "both",
    logger: Logger | None = None,
    custom_operators: Mapping[str, CustomOperator] | None = None,
    options: ResponseProcessingOptions | None = None,
) -> ScorePackageResult:
    """
    Scores every assessment result (*.xml) in a folder with the items and the test of a QTI
    package (a zip file, or the folder it was unzipped to), and writes the scored results to the
    output folder (default: <results_folder>/processed) under their own file names, as the C#
    Console.ScoringEngine does.
    """
    qti_package = open_package(package_path)
    manifest = qti_package.manifest
    if len(manifest.items) == 0 and run != "outcomes":
        raise ScoringEngineError("The package manifest lists no items")
    if manifest.test is None and run == "outcomes":
        raise ScoringEngineError("The package manifest lists no test")
    if manifest.test is None and run == "both":
        to_engine_logger(logger).warn(
            "The package manifest lists no test: only the response processing is run."
        )

    results_path = Path(results_folder)
    result_files = sorted(
        (
            entry.name
            for entry in results_path.iterdir()
            if entry.is_file() and entry.name.lower().endswith(".xml")
        ),
        key=_code_unit_order,
    )
    assessment_results: list[str] = [
        (results_path / name).read_bytes().decode("utf-8", errors="replace") for name in result_files
    ]
    assessment_items = [qti_package.read_text(item.href) for item in manifest.items]
    assessment_test = qti_package.read_text(manifest.test.href) if manifest.test is not None else None

    started = time.perf_counter()
    scored: list[etree._ElementTree]
    if run == "responses" or assessment_test is None:
        scored = process_responses(
            assessment_items,
            assessment_results,
            logger=logger,
            custom_operators=custom_operators,
            options=options,
        )
    elif run == "outcomes":
        scored = process_outcomes(
            assessment_test, assessment_results, logger=logger, custom_operators=custom_operators
        )
    else:
        scored = process_responses_and_outcomes(
            assessment_items,
            assessment_test,
            assessment_results,
            logger=logger,
            custom_operators=custom_operators,
            options=options,
        )
    milliseconds = (time.perf_counter() - started) * 1000

    output = Path(output_folder) if output_folder is not None else results_path / "processed"
    output.mkdir(parents=True, exist_ok=True)
    for name, doc in zip(result_files, scored, strict=True):
        (output / name).write_text(serialize(doc), encoding="utf-8")
    return ScorePackageResult(
        output_folder=str(output),
        files=result_files,
        items=len(assessment_items),
        test=manifest.test.href if manifest.test is not None else None,
        milliseconds=milliseconds,
    )
