#!/usr/bin/env python3
"""Validate the concept-visual registry against the SVG assets and term files.

Checks the ``conceptVisuals`` map in ``frontend/src/components/ConceptVisual.tsx``:

Errors (exit code 1):
  - a registry line the parser does not understand
  - a duplicate registry key
  - an entry missing ``src`` or ``alt``
  - ``src`` not of the form ``/concepts/<file>.svg``, or the file does not exist
  - an SVG that is not well-formed XML
  - ``alt`` text that is too short or only repeats the term name
  - a registry key with no matching ``content/terms/<key>.md``
  - an article in ``content/articles`` that embeds a ``/concepts/*.svg`` that does not exist

Warnings (exit code 1 only with ``--strict``):
  - an SVG in ``frontend/public/concepts`` that neither a registry entry nor an article references
  - an SVG whose viewBox is not the house 960x540
  - an entry with no caption

Use ``--list-missing`` to also print terms that have no visual yet.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
REGISTRY_PATH = Path("frontend/src/components/ConceptVisual.tsx")
CONCEPTS_DIR = Path("frontend/public/concepts")
TERMS_DIR = Path("content/terms")
ARTICLES_DIR = Path("content/articles")

EXPECTED_VIEWBOX = "0 0 960 540"
MIN_ALT_LENGTH = 30

REGISTRY_START_RE = re.compile(r"^const conceptVisuals\b.*=\s*\{\s*$")
REGISTRY_END_RE = re.compile(r"^\}\s*$")
ENTRY_START_RE = re.compile(r'^\s*(?:"(?P<quoted>[^"]+)"|(?P<bare>[A-Za-z0-9_]+))\s*:\s*\{\s*$')
FIELD_RE = re.compile(r'^\s*(?P<name>src|alt|caption|note)\s*:\s*(?P<value>"(?:[^"\\]|\\.)*")\s*,?\s*$')
ENTRY_END_RE = re.compile(r"^\s*\},?\s*$")
SRC_RE = re.compile(r"^/concepts/(?P<file>[a-z0-9]+(?:-[a-z0-9]+)*\.svg)$")
ARTICLE_SVG_RE = re.compile(r"/concepts/(?P<file>[A-Za-z0-9_-]+\.svg)")


@dataclass
class Entry:
    key: str
    line: int
    fields: dict[str, str] = field(default_factory=dict)


@dataclass
class Report:
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    entries: list[Entry] = field(default_factory=list)
    missing_terms: list[str] = field(default_factory=list)


def parse_registry(text: str, report: Report) -> list[Entry]:
    """Parse the conceptVisuals object literal, recording anything unexpected as an error."""
    lines = text.splitlines()
    start = next((i for i, line in enumerate(lines) if REGISTRY_START_RE.match(line)), None)
    if start is None:
        report.errors.append(f"{REGISTRY_PATH}: could not find `const conceptVisuals = {{`")
        return []

    entries: list[Entry] = []
    current: Entry | None = None
    for index in range(start + 1, len(lines)):
        line = lines[index]
        lineno = index + 1
        if not line.strip():
            continue
        if current is None:
            if REGISTRY_END_RE.match(line):
                return entries
            match = ENTRY_START_RE.match(line)
            if match:
                current = Entry(key=match.group("quoted") or match.group("bare"), line=lineno)
                continue
        else:
            if ENTRY_END_RE.match(line):
                entries.append(current)
                current = None
                continue
            match = FIELD_RE.match(line)
            if match:
                name = match.group("name")
                if name in current.fields:
                    report.errors.append(f"{REGISTRY_PATH}:{lineno}: `{current.key}` sets `{name}` twice")
                # JSON and TS double-quoted strings share escape syntax for the cases used here.
                current.fields[name] = json.loads(match.group("value"))
                continue
        report.errors.append(f"{REGISTRY_PATH}:{lineno}: unrecognised registry line: {line.strip()}")

    report.errors.append(f"{REGISTRY_PATH}: registry object is never closed")
    return entries


def term_name(term_path: Path) -> str | None:
    """Read the `name:` value from a term file's frontmatter without a YAML dependency."""
    for line in term_path.read_text(encoding="utf-8").splitlines()[1:]:
        if line.strip() == "---":
            break
        if line.startswith("name:"):
            return line.split(":", 1)[1].strip().strip("\"'")
    return None


def check_svg(path: Path, report: Report) -> None:
    try:
        root = ET.parse(path).getroot()
    except ET.ParseError as exc:
        report.errors.append(f"{path.as_posix()}: not well-formed SVG ({exc})")
        return
    viewbox = " ".join((root.get("viewBox") or "").split())
    if viewbox != EXPECTED_VIEWBOX:
        report.warnings.append(
            f"{path.as_posix()}: viewBox is {viewbox or 'missing'!s}, expected {EXPECTED_VIEWBOX}"
        )


def validate(root: Path) -> Report:
    report = Report()
    registry = root / REGISTRY_PATH
    concepts_dir = root / CONCEPTS_DIR
    terms_dir = root / TERMS_DIR

    if not registry.is_file():
        report.errors.append(f"{REGISTRY_PATH}: file not found")
        return report

    entries = parse_registry(registry.read_text(encoding="utf-8"), report)
    report.entries = entries

    seen: dict[str, int] = {}
    referenced: set[str] = set()
    for entry in entries:
        where = f"{REGISTRY_PATH}:{entry.line} `{entry.key}`"
        if entry.key in seen:
            report.errors.append(f"{where}: duplicate key (first defined on line {seen[entry.key]})")
            continue
        seen[entry.key] = entry.line

        term_path = terms_dir / f"{entry.key}.md"
        if not term_path.is_file():
            report.errors.append(f"{where}: no term file {TERMS_DIR.as_posix()}/{entry.key}.md")

        src = entry.fields.get("src")
        if src is None:
            report.errors.append(f"{where}: missing `src`")
        else:
            match = SRC_RE.match(src)
            if not match:
                report.errors.append(f"{where}: src {src!r} is not /concepts/<slug>.svg")
            else:
                referenced.add(match.group("file"))
                if not (concepts_dir / match.group("file")).is_file():
                    report.errors.append(f"{where}: src {src} has no file in {CONCEPTS_DIR.as_posix()}")

        alt = (entry.fields.get("alt") or "").strip()
        if not alt:
            report.errors.append(f"{where}: missing `alt`")
        elif len(alt) < MIN_ALT_LENGTH:
            report.errors.append(f"{where}: alt text is {len(alt)} chars; describe the diagram (min {MIN_ALT_LENGTH})")
        elif term_path.is_file():
            name = term_name(term_path)
            normalised = alt.lower().rstrip(".")
            if name and normalised in {name.lower(), f"{name.lower()} diagram", f"diagram of {name.lower()}"}:
                report.errors.append(f"{where}: alt text only repeats the term name")

        if not (entry.fields.get("caption") or "").strip():
            report.warnings.append(f"{where}: no caption")

    articles_dir = root / ARTICLES_DIR
    if articles_dir.is_dir():
        for article in sorted(articles_dir.glob("*.md")):
            text = article.read_text(encoding="utf-8")
            for match in ARTICLE_SVG_RE.finditer(text):
                name = match.group("file")
                referenced.add(name)
                if not (concepts_dir / name).is_file():
                    lineno = text.count("\n", 0, match.start()) + 1
                    report.errors.append(
                        f"{article.relative_to(root).as_posix()}:{lineno}: embeds /concepts/{name}, which does not exist"
                    )

    # Check every asset once, however it is referenced (registry, article, or not at all).
    if concepts_dir.is_dir():
        for svg in sorted(concepts_dir.glob("*.svg")):
            check_svg(svg, report)
            if svg.name not in referenced:
                report.warnings.append(f"{svg.relative_to(root).as_posix()}: not referenced by the registry or any article")

    if terms_dir.is_dir():
        report.missing_terms = sorted(p.stem for p in terms_dir.glob("*.md") if p.stem not in seen)

    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--root", type=Path, default=REPO_ROOT, help="Repository root (default: this repo)")
    parser.add_argument("--strict", action="store_true", help="Treat warnings as errors")
    parser.add_argument("--list-missing", action="store_true", help="List terms that have no visual yet")
    args = parser.parse_args(argv)

    report = validate(args.root.resolve())

    for message in report.errors:
        print(f"ERROR   {message}")
    for message in report.warnings:
        print(f"WARNING {message}")
    if args.list_missing and report.missing_terms:
        print(f"\nTerms without a visual ({len(report.missing_terms)}):")
        for slug in report.missing_terms:
            print(f"  {slug}")

    total_terms = len(report.entries) + len(report.missing_terms)
    print(
        f"\n{len(report.entries)} registry entries, {len(report.missing_terms)} of {total_terms} terms without a visual; "
        f"{len(report.errors)} error(s), {len(report.warnings)} warning(s)"
    )
    failed = bool(report.errors) or (args.strict and bool(report.warnings))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
