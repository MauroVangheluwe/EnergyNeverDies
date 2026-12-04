"""Copy the static website for Pages, without Git or local editor files."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "_site"


def prepare():
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    OUTPUT.mkdir()
    for source in ROOT.iterdir():
        if source.is_file() and source.suffix in {".html", ".css", ".js", ".mjs"}:
            shutil.copy2(source, OUTPUT / source.name)
    for name in ("assets", "tests", "experience", "research-summary", "submission-backup"):
        shutil.copytree(
            ROOT / name, OUTPUT / name,
            ignore=shutil.ignore_patterns(".DS_Store", "._*", "node_modules", "__pycache__", ".env", ".env.*"),
        )
    for name in ("FINAL-EXPERIENCE-STATUS.md", "V2-STATUS.md", "TECHNICAL-TESTS-STATUS.md"):
        shutil.copy2(ROOT / name, OUTPUT / name)
    (OUTPUT / ".nojekyll").touch()
    assert (OUTPUT / "index.html").is_file(), "Dashboard ontbreekt"
    print(f"Website klaar: {sum(p.is_file() for p in OUTPUT.rglob('*'))} bestanden in {OUTPUT.name}/")


if __name__ == "__main__":
    prepare()
