"""Tests for scripts/check_concept_visuals.py."""
from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "check_concept_visuals.py"
_spec = importlib.util.spec_from_file_location("check_concept_visuals", SCRIPT)
assert _spec and _spec.loader
checker = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = checker  # dataclasses look up their defining module here
_spec.loader.exec_module(checker)

GOOD_SVG = '<svg width="960" height="540" viewBox="0 0 960 540" xmlns="http://www.w3.org/2000/svg"></svg>'
GOOD_ALT = "A stack of plates where push adds to the top and pop removes from the top."


def entry(key: str, src: str, alt: str = GOOD_ALT, caption: str | None = "Visual: LIFO order.") -> str:
    lines = [f'  "{key}": {{', f'    src: "{src}",', f'    alt: "{alt}",']
    if caption is not None:
        lines.append(f'    caption: "{caption}",')
    lines.append("  },")
    return "\n".join(lines)


def make_repo(tmp_path: Path, entries: list[str], svgs: dict[str, str], terms: dict[str, str]) -> Path:
    registry = tmp_path / checker.REGISTRY_PATH
    registry.parent.mkdir(parents=True)
    registry.write_text(
        'import x from "y"\n\nconst conceptVisuals: Record<string, ConceptVisualMeta> = {\n'
        + "\n".join(entries)
        + "\n}\n\nexport function getConceptVisual() {}\n",
        encoding="utf-8",
    )
    concepts = tmp_path / checker.CONCEPTS_DIR
    concepts.mkdir(parents=True)
    for name, body in svgs.items():
        (concepts / name).write_text(body, encoding="utf-8")
    term_dir = tmp_path / checker.TERMS_DIR
    term_dir.mkdir(parents=True)
    for slug, name in terms.items():
        (term_dir / f"{slug}.md").write_text(f"---\nname: {name}\n---\n\nBody.\n", encoding="utf-8")
    return tmp_path


def test_clean_repo_passes(tmp_path: Path) -> None:
    root = make_repo(
        tmp_path,
        [entry("stack", "/concepts/stack.svg")],
        {"stack.svg": GOOD_SVG},
        {"stack": "Stack", "queue": "Queue"},
    )
    report = checker.validate(root)
    assert report.errors == []
    assert report.warnings == []
    assert report.missing_terms == ["queue"]


def test_missing_svg_and_unknown_term_are_errors(tmp_path: Path) -> None:
    root = make_repo(tmp_path, [entry("ghost", "/concepts/ghost.svg")], {}, {})
    errors = checker.validate(root).errors
    assert any("no term file" in e for e in errors)
    assert any("has no file" in e for e in errors)


def test_bad_src_path_is_error(tmp_path: Path) -> None:
    root = make_repo(tmp_path, [entry("stack", "/img/stack.png")], {}, {"stack": "Stack"})
    assert any("is not /concepts/<slug>.svg" in e for e in checker.validate(root).errors)


@pytest.mark.parametrize("alt", ["", "Too short", "Stack diagram"])
def test_weak_alt_text_is_error(tmp_path: Path, alt: str) -> None:
    root = make_repo(
        tmp_path, [entry("stack", "/concepts/stack.svg", alt=alt)], {"stack.svg": GOOD_SVG}, {"stack": "Stack"}
    )
    assert any("alt" in e for e in checker.validate(root).errors)


def test_alt_that_only_repeats_long_term_name_is_error(tmp_path: Path) -> None:
    name = "Comparable versus Comparator Interfaces"
    root = make_repo(
        tmp_path,
        [entry("cmp", "/concepts/cmp.svg", alt=f"Diagram of {name}")],
        {"cmp.svg": GOOD_SVG},
        {"cmp": name},
    )
    assert any("only repeats the term name" in e for e in checker.validate(root).errors)


def test_duplicate_key_is_error(tmp_path: Path) -> None:
    root = make_repo(
        tmp_path,
        [entry("stack", "/concepts/stack.svg"), entry("stack", "/concepts/stack.svg")],
        {"stack.svg": GOOD_SVG},
        {"stack": "Stack"},
    )
    assert any("duplicate key" in e for e in checker.validate(root).errors)


def test_unrecognised_line_is_error(tmp_path: Path) -> None:
    broken = entry("stack", "/concepts/stack.svg").replace("    alt:", "    alt: `templated`,\n    alt:")
    root = make_repo(tmp_path, [broken], {"stack.svg": GOOD_SVG}, {"stack": "Stack"})
    assert any("unrecognised registry line" in e for e in checker.validate(root).errors)


def test_malformed_svg_is_error(tmp_path: Path) -> None:
    root = make_repo(
        tmp_path, [entry("stack", "/concepts/stack.svg")], {"stack.svg": "<svg><g></svg>"}, {"stack": "Stack"}
    )
    assert any("not well-formed SVG" in e for e in checker.validate(root).errors)


def test_orphan_svg_wrong_viewbox_and_no_caption_are_warnings(tmp_path: Path) -> None:
    root = make_repo(
        tmp_path,
        [entry("stack", "/concepts/stack.svg", caption=None)],
        {"stack.svg": GOOD_SVG.replace("0 0 960 540", "0 0 800 600"), "orphan.svg": GOOD_SVG},
        {"stack": "Stack"},
    )
    report = checker.validate(root)
    assert report.errors == []
    assert any("orphan.svg" in w and "not referenced" in w for w in report.warnings)
    assert any("viewBox" in w for w in report.warnings)
    assert any("no caption" in w for w in report.warnings)


def test_article_embeds_count_as_references(tmp_path: Path) -> None:
    root = make_repo(tmp_path, [], {"guide.svg": GOOD_SVG}, {})
    articles = tmp_path / checker.ARTICLES_DIR
    articles.mkdir(parents=True)
    (articles / "guide.md").write_text(
        "---\ntitle: Guide\n---\n\n![A guide](/concepts/guide.svg)\n\n![Missing](/concepts/missing.svg)\n",
        encoding="utf-8",
    )
    report = checker.validate(root)
    assert report.warnings == []
    assert any("guide.md:7" in e and "missing.svg" in e for e in report.errors)


def test_article_only_svg_is_validated(tmp_path: Path) -> None:
    root = make_repo(tmp_path, [], {"guide.svg": "<svg><g></svg>"}, {})
    articles = tmp_path / checker.ARTICLES_DIR
    articles.mkdir(parents=True)
    (articles / "guide.md").write_text("![A guide](/concepts/guide.svg)\n", encoding="utf-8")
    assert any("guide.svg" in e and "not well-formed SVG" in e for e in checker.validate(root).errors)


def test_strict_mode_fails_on_warnings(tmp_path: Path) -> None:
    root = make_repo(
        tmp_path, [entry("stack", "/concepts/stack.svg")], {"stack.svg": GOOD_SVG, "orphan.svg": GOOD_SVG}, {"stack": "Stack"}
    )
    assert checker.main(["--root", str(root)]) == 0
    assert checker.main(["--root", str(root), "--strict"]) == 1


def test_real_repository_registry_is_valid() -> None:
    report = checker.validate(checker.REPO_ROOT)
    assert report.errors == [], "\n".join(report.errors)
