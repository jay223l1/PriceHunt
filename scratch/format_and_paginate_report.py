from pathlib import Path
from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

DOCX = Path(r"C:\Users\jaypa\Downloads\priceMF\PriceHunt_Project_Report_2026-27.docx")

def set_run_font(run, size):
    run.font.name = "Times New Roman"
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "Times New Roman")
    run.font.size = Pt(size)

def set_hyperlink_font(hyperlink, size, bold=False):
    for run in hyperlink.findall(qn("w:r")):
        rpr = run.find(qn("w:rPr"))
        if rpr is None:
            rpr = OxmlElement("w:rPr")
            run.insert(0, rpr)
        fonts = rpr.find(qn("w:rFonts"))
        if fonts is None:
            fonts = OxmlElement("w:rFonts")
            rpr.insert(0, fonts)
        fonts.set(qn("w:ascii"), "Times New Roman")
        fonts.set(qn("w:hAnsi"), "Times New Roman")
        fonts.set(qn("w:eastAsia"), "Times New Roman")
        sz = rpr.find(qn("w:sz"))
        if sz is None:
            sz = OxmlElement("w:sz")
            rpr.append(sz)
        sz.set(qn("w:val"), str(size * 2))
        if bold:
            b = rpr.find(qn("w:b"))
            if b is None:
                rpr.append(OxmlElement("w:b"))

def add_pageref(paragraph, anchor, size=12):
    for field in paragraph._p.findall(qn("w:fldSimple")):
        if (field.get(qn("w:instr")) or "").strip().startswith(f"PAGEREF {anchor} "):
            return
    paragraph.add_run("\t")
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), f" PAGEREF {anchor} \\h ")
    field.set(qn("w:dirty"), "true")
    run = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    fonts = OxmlElement("w:rFonts")
    fonts.set(qn("w:ascii"), "Times New Roman")
    fonts.set(qn("w:hAnsi"), "Times New Roman")
    rpr.append(fonts)
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), str(size * 2))
    rpr.append(sz)
    run.append(rpr)
    text = OxmlElement("w:t")
    text.text = "1"
    run.append(text)
    field.append(run)
    paragraph._p.append(field)

def set_update_fields(doc):
    settings = doc.settings.element
    update = settings.find(qn("w:updateFields"))
    if update is None:
        update = OxmlElement("w:updateFields")
        settings.append(update)
    update.set(qn("w:val"), "true")

doc = Document(DOCX)

# Align the report styles with the supplied 2026–27 format.
normal = doc.styles["Normal"]
normal.font.name = "Georgia"
normal.font.size = None
normal._element.rPr.rFonts.set(qn("w:eastAsia"), "Georgia")
normal.paragraph_format.space_after = Pt(10)
normal.paragraph_format.line_spacing = 1.15
body = doc.styles["Body"]
body.font.name = "Times New Roman"
body.font.size = Pt(12)
body._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
body.paragraph_format.space_after = Pt(10)
body.paragraph_format.line_spacing = 1.15
for name, size, before in (("Heading 1", 16, 12), ("Heading 2", 13, 2), ("Heading 3", 12, 2)):
    style = doc.styles[name]
    style.font.name = "Times New Roman"
    style.font.size = Pt(size)
    style._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
    style.font.bold = True
    style.paragraph_format.space_before = Pt(before)
    style.paragraph_format.space_after = Pt(0)
    style.paragraph_format.keep_with_next = True
caption_style = doc.styles["Caption"]
caption_style.font.name = "Times New Roman"
caption_style.font.size = Pt(12)
caption_style._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
caption_style.paragraph_format.space_before = Pt(6)
caption_style.paragraph_format.space_after = Pt(6)

# Set heading, body, caption, and abstract paragraph sizes/spacing from the template.
toc_index = next(i for i, p in enumerate(doc.paragraphs) if p.text.strip() == "Table of Contents")
for p in doc.paragraphs[toc_index:]:
    name = p.style.name
    if name == "Heading 1":
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        for run in p.runs:
            set_run_font(run, 16)
    elif name == "Heading 2":
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        for run in p.runs:
            set_run_font(run, 13)
    elif name == "Heading 3":
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        for run in p.runs:
            set_run_font(run, 12)
    elif name == "Caption":
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(6)
        for run in p.runs:
            set_run_font(run, 12)
    elif name in ("Body", "Normal") and p.text.strip():
        current_after = p.paragraph_format.space_after.pt if p.paragraph_format.space_after else None
        if name == "Normal" or current_after in (6, 8):
            p.paragraph_format.space_after = Pt(10)
        p.paragraph_format.line_spacing = 1.15
        for run in p.runs:
            set_run_font(run, 12)

# Add right-aligned live page references to TOC, figure list, and table list entries.
page_ref_count = 0
for p in doc.paragraphs[toc_index:]:
    links = p._p.findall(qn("w:hyperlink"))
    if not links:
        continue
    anchor = links[0].get(qn("w:anchor"))
    if not anchor:
        continue
    if anchor.startswith("ch") or anchor == "references":
        level = 1
        p.style = "toc 1"
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.0
        set_hyperlink_font(links[0], 12, bold=True)
        add_pageref(p, anchor, 12)
    elif anchor.startswith("s"):
        level = 2
        p.style = "toc 2"
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.0
        set_hyperlink_font(links[0], 12)
        add_pageref(p, anchor, 12)
    elif anchor.startswith("fig_") or anchor.startswith("tbl_"):
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.line_spacing = 1.0
        p.paragraph_format.tab_stops.add_tab_stop(Inches(6.49), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
        set_hyperlink_font(links[0], 12)
        add_pageref(p, anchor, 12)
    else:
        continue
    page_ref_count += 1

# Match the report's added table text to the format's 12 pt table text.
for table in doc.tables[4:]:
    for row in table.rows:
        for cell in row.cells:
            for p in cell.paragraphs:
                for run in p.runs:
                    set_run_font(run, 12)

set_update_fields(doc)
doc.save(DOCX)
print(f"Saved: {DOCX}")
print(f"Live page references added/confirmed: {page_ref_count}")
print(f"Tables: {len(doc.tables)}; diagrams and screenshots: {len(doc.inline_shapes)}")
