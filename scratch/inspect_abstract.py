from pathlib import Path
from docx import Document

files = [
    Path(r"C:\Users\jaypa\Downloads\priceMF\PriceHunt_Project_Report_2026-27.docx"),
    Path(r"D:\C++\Project_Report_with_Citations.docx"),
]
for path in files:
    print(f"\nFILE {path} exists={path.exists()}")
    if not path.exists():
        continue
    doc = Document(path)
    matches = [i for i, p in enumerate(doc.paragraphs) if p.text.strip().lower() == "abstract"]
    print("abstract headings", matches)
    if matches:
        idx = matches[0]
        for j in range(idx, min(len(doc.paragraphs), idx + 12)):
            para = doc.paragraphs[j]
            print(j, repr(para.text), f"[{para.style.name}]")
