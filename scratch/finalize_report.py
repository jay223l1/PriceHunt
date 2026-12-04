from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import re
import os
from docx import Document
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[1]
DOCX = ROOT / "PriceHunt_Project_Report_2026-27.docx"
TMP = ROOT / "scratch" / "PriceHunt_Project_Report_cleaned.docx"

# Remove template-derived statistics that are no longer valid for this report.
with ZipFile(DOCX, "r") as src, ZipFile(TMP, "w", ZIP_DEFLATED) as dst:
    for info in src.infolist():
        data = src.read(info.filename)
        if info.filename == "docProps/app.xml":
            for tag in ("Pages", "Words", "Characters", "CharactersWithSpaces", "Lines", "Paragraphs", "TotalTime"):
                data = re.sub(rb"<" + tag.encode() + rb">.*?</" + tag.encode() + rb">", b"", data, flags=re.S)
        dst.writestr(info, data)
os.replace(TMP, DOCX)

with ZipFile(DOCX) as zf:
    assert zf.testzip() is None, "DOCX zip integrity failed"
    app = zf.read("docProps/app.xml").decode("utf-8", "ignore")
    stale = [tag for tag in ("Pages", "Words", "Characters", "CharactersWithSpaces", "Lines", "Paragraphs", "TotalTime") if f"<{tag}>" in app]
    assert not stale, f"Stale application properties remain: {stale}"

doc = Document(DOCX)
texts = [p.text for p in doc.paragraphs]
all_text = "\n".join(texts + [cell.text for table in doc.tables for row in table.rows for cell in row.cells])
heading1 = [p.text.strip() for p in doc.paragraphs if p.style.name == "Heading 1"]
chapters = [h for h in heading1 if re.match(r"^[1-5]\.\s", h)]
captions = [p.text.strip() for p in doc.paragraphs if p.style.name == "Caption"]
figures = [c for c in captions if c.startswith("Figure ")]
tables = [c for c in captions if c.startswith("Table ")]
abstract_start = next(i for i, p in enumerate(doc.paragraphs) if p.text.strip() == "Abstract")
abstract_end = next(i for i, p in enumerate(doc.paragraphs) if p.text.strip() == "Table of Contents")
abstract_text = "\n".join(p.text for p in doc.paragraphs[abstract_start + 1:abstract_end])

assert [int(re.match(r"^([1-5])\.", h).group(1)) for h in chapters] == [1, 2, 3, 4, 5], chapters
assert len(figures) == 13, f"Expected 13 figure captions (6 diagrams + 7 screenshots), got {len(figures)}"
assert len(tables) == 10, f"Expected 10 report table captions, got {len(tables)}"
assert len(doc.inline_shapes) == 15, f"Expected 15 embedded figures, got {len(doc.inline_shapes)}"
assert len(doc.sections) == 2, f"Expected 2 template sections, got {len(doc.sections)}"
assert len(abstract_text.split()) >= 150, f"Abstract is empty or too short: {len(abstract_text.split())} words"
assert all(term in abstract_text for term in ("PriceHunt", "Amazon", "Flipkart", "Playwright", "MongoDB", "generated price-history estimates")), "Abstract is missing project-specific content"
for sec in doc.sections:
    assert round(sec.page_width.inches, 2) == 8.5 and round(sec.page_height.inches, 2) == 11.0
    assert all(round(m.inches, 2) == 1.0 for m in (sec.top_margin, sec.bottom_margin, sec.left_margin, sec.right_margin))

for bad in ("[1]–[8]", "[1]–[6]", "another retailer result", "[1], [2]", "[9], [10]", "[8], [10]"):
    assert bad not in all_text, f"Unfixed content found: {bad}"
assert not re.search(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", all_text, re.I), "Email address remains in report text"
assert not re.search(r"a49f3a1d|jaypatel2231|9327122814|AIRP0000001", all_text, re.I), "Screenshot/account personal data remains"
assert not re.search(r"\b(?:TODO|TBD|PLACEHOLDER|INSERT NAME|STUDENT NAME)\b", all_text, re.I), "Unfilled template placeholder remains"

# Verify every internal hyperlink points to a bookmark present in the package.
anchors = set()
for el in doc.element.iter(qn("w:bookmarkStart")):
    anchors.add(el.get(qn("w:name")))
hrefs = []
for el in doc.element.iter(qn("w:hyperlink")):
    anchor = el.get(qn("w:anchor"))
    if anchor:
        hrefs.append(anchor)
broken = sorted({a for a in hrefs if a not in anchors})
assert not broken, f"Broken internal anchors: {broken}"

# Body citation coverage, using the required comma-separated IEEE form.
ref_idx = next(i for i, p in enumerate(doc.paragraphs) if p.text.strip() == "REFERENCES" and p.style.name == "Heading 1")
body = "\n".join(p.text for p in doc.paragraphs[:ref_idx])
cited = sorted({int(n) for group in re.findall(r"\[([0-9]+(?:,[0-9]+)*)\]", body) for n in group.split(",")})
assert cited == list(range(1, 11)), f"Unexpected citation coverage: {cited}"

print(f"DOCX: {DOCX}")
print(f"Bytes: {DOCX.stat().st_size}; SHA-256: {hashlib.sha256(DOCX.read_bytes()).hexdigest()}")
print(f"Sections: {len(doc.sections)}; Heading 1 chapters: {chapters}")
print(f"Figure captions: {len(figures)}; table captions: {len(tables)}; embedded figures: {len(doc.inline_shapes)}")
print(f"Abstract: {len(abstract_text.split())} words")
print(f"Internal links: {len(hrefs)}; broken anchors: {len(broken)}; cited references: {cited}")
print("Metadata, page setup, placeholders, and screenshot PII: clear")
