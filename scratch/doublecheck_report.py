from pathlib import Path
from zipfile import ZipFile
import re
from docx import Document
from docx.oxml.ns import qn

path = Path(r"C:\Users\jaypa\Downloads\priceMF\PriceHunt_Project_Report_2026-27.docx")
doc = Document(path)
with ZipFile(path) as zf:
    assert zf.testzip() is None

paras = doc.paragraphs
text = "\n".join(p.text for p in paras) + "\n" + "\n".join(c.text for t in doc.tables for row in t.rows for c in row.cells)
bookmarks = {b.get(qn("w:name")) for b in doc.element.iter(qn("w:bookmarkStart"))}
links = []
for p in paras:
    for h in p._p.findall(qn("w:hyperlink")):
        a = h.get(qn("w:anchor"))
        if a:
            links.append(a)
assert len(links) == 64, f"Expected 64 internal links; found {len(links)}"
assert all(a in bookmarks for a in links), "A hyperlink points to a missing bookmark"

fields = []
for fld in doc.element.iter(qn("w:fldSimple")):
    instr = fld.get(qn("w:instr"), "").strip()
    if instr.startswith("PAGEREF "):
        fields.append((instr.split()[1], fld.get(qn("w:dirty"))))
assert len(fields) == 64, f"Expected 64 live page-reference fields; found {len(fields)}"
assert {a for a, _ in fields} == set(links), "Page-reference targets do not match TOC/list links"
assert all(a in bookmarks and dirty == "true" for a, dirty in fields), "A page-reference field is missing a bookmark or update flag"
assert sum(a.startswith("ch") or a == "references" for a, _ in fields) == 6
assert sum(a.startswith("s") for a, _ in fields) == 35
assert sum(a.startswith("fig_") for a, _ in fields) == 13
assert sum(a.startswith("tbl_") for a, _ in fields) == 10

assert doc.styles["Normal"].font.name == "Georgia"
assert doc.styles["Body"].font.name == "Times New Roman" and doc.styles["Body"].font.size.pt == 12
assert doc.styles["Body"].paragraph_format.space_after.pt == 10
assert doc.styles["Heading 1"].font.size.pt == 16 and doc.styles["Heading 2"].font.size.pt == 13
assert doc.styles["Caption"].font.size.pt == 12
for p in paras:
    if p.style.name == "Heading 1" and p.text.strip().startswith(tuple(f"{i}. " for i in range(1,6))):
        assert p.runs and all(r.font.size and r.font.size.pt == 16 for r in p.runs), p.text
    if p.style.name == "Caption" and p.text.startswith(("Figure ", "Table ")):
        assert p.runs and all(r.font.size and r.font.size.pt == 12 for r in p.runs), p.text

figures = [p.text for p in paras if p.style.name == "Caption" and p.text.startswith("Figure ")]
tables = [p.text for p in paras if p.style.name == "Caption" and p.text.startswith("Table ")]
assert len(figures) == 13 and len(tables) == 10 and len(doc.inline_shapes) == 15
assert [x.split(".")[1] for x in figures[:6]] == [f"{i}" for i in range(1,7)]
assert all(any(x.startswith(f"Figure 3.{i}.") for x in figures) for i in range(1,7))
assert all(any(x.startswith(f"Figure 4.{i}.") for x in figures) for i in range(1,8))

for i, sec in enumerate(doc.sections):
    footer_fields = [f.get(qn("w:instr"), "").strip() for f in sec.footer._element.iter(qn("w:fldSimple"))]
    assert "PAGE" in footer_fields, f"Section {i+1} has no live page-number field"
    pgnum = sec._sectPr.find(qn("w:pgNumType"))
    assert pgnum is not None
    if i == 0:
        assert pgnum.get(qn("w:fmt")) == "upperRoman"
    elif i == 1:
        assert pgnum.get(qn("w:start")) == "1"

assert not re.search(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", text, re.I)
assert not re.search(r"a49f3a1d|jaypatel2231|9327122814|AIRP0000001", text, re.I)
assert not re.search(r"\b(?:TODO|TBD|PLACEHOLDER|INSERT NAME|STUDENT NAME)\b", text, re.I)
assert "Online shoppers often need to repeat searches" in text and "Keywords: product price comparison" in text
print(f"PASS: {len(links)} internal links, {len(fields)} live page references, {len(figures)} figures, {len(tables)} tables")
print("PASS: template font sizes/spacing, chapter numbering, Roman/Arabic page numbering, abstract, privacy, DOCX integrity")
print(f"File: {path} ({path.stat().st_size:,} bytes)")
