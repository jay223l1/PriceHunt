from pathlib import Path
from docx import Document
from docx.oxml.ns import qn

FILES = [
    Path(r"D:\C++\Project Report Format_2026-27.docx"),
    Path(r"D:\C++\Project_Report_with_Citations.docx"),
    Path(r"C:\Users\jaypa\Downloads\priceMF\PriceHunt_Project_Report_2026-27.docx"),
]

for path in FILES:
    if not path.exists():
        continue
    doc = Document(path)
    print(f"\n=== {path.name} ===")
    for n, sec in enumerate(doc.sections, 1):
        pg = sec._sectPr.find(qn("w:pgNumType"))
        print("SECTION", n, "size", round(sec.page_width.inches, 2), round(sec.page_height.inches, 2), "margins", *(round(x.inches, 2) for x in (sec.top_margin, sec.bottom_margin, sec.left_margin, sec.right_margin)), "different_first", sec.different_first_page_header_footer, "page_type", str(sec.start_type), "pgnum", pg.attrib if pg is not None else None)
        for label, part in (("header", sec.header), ("footer", sec.footer), ("first_footer", sec.first_page_footer)):
            print(label, "text", repr(" | ".join(p.text for p in part.paragraphs)), "fields", sum(1 for _ in part._element.iter(qn("w:fldChar"))), "simple_fields", sum(1 for _ in part._element.iter(qn("w:fldSimple"))))
    print("styles", {n: (doc.styles[n].font.name, doc.styles[n].font.size.pt if doc.styles[n].font.size else None, doc.styles[n].paragraph_format.line_spacing, doc.styles[n].paragraph_format.space_after.pt if doc.styles[n].paragraph_format.space_after else 0) for n in ("Normal", "Body", "Heading 1", "Heading 2", "Caption") if n in [s.name for s in doc.styles]})
    ps = doc.paragraphs
    for marker in ("Table of Contents", "List of Figures", "List of Tables", "Abstract", "1. INTRODUCTION"):
        ix = next((i for i,p in enumerate(ps) if p.text.strip() == marker), None)
        if ix is not None:
            print(f"{marker} at {ix}:")
            for p in ps[ix:ix+6]:
                print(" ", repr(p.text[:160]), "style", p.style.name, "align", p.alignment, "after", p.paragraph_format.space_after.pt if p.paragraph_format.space_after else 0, "line", p.paragraph_format.line_spacing, "pagebreak", bool(p._p.xpath('.//w:br[@w:type="page"]')))
    print("figures", sum(1 for p in ps if p.style.name == "Caption" and p.text.startswith("Figure ")), "tables", sum(1 for p in ps if p.style.name == "Caption" and p.text.startswith("Table ")), "inline", len(doc.inline_shapes))
