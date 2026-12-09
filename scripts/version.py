#!/usr/bin/env python3
"""
The one version of every package in this repository: the NuGet, npm and PyPI packages are
released together, under the same version, by pushing a tag v<version>.

    python3 scripts/version.py                 show the versions; fails when they differ
    python3 scripts/version.py 1.7.0           set every package to 1.7.0
    python3 scripts/version.py --check v1.7.0  fail unless every package is at the tag's version

Only the standard library, so it runs anywhere Python 3.9+ does, CI included.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEMVER = re.compile(r"^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$")

# Every place a package's version is written: file, pattern with the version as group 2.
# Each pattern must match exactly once.
LOCATIONS = [
    ("dotnet/Scoring/ScoringEngine.csproj", r"(<Version>)([^<]+)(</Version>)"),
    ("typescript/package.json", r'(\A\{\s*"name": "[^"]+",\s*"version": ")([^"]+)(")'),
    # the lock file repeats the version at the top and for the root package ""
    ("typescript/package-lock.json", r'(\A\{\s*"name": "[^"]+",\s*"version": ")([^"]+)(")'),
    ("typescript/package-lock.json", r'("packages": \{\s*"": \{\s*"name": "[^"]+",\s*"version": ")([^"]+)(")'),
    ("python/pyproject.toml", r'(\[project\]\nname = "[^"]+"\nversion = ")([^"]+)(")'),
    ("python/uv.lock", r'(\[\[package\]\]\nname = "citolab-qti-scoring-engine"\nversion = ")([^"]+)(")'),
]


def read_versions() -> list[tuple[str, str]]:
    versions = []
    for file, pattern in LOCATIONS:
        text = (ROOT / file).read_text(encoding="utf-8")
        matches = re.findall(pattern, text)
        if len(matches) != 1:
            sys.exit(f"{file}: expected one version, found {len(matches)}")
        versions.append((file, matches[0][1]))
    return versions


def set_version(version: str) -> None:
    if not SEMVER.match(version):
        sys.exit(f"Not a version: {version} (expected e.g. 1.7.0 or 1.7.0-beta.1)")
    for file, pattern in LOCATIONS:
        path = ROOT / file
        # keep a byte order mark and the line endings the file has
        raw = path.read_bytes()
        bom = raw.startswith(b"\xef\xbb\xbf")
        text = raw.decode("utf-8-sig")
        text, count = re.subn(pattern, lambda m: m.group(1) + version + m.group(3), text)
        if count != 1:
            sys.exit(f"{file}: expected one version, found {count}")
        path.write_bytes((b"\xef\xbb\xbf" if bom else b"") + text.encode("utf-8"))
    print(f"Every package is now at {version}.")


def main(argv: list[str]) -> int:
    if not argv:
        versions = read_versions()
        for file, version in versions:
            print(f"{version:12} {file}")
        if len({version for _, version in versions}) != 1:
            print("The packages have different versions: set one with scripts/version.py <version>.")
            return 1
        return 0
    if argv[0] == "--check" and len(argv) == 2:
        expected = argv[1].removeprefix("refs/tags/").removeprefix("v")
        wrong = [(file, version) for file, version in read_versions() if version != expected]
        for file, version in wrong:
            print(f"{file} is at {version}, the tag says {expected}")
        return 1 if wrong else 0
    if len(argv) == 1 and not argv[0].startswith("-"):
        set_version(argv[0].removeprefix("v"))
        return 0
    print(__doc__.strip())
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
