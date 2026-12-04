"""The product is English only (CLAUDE.md): no Hinglish words in code, UI text or messages."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HINGLISH = re.compile(r"udhaar|baaki|khata|namaste|chhod", re.I)
SCAN = [(ROOT / "backend" / "app", ("*.py",)), (ROOT / "frontend" / "src", ("*.ts", "*.tsx"))]


def test_no_hinglish_in_product():
    hits = []
    for base, patterns in SCAN:
        for pattern in patterns:
            for path in base.rglob(pattern):
                if "__pycache__" in path.parts:
                    continue
                for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
                    if HINGLISH.search(line):
                        hits.append(f"{path.relative_to(ROOT)}:{n}: {line.strip()[:100]}")
    assert not hits, "Hinglish in the product:\n" + "\n".join(hits)
