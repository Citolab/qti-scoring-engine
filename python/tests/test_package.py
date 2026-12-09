"""Ported from typescript/test/node/package.spec.ts: scoring a QTI package from disk, and the
qti-score command."""

from __future__ import annotations

import io
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest
from lxml import etree

from helpers import get_score_for_item, get_score_for_test
from qti_scoring_engine import ScoringEngineError, open_package_zip, parse, read_manifest, score_package
from qti_scoring_engine.cli import main

RW_FOLDER = Path(__file__).resolve().parents[2] / "fixtures" / "2x" / "QTI-Packages" / "RW"
PACKAGE_FILES = [
    "imsmanifest.xml",
    "Test/RW_E7_4ITM.xml",
    "Items/72757.xml",
    "Items/72759.xml",
    "Items/72784.xml",
    "Items/72833.xml",
]
ITEM_IDENTIFIERS = ["ITM-72757", "ITM-72759", "ITM-72784", "ITM-72833"]


def zip_package(prefix: str = "") -> bytes:
    """The RW package as a zip, optionally with every file below a folder."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for file in PACKAGE_FILES:
            archive.writestr(f"{prefix}{file}", (RW_FOLDER / file).read_bytes())
    return buffer.getvalue()


@pytest.fixture
def work(tmp_path: Path) -> Path:
    return tmp_path


@pytest.fixture
def results_folder(work: Path) -> Path:
    folder = work / "results"
    folder.mkdir()
    result = (RW_FOLDER / "AssessmentResults" / "result1.xml").read_bytes()
    (folder / "result1.xml").write_bytes(result)
    (folder / "result2.xml").write_bytes(result)
    (folder / "notes.txt").write_text("not a result")
    return folder


def read_scored(file: str, folder: Path) -> etree._ElementTree:
    return parse((folder / file).read_text(encoding="utf-8"))


def expect_fully_scored(doc: etree._ElementTree) -> None:
    for identifier in ITEM_IDENTIFIERS:
        assert get_score_for_item(doc, identifier, "SCORE") == "1"
    # the values the C# engine writes for this package (the items are weighted)
    assert get_score_for_test(doc, "TST-RW_E7_4ITM", "SCORE") == "7"
    assert get_score_for_test(doc, "TST-RW_E7_4ITM", "SCORE_N") == "4"
    assert get_score_for_test(doc, "TST-RW_E7_4ITM", "SCORE_CATEGORY_aftrekken") == "3"
    assert get_score_for_test(doc, "TST-RW_E7_4ITM", "SCORE_CATEGORY_optellen") == "4"


# ---- read_manifest ----


def test_read_manifest_finds_the_items_and_the_test_by_resource_type() -> None:
    manifest = read_manifest((RW_FOLDER / "imsmanifest.xml").read_text(encoding="utf-8"))
    assert [item.href for item in manifest.items] == PACKAGE_FILES[2:]
    assert manifest.test is not None
    assert (manifest.test.identifier, manifest.test.href) == ("TST-RW_E7_4ITM", "Test/RW_E7_4ITM.xml")


# ---- open_package_zip ----


def test_open_package_zip_reads_a_package_whose_files_are_below_a_folder_in_the_zip() -> None:
    qti_package = open_package_zip(zip_package("package/"))
    assert len(qti_package.manifest.items) == 4
    assert "ITM-72757" in qti_package.read_text("Items/72757.xml")


def test_open_package_zip_throws_when_there_is_no_manifest() -> None:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("item.xml", b"<")
    with pytest.raises(ScoringEngineError, match="imsmanifest.xml"):
        open_package_zip(buffer.getvalue())


# ---- score_package ----


def test_scores_every_result_in_the_folder_with_a_zipped_package(work: Path, results_folder: Path) -> None:
    """like Console.ScoringEngine"""
    zip_path = work / "package.zip"
    zip_path.write_bytes(zip_package())

    result = score_package(zip_path, results_folder)

    assert result.files == ["result1.xml", "result2.xml"]
    assert result.items == 4
    assert sorted(p.name for p in (results_folder / "processed").iterdir()) == ["result1.xml", "result2.xml"]
    expect_fully_scored(read_scored("result1.xml", results_folder / "processed"))
    expect_fully_scored(read_scored("result2.xml", results_folder / "processed"))


def test_scores_with_an_unzipped_package_folder_and_writes_to_the_output_folder_given(
    work: Path, results_folder: Path
) -> None:
    out = work / "out"
    score_package(RW_FOLDER, results_folder, output_folder=out)
    expect_fully_scored(read_scored("result1.xml", out))


def test_runs_only_the_response_processing_when_asked(results_folder: Path) -> None:
    score_package(RW_FOLDER, results_folder, run="responses")
    doc = read_scored("result1.xml", results_folder / "processed")
    assert get_score_for_item(doc, "ITM-72757", "SCORE") == "1"
    assert get_score_for_test(doc, "TST-RW_E7_4ITM", "SCORE") is None


def test_leaves_the_results_it_read_alone(results_folder: Path) -> None:
    before = (results_folder / "result1.xml").read_bytes()
    score_package(RW_FOLDER, results_folder)
    assert (results_folder / "result1.xml").read_bytes() == before


# ---- qti-score ----


def test_cli_scores_a_package_and_says_where_the_results_went(
    work: Path, results_folder: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    zip_path = work / "package.zip"
    zip_path.write_bytes(zip_package())

    assert main([str(zip_path), str(results_folder)]) == 0

    assert "Scored 2 assessment result(s) with 4 item(s)" in capsys.readouterr().out
    expect_fully_scored(read_scored("result1.xml", results_folder / "processed"))


def test_cli_shows_the_usage_on_help(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["--help"]) == 0
    assert "Usage: qti-score" in capsys.readouterr().out


def test_cli_exits_with_2_on_wrong_arguments(
    results_folder: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main([str(RW_FOLDER)]) == 2
    assert main([str(RW_FOLDER), str(results_folder), "--responses-only", "--outcomes-only"]) == 2
    assert main(["--nope"]) == 2
    assert "Usage: qti-score" in capsys.readouterr().err


def test_cli_exits_with_1_when_the_package_cannot_be_read(
    work: Path, results_folder: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main([str(work / "missing.zip"), str(results_folder)]) == 1
    assert "error:" in capsys.readouterr().err


def test_cli_takes_options_after_the_positionals_and_writes_to_out(
    work: Path, results_folder: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    out = work / "out"
    assert main([str(RW_FOLDER), "-o", str(out), str(results_folder), "--quiet"]) == 0
    assert capsys.readouterr().out == ""
    expect_fully_scored(read_scored("result1.xml", out))


def test_the_console_script_exits_with_the_code_of_main(results_folder: Path) -> None:
    completed = subprocess.run(
        [sys.executable, "-m", "qti_scoring_engine.cli", str(RW_FOLDER)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert completed.returncode == 2
    assert "Usage: qti-score" in completed.stderr
