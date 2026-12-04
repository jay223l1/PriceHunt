from pathlib import Path
import hashlib
import textwrap
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image, ImageDraw, ImageFont


ROOT = Path.cwd()
SCRATCH = ROOT / "scratch"
DIAGRAMS = SCRATCH / "pricehunt_diagrams"
DIAGRAMS.mkdir(parents=True, exist_ok=True)
TEMPLATE = Path(r"D:\C++\Project Report Format_2026-27.docx")
OUTPUT = ROOT / "PriceHunt_Project_Report_2026-27.docx"
SCREENSHOTS = Path(r"C:\Users\jaypa\Pictures\Screenshots")
FONT_REG = r"C:\Windows\Fonts\arial.ttf"
FONT_BOLD = r"C:\Windows\Fonts\arialbd.ttf"
FONT_ITALIC = r"C:\Windows\Fonts\ariali.ttf"

NAVY = "17365D"
BLUE = "2F75B5"
PURPLE = "6252E8"
TEAL = "168C87"
PALE = "EAF1F8"
PALE_BLUE = "EAF0FF"
PALE_GREEN = "EAF7F2"
PALE_ORANGE = "FFF3E8"
GRAY = "5F6B7A"
INK = "1F2937"
WHITE = "FFFFFF"


def pil_font(size, bold=False):
    path = FONT_BOLD if bold else FONT_REG
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()


def wrap_lines(draw, text, font, max_width):
    words = str(text).split()
    lines, line = [], ""
    for word in words:
        candidate = word if not line else line + " " + word
        if draw.textbbox((0, 0), candidate, font=font)[2] <= max_width or not line:
            line = candidate
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


def centered_text(draw, box, text, font, fill="#1F2937", padding=18, spacing=8):
    x1, y1, x2, y2 = box
    lines = []
    for para in str(text).split("\n"):
        lines += wrap_lines(draw, para, font, (x2 - x1) - padding * 2) or [""]
    heights = [draw.textbbox((0, 0), line or "Ag", font=font)[3] for line in lines]
    total = sum(heights) + spacing * max(0, len(lines) - 1)
    y = y1 + max(4, (y2 - y1 - total) / 2)
    for line, height in zip(lines, heights):
        width = draw.textbbox((0, 0), line, font=font)[2]
        draw.text((x1 + (x2 - x1 - width) / 2, y), line, font=font, fill=fill)
        y += height + spacing


def box(draw, xy, text, fill="#EAF1F8", outline="#2F75B5", radius=24,
        font=None, text_fill="#1F2937", width=4):
    draw.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)
    centered_text(draw, xy, text, font or pil_font(30, True), text_fill)


def arrow(draw, start, end, color="#52667D", width=6, label=None, label_offset=(0, -28)):
    draw.line([start, end], fill=color, width=width)
    import math
    ang = math.atan2(end[1] - start[1], end[0] - start[0])
    size = 22
    p1 = (end[0], end[1])
    p2 = (end[0] - size * math.cos(ang - 0.45), end[1] - size * math.sin(ang - 0.45))
    p3 = (end[0] - size * math.cos(ang + 0.45), end[1] - size * math.sin(ang + 0.45))
    draw.polygon([p1, p2, p3], fill=color)
    if label:
        font = pil_font(23, True)
        x = (start[0] + end[0]) / 2 + label_offset[0]
        y = (start[1] + end[1]) / 2 + label_offset[1]
        draw.rounded_rectangle((x - 8, y - 3, x + 260, y + 31), radius=8, fill="#FFFFFF")
        draw.text((x, y), label, font=font, fill=color)


def label_box(draw, xy, text, font, fill="#5F6B7A"):
    draw.rounded_rectangle(xy, radius=7, fill="#FFFFFF")
    centered_text(draw, xy, text, font, fill, padding=3, spacing=1)


def diagram_canvas(title, subtitle, size=(1900, 1150)):
    im = Image.new("RGB", size, "white")
    d = ImageDraw.Draw(im)
    d.text((75, 44), title, font=pil_font(43, True), fill=f"#{NAVY}")
    d.text((77, 104), subtitle, font=pil_font(25), fill=f"#{GRAY}")
    d.line((75, 155, size[0] - 75, 155), fill=f"#{PALE}", width=4)
    return im, d


def draw_architecture():
    im, d = diagram_canvas(
        "PriceHunt system architecture",
        "React user interface, Express API, retailer automation, and MongoDB-backed tracking",
        (1900, 1120),
    )
    box(d, (125, 235, 550, 425), "User\nDesktop or mobile browser", "#EAF0FF", f"#{PURPLE}")
    box(d, (700, 205, 1190, 465), "Frontend\nReact 19\nVite development/build", "#F3F0FF", f"#{PURPLE}")
    box(d, (1350, 205, 1775, 465), "REST API\nExpress on Node.js\nJSON over HTTP", "#EAF1F8", f"#{BLUE}")
    arrow(d, (550, 325), (700, 325), f"#{PURPLE}")
    centered_text(d, (550, 284, 700, 322), "User actions", pil_font(18, True), f"#{PURPLE}", 4, 2)
    arrow(d, (1190, 325), (1350, 325), f"#{BLUE}")
    centered_text(d, (1190, 284, 1350, 322), "API requests", pil_font(18, True), f"#{BLUE}", 4, 2)

    box(d, (700, 575, 1190, 835), "Domain services\nSearch and filtering\nHistory and deal analysis\nAuthentication and alerts", "#F1F7FB", f"#{TEAL}", font=pil_font(26, True))
    arrow(d, (1562, 465), (1190, 575), f"#{BLUE}")
    centered_text(d, (1190, 480, 1350, 555), "Route\nhandling", pil_font(18, True), f"#{BLUE}", 5, 2)
    box(d, (1350, 575, 1775, 835), "MongoDB\nUsers\nProducts\nPriceHistory\nPriceAlerts\nDeals", "#EAF7F2", f"#{TEAL}", font=pil_font(27, True))
    arrow(d, (1190, 680), (1350, 680), f"#{TEAL}")
    centered_text(d, (1190, 635, 1350, 675), "Read / write", pil_font(17, True), f"#{TEAL}", 3, 2)
    box(d, (125, 635, 550, 810), "Retailer sites\nAmazon and Flipkart", "#FFF3E8", "#E28A36", font=pil_font(27, True))
    arrow(d, (700, 680), (550, 680), "#E28A36")
    arrow(d, (550, 760), (700, 760), "#E28A36")
    centered_text(d, (550, 625, 700, 675), "Search /\nlisting data", pil_font(17, True), "#C46D20", 3, 1)
    box(d, (700, 890, 1190, 1035), "SMTP email service\nAlert notifications", "#F6F4FF", f"#{PURPLE}", font=pil_font(26, True))
    arrow(d, (945, 835), (945, 890), f"#{PURPLE}")
    centered_text(d, (965, 838, 1175, 885), "Triggered alert email", pil_font(17, True), f"#{PURPLE}", 3, 2)
    im.save(DIAGRAMS / "architecture.png")


def draw_actor(draw, x, y, label):
    draw.ellipse((x - 25, y, x + 25, y + 50), outline=f"#{NAVY}", width=5)
    draw.line((x, y + 50, x, y + 125), fill=f"#{NAVY}", width=5)
    draw.line((x - 48, y + 76, x + 48, y + 76), fill=f"#{NAVY}", width=5)
    draw.line((x, y + 125, x - 42, y + 185), fill=f"#{NAVY}", width=5)
    draw.line((x, y + 125, x + 42, y + 185), fill=f"#{NAVY}", width=5)
    font = pil_font(27, True)
    w = draw.textbbox((0, 0), label, font=font)[2]
    draw.text((x - w / 2, y + 198), label, font=font, fill=f"#{NAVY}")


def draw_usecase():
    im, d = diagram_canvas(
        "UML use-case model",
        "Core interactions for public visitors and signed-in PriceHunt users",
        (1900, 1190),
    )
    d.rounded_rectangle((390, 220, 1490, 1110), radius=28, outline=f"#{BLUE}", width=5, fill="#FBFCFE")
    d.text((435, 238), "PriceHunt application", font=pil_font(27, True), fill=f"#{BLUE}")
    draw_actor(d, 165, 555, "Visitor / Hunter")
    draw_actor(d, 1690, 270, "Retailer sites")
    draw_actor(d, 1690, 745, "SMTP service")
    usecases = [
        ((625, 285, 1325, 365), "Register / sign in"),
        ((625, 380, 1325, 460), "Search and refresh products"),
        ((625, 475, 1325, 555), "Filter and sort results"),
        ((625, 570, 1325, 650), "Compare exact specifications"),
        ((625, 665, 1325, 745), "View product details and price history"),
        ((625, 760, 1325, 840), "Browse deal signals"),
        ((625, 855, 1325, 935), "Create and manage price alerts"),
        ((625, 950, 1325, 1030), "Open retailer listing"),
    ]
    bus_x = 535
    d.line((bus_x, 325, bus_x, 990), fill="#8290A3", width=4)
    d.line((220, 655, bus_x, 655), fill="#8290A3", width=4)
    for xy, label in usecases:
        d.ellipse(xy, fill="#F3F0FF", outline=f"#{PURPLE}", width=4)
        centered_text(d, xy, label, pil_font(29, True), f"#{INK}", 12, 3)
        cy = (xy[1] + xy[3]) // 2
        d.line((bus_x, cy, xy[0], cy), fill="#8290A3", width=3)
    d.line((1645, 410, 1325, 420), fill="#E28A36", width=4)
    d.line((1325, 895, 1645, 875), fill=f"#{PURPLE}", width=4)
    im.save(DIAGRAMS / "use_case.png")


def draw_context_dfd():
    im, d = diagram_canvas(
        "Context-level data flow diagram",
        "PriceHunt receives a product query and returns retailer, history, deal, and alert information",
        (1900, 1050),
    )
    box(d, (700, 390, 1200, 660), "0\nPriceHunt\nPrice comparison and tracking system", "#EAF0FF", f"#{PURPLE}", font=pil_font(31, True))
    box(d, (100, 420, 475, 620), "Customer\nVisitor or Hunter", "#EAF1F8", f"#{BLUE}")
    box(d, (1425, 300, 1790, 500), "Retailer sites\nAmazon and Flipkart", "#FFF3E8", "#E28A36", font=pil_font(27, True))
    box(d, (1425, 735, 1790, 900), "SMTP provider\nEmail delivery", "#F3F0FF", f"#{PURPLE}", font=pil_font(27, True))
    arrow(d, (475, 475), (700, 475), f"#{BLUE}")
    arrow(d, (700, 570), (475, 570), f"#{TEAL}")
    label_box(d, (475, 425, 700, 465), "Query and account actions", pil_font(18, True), f"#{BLUE}")
    label_box(d, (475, 585, 700, 625), "Results and history", pil_font(18, True), f"#{TEAL}")
    arrow(d, (1200, 450), (1425, 350), "#E28A36")
    arrow(d, (1425, 435), (1200, 535), "#E28A36")
    label_box(d, (1200, 395, 1425, 430), "Search / refresh request", pil_font(17, True), "#C46D20")
    label_box(d, (1200, 475, 1425, 510), "Listings, prices, URLs", pil_font(17, True), "#C46D20")
    arrow(d, (1200, 610), (1425, 800), f"#{PURPLE}")
    label_box(d, (1200, 675, 1425, 715), "Triggered alert email", pil_font(18, True), f"#{PURPLE}")
    im.save(DIAGRAMS / "context_dfd.png")


def draw_level1_dfd():
    im, d = diagram_canvas(
        "Level-1 data flow diagram",
        "Major processing steps and persistent data used by PriceHunt",
        (2000, 1230),
    )
    box(d, (70, 475, 330, 625), "Customer", "#EAF1F8", f"#{BLUE}")
    procs = [
        (440, 245, 730, 415, "1.0\nSearch and\nfilter"),
        (840, 245, 1130, 415, "2.0\nCompare and\nshow details"),
        (1240, 245, 1530, 415, "3.0\nRecord history"),
        (840, 675, 1130, 845, "4.0\nManage accounts\nand alerts"),
        (1240, 675, 1530, 845, "5.0\nAnalyze deals and\nsend alerts"),
    ]
    for x1, y1, x2, y2, label in procs:
        box(d, (x1, y1, x2, y2), label, "#F3F0FF", f"#{PURPLE}", font=pil_font(29, True))
    stores = [
        (1620, 210, 1920, 350, "D1\nProduct cache"),
        (1620, 405, 1920, 545, "D2\nPrice history"),
        (1620, 600, 1920, 740, "D3\nUsers and alerts"),
        (1620, 795, 1920, 935, "D4\nDeal signals"),
    ]
    for x1, y1, x2, y2, label in stores:
        d.rectangle((x1, y1, x2, y2), outline=f"#{TEAL}", width=4, fill="#EAF7F2")
        d.line((x1 + 18, y1, x1 + 18, y2), fill=f"#{TEAL}", width=3)
        centered_text(d, (x1 + 20, y1, x2, y2), label, pil_font(26, True), f"#{INK}")
    box(d, (440, 930, 730, 1080), "Amazon and\nFlipkart", "#FFF3E8", "#E28A36", font=pil_font(24, True))
    box(d, (840, 930, 1130, 1080), "SMTP email\nprovider", "#F3F0FF", f"#{PURPLE}", font=pil_font(24, True))
    arrow(d, (330, 520), (440, 330), f"#{BLUE}")
    centered_text(d, (330, 405, 440, 460), "Query", pil_font(20, True), f"#{BLUE}", 2, 2)
    arrow(d, (730, 330), (840, 330), f"#{BLUE}")
    arrow(d, (1130, 330), (1240, 330), f"#{BLUE}")
    arrow(d, (1530, 285), (1620, 280), f"#{TEAL}")
    arrow(d, (1530, 370), (1620, 465), f"#{TEAL}")
    arrow(d, (1390, 415), (1390, 675), f"#{TEAL}")
    arrow(d, (1530, 740), (1620, 670), f"#{TEAL}")
    arrow(d, (1530, 800), (1620, 860), f"#{TEAL}")
    arrow(d, (1130, 760), (1240, 760), f"#{PURPLE}")
    arrow(d, (985, 845), (985, 930), f"#{PURPLE}")
    arrow(d, (585, 415), (585, 930), "#E28A36")
    arrow(d, (620, 930), (620, 415), "#E28A36")
    arrow(d, (330, 595), (840, 760), f"#{BLUE}")
    im.save(DIAGRAMS / "level1_dfd.png")


def entity(draw, xy, name, lines, fill="#F8FAFC"):
    x1, y1, x2, y2 = xy
    draw.rounded_rectangle(xy, radius=18, fill=fill, outline=f"#{BLUE}", width=4)
    draw.rounded_rectangle((x1, y1, x2, y1 + 60), radius=18, fill=f"#{BLUE}", outline=f"#{BLUE}", width=2)
    draw.rectangle((x1, y1 + 38, x2, y1 + 60), fill=f"#{BLUE}")
    centered_text(draw, (x1 + 5, y1 + 3, x2 - 5, y1 + 58), name, pil_font(28, True), "#FFFFFF", 8, 2)
    y = y1 + 78
    font = pil_font(25)
    for line in lines:
        draw.text((x1 + 18, y), line, font=font, fill=f"#{INK}")
        y += 34


def draw_erd():
    im, d = diagram_canvas(
        "Entity–relationship and document model",
        "MongoDB collections represented by the Mongoose models in the supplied source",
        (1900, 1170),
    )
    entity(d, (90, 260, 490, 590), "User", ["_id (PK)", "name", "email (unique)", "password hash", "createdAt"], "#F8FAFC")
    entity(d, (735, 210, 1165, 560), "Product", ["_id (PK)", "title, price", "originalPrice, discount", "rating, reviewsCount", "image, url, website", "searchQuery, lastUpdated"], "#F8FAFC")
    entity(d, (1390, 210, 1800, 525), "PriceHistory", ["_id (PK)", "productUrl", "title, website", "price, date", "index: URL + date"], "#F8FAFC")
    entity(d, (735, 675, 1165, 1060), "PriceAlert", ["_id (PK)", "userId (ref User)", "userEmail, productTitle", "productUrl, website", "targetPrice, currentPrice", "isActive, triggeredAt", "emailSent, createdAt"], "#F8FAFC")
    entity(d, (1390, 675, 1800, 1060), "Deal", ["_id (PK)", "productUrl (unique)", "title, website", "current/previous price", "average / low / high", "dealType, dealScore", "detectedAt, sparkline"], "#F8FAFC")
    arrow(d, (490, 420), (735, 825), f"#{TEAL}")
    label_box(d, (485, 590, 725, 635), "1 user : many alerts\n(userId reference)", pil_font(17, True), f"#{TEAL}")
    arrow(d, (1165, 360), (1390, 360), "#8290A3", width=4)
    label_box(d, (1165, 305, 1390, 345), "Shared URL key", pil_font(17, True), f"#{GRAY}")
    arrow(d, (1165, 495), (1400, 760), "#8290A3", width=4)
    label_box(d, (1165, 530, 1390, 570), "productUrl key\n(no DB reference)", pil_font(17, True), f"#{GRAY}")
    arrow(d, (1165, 875), (1390, 875), "#8290A3", width=4)
    label_box(d, (1165, 820, 1390, 860), "Same listing URL", pil_font(17, True), f"#{GRAY}")
    d.text((95, 1080), "PK = MongoDB document identifier. Product-to-history and product-to-deal association uses the retailer listing URL.", font=pil_font(20), fill=f"#{GRAY}")
    im.save(DIAGRAMS / "erd.png")


def flow_panel(draw, x1, x2, title, steps, color):
    draw.rounded_rectangle((x1, 205, x2, 1275), radius=24, fill="#FBFCFE", outline=color, width=4)
    centered_text(draw, (x1 + 15, 225, x2 - 15, 290), title, pil_font(27, True), color)
    top, gap, h = 315, 25, 105
    for i, step in enumerate(steps):
        y = top + i * (h + gap)
        box(draw, (x1 + 50, y, x2 - 50, y + h), step, "#F4F6FA", color, font=pil_font(25, True), width=3)
        if i < len(steps) - 1:
            arrow(draw, ((x1 + x2) // 2, y + h), ((x1 + x2) // 2, y + h + gap - 4), color, width=4)


def draw_activity():
    im, d = diagram_canvas(
        "Activity diagrams for key workflows",
        "Search and comparison workflow, followed by target-price alert monitoring",
        (1900, 1350),
    )
    flow_panel(d, 75, 925, "Product search and comparison", [
        "Enter a product name or model",
        "Validate the query and request results",
        "Use fresh cache or search both retailers",
        "Filter irrelevant and outlier listings",
        "Group results and record price snapshots",
        "Show results; user opens a product",
    ], f"#{BLUE}")
    x1, x2 = 975, 1825
    d.rounded_rectangle((x1, 205, x2, 1275), radius=24, fill="#FBFCFE", outline=f"#{PURPLE}", width=4)
    centered_text(d, (x1 + 15, 225, x2 - 15, 290), "Price-alert lifecycle", pil_font(27, True), f"#{PURPLE}")
    steps = [
        "Signed-in user chooses a target price",
        "Validate and save the alert in MongoDB",
        "Manual check or background sweep gets price",
        "Compare current price with the target",
    ]
    top, h, gap = 315, 88, 20
    for i, step in enumerate(steps):
        y = top + i * (h + gap)
        box(d, (x1 + 50, y, x2 - 50, y + h), step, "#F4F6FA", f"#{PURPLE}", font=pil_font(24, True), width=3)
        if i < len(steps) - 1:
            arrow(d, ((x1 + x2) // 2, y + h), ((x1 + x2) // 2, y + h + gap - 4), f"#{PURPLE}", width=4)
    cy = top + (len(steps) - 1) * (h + gap) + h + 20
    diamond = [(1400, cy - 55), (1510, cy), (1400, cy + 55), (1290, cy)]
    d.polygon(diamond, fill="#F3F0FF", outline=f"#{PURPLE}")
    d.line(diamond + [diamond[0]], fill=f"#{PURPLE}", width=4)
    centered_text(d, (1292, cy - 45, 1508, cy + 45), "Current price\n≤ target?", pil_font(22, True), f"#{INK}", 8, 2)
    left_box = (x1 + 35, cy + 150, 1370, cy + 270)
    right_box = (1430, cy + 150, x2 - 35, cy + 270)
    box(d, left_box, "Yes: send email and mark the alert triggered", "#EAF7F2", f"#{TEAL}", font=pil_font(23, True), width=3)
    box(d, right_box, "No: keep the alert active for another check", "#F4F6FA", f"#{PURPLE}", font=pil_font(23, True), width=3)
    arrow(d, (1290, cy), (1200, cy + 150), f"#{TEAL}", width=4)
    arrow(d, (1510, cy), (1600, cy + 150), f"#{PURPLE}", width=4)
    d.text((1190, cy + 45), "Yes", font=pil_font(20, True), fill=f"#{TEAL}")
    d.text((1585, cy + 45), "No", font=pil_font(20, True), fill=f"#{PURPLE}")
    im.save(DIAGRAMS / "activity.png")


def create_diagrams():
    draw_architecture()
    draw_usecase()
    draw_context_dfd()
    draw_level1_dfd()
    draw_erd()
    draw_activity()


def redact_screenshots():
    result = {}
    names = {
        "search": "Screenshot 2026-12-03 074608.png",
        "history": "Screenshot 2026-12-03 074637.png",
        "compare": "Screenshot 2026-12-03 074724.png",
        "detail": "Screenshot 2026-12-03 074743.png",
        "alert": "Screenshot 2026-12-03 074822.png",
        "deals": "Screenshot 2026-12-03 074912.png",
        "profile": "Screenshot 2026-12-03 074958.png",
    }
    for key, filename in names.items():
        src = SCREENSHOTS / filename
        im = Image.open(src).convert("RGB")
        if key == "alert":
            d = ImageDraw.Draw(im)
            w, h = im.size
            # The email address appears inside the notification banner.
            rect = (int(w * .22), int(h * .497), int(w * .82), int(h * .533))
            d.rounded_rectangle(rect, radius=12, fill="#EEF1FF", outline="#CDD5FF", width=2)
            d.text((rect[0] + 10, rect[1] + 4), "Email redacted", font=pil_font(max(15, w // 42), True), fill="#4C46C8")
        elif key == "profile":
            d = ImageDraw.Draw(im)
            w, h = im.size
            # Mask the signed-in email and account identifier shown in the profile capture.
            d.rectangle((int(w * .25), int(h * .205), int(w * .79), int(h * .25)), fill="#FFFFFF")
            d.text((int(w * .34), int(h * .215)), "Email redacted", font=pil_font(max(15, w // 38), True), fill="#6B7280")
            d.rectangle((int(w * .65), int(h * .39), int(w * .80), int(h * .425)), fill="#F8FAFC")
            d.text((int(w * .665), int(h * .395)), "Hidden", font=pil_font(max(15, w // 42), True), fill="#6B7280")
            d.rectangle((int(w * .47), int(h * .44), int(w * .80), int(h * .485)), fill="#F8FAFC")
            d.text((int(w * .52), int(h * .45)), "Email redacted", font=pil_font(max(15, w // 42), True), fill="#6B7280")
        out = DIAGRAMS / f"screen_{key}.png"
        im.save(out, optimize=True)
        result[key] = out
    return result


def set_run(run, size=12, bold=None, italic=None, color=None, font="Times New Roman"):
    run.font.name = font
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), font)
    run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    if color:
        run.font.color.rgb = RGBColor.from_string(color)


def set_para_text(p, text, size=12, bold=None, italic=None, align=None, style=None, after=None, line_spacing=None):
    if style:
        p.style = style
    p.clear()
    r = p.add_run(text)
    set_run(r, size=size, bold=bold, italic=italic)
    if align is not None:
        p.alignment = align
    if after is not None:
        p.paragraph_format.space_after = Pt(after)
    if line_spacing is not None:
        p.paragraph_format.line_spacing = line_spacing
    return p


def tune_styles(doc):
    # Retain the supplied template's typography and paragraph spacing.
    # Its body is Times New Roman 12 pt with 1.15 line spacing and 10 pt after;
    # headings and captions keep the sizes and spacing already defined there.
    body = doc.styles["Body"]
    body.font.name = "Times New Roman"
    body._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
    body.font.size = Pt(12)
    body.paragraph_format.space_after = Pt(10)
    body.paragraph_format.line_spacing = 1.15


BOOKMARK_ID = 10


def bookmark(p, name):
    global BOOKMARK_ID
    start = OxmlElement("w:bookmarkStart")
    start.set(qn("w:id"), str(BOOKMARK_ID))
    start.set(qn("w:name"), name)
    end = OxmlElement("w:bookmarkEnd")
    end.set(qn("w:id"), str(BOOKMARK_ID))
    BOOKMARK_ID += 1
    p._p.insert(0, start)
    p._p.append(end)


def internal_link(p, text, anchor, size=10.5, color=BLUE, bold=False):
    h = OxmlElement("w:hyperlink")
    h.set(qn("w:anchor"), anchor)
    r = OxmlElement("w:r")
    rp = OxmlElement("w:rPr")
    rfonts = OxmlElement("w:rFonts")
    rfonts.set(qn("w:ascii"), "Times New Roman")
    rfonts.set(qn("w:hAnsi"), "Times New Roman")
    rp.append(rfonts)
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), str(int(size * 2)))
    rp.append(sz)
    c = OxmlElement("w:color")
    c.set(qn("w:val"), color)
    rp.append(c)
    if bold:
        rp.append(OxmlElement("w:b"))
    r.append(rp)
    t = OxmlElement("w:t")
    t.text = text
    r.append(t)
    h.append(r)
    p._p.append(h)
    return p


def add_body(doc, text, style="Body", align=WD_ALIGN_PARAGRAPH.JUSTIFY, size=12, before=0, after=10):
    p = doc.add_paragraph(style=style if style in [s.name for s in doc.styles] else "Normal")
    p.alignment = align
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = 1.15
    r = p.add_run(text)
    set_run(r, size=size)
    return p


def add_heading(doc, text, level, anchor=None):
    p = doc.add_paragraph(style=f"Heading {level}")
    r = p.add_run(text)
    set_run(r, size={1: 16, 2: 13, 3: 12}[level], bold=True)
    p.paragraph_format.keep_with_next = True
    p.paragraph_format.space_before = Pt(12 if level == 1 else 2)
    p.paragraph_format.space_after = Pt(0)
    if anchor:
        bookmark(p, anchor)
    return p


def add_caption(doc, text, anchor, table=False):
    p = doc.add_paragraph(style="Caption")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = table
    p.paragraph_format.keep_together = True
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(text)
    set_run(r, size=12, bold=True)
    bookmark(p, anchor)
    return p


def set_cell_shading(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = tcPr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tcPr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_repeat_table_header(row):
    trPr = row._tr.get_or_add_trPr()
    tblHeader = OxmlElement("w:tblHeader")
    tblHeader.set(qn("w:val"), "true")
    trPr.append(tblHeader)


def set_table_borders(table):
    tblPr = table._tbl.tblPr
    borders = tblPr.find(qn("w:tblBorders"))
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tblPr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = qn("w:" + edge)
        element = borders.find(tag)
        if element is None:
            element = OxmlElement("w:" + edge)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), "4")
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), "D9D9D9")


def add_table(doc, caption, headers, rows, anchor, widths=None, font_size=12):
    add_caption(doc, caption, anchor, table=True)
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table)
    if widths is None:
        widths = [6.5 / len(headers)] * len(headers)
    for i, h in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = str(h)
        cell.width = Inches(widths[i])
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        set_cell_shading(cell, "DCE6F1")
    set_repeat_table_header(table.rows[0])
    for ridx, row in enumerate(rows):
        cells = table.add_row().cells
        for cidx, value in enumerate(row):
            cells[cidx].text = str(value)
            cells[cidx].width = Inches(widths[cidx])
            cells[cidx].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
            if ridx % 2 == 1:
                set_cell_shading(cells[cidx], "F6F9FC")
    for ri, row in enumerate(table.rows):
        trPr = row._tr.get_or_add_trPr()
        cant = OxmlElement("w:cantSplit")
        trPr.append(cant)
        for cell in row.cells:
            for p in cell.paragraphs:
                p.paragraph_format.space_after = Pt(2)
                p.paragraph_format.space_before = Pt(2)
                p.paragraph_format.line_spacing = 1.05
                for run in p.runs:
                    set_run(run, size=font_size, bold=(ri == 0))
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return table


def add_figure(doc, path, caption, anchor, width=6.35):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = True
    p.paragraph_format.keep_together = True
    p.paragraph_format.space_before = Pt(3)
    p.paragraph_format.space_after = Pt(0)
    p.add_run().add_picture(str(path), width=Inches(width))
    c = doc.add_paragraph(style="Caption")
    c.alignment = WD_ALIGN_PARAGRAPH.CENTER
    c.paragraph_format.keep_together = True
    c.paragraph_format.space_before = Pt(6)
    c.paragraph_format.space_after = Pt(6)
    r = c.add_run(caption)
    set_run(r, size=12, bold=True)
    bookmark(c, anchor)
    return p, c


def add_toc_line(anchor, text, level, page_anchor):
    p = page_anchor.insert_paragraph_before()
    p.style = f"toc {level}"
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.0
    internal_link(p, text, anchor, size=12, bold=(level == 1))
    add_page_ref(p, anchor, size=12)
    return p


def add_list_line(anchor, text, item_anchor, page_anchor):
    p = page_anchor.insert_paragraph_before()
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.0
    p.paragraph_format.tab_stops.add_tab_stop(Inches(6.49), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
    internal_link(p, text, item_anchor, size=12)
    add_page_ref(p, item_anchor, size=12)
    return p


def add_page_ref(p, anchor, size=12):
    p.add_run("\t")
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), f" PAGEREF {anchor} \\h ")
    run = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    fonts = OxmlElement("w:rFonts")
    fonts.set(qn("w:ascii"), "Times New Roman")
    fonts.set(qn("w:hAnsi"), "Times New Roman")
    rpr.append(fonts)
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), str(int(size * 2)))
    rpr.append(sz)
    run.append(rpr)
    text = OxmlElement("w:t")
    text.text = "1"
    run.append(text)
    field.append(run)
    p._p.append(field)


def add_page_number(section):
    section.footer.is_linked_to_previous = False
    p = section.footer.paragraphs[0]
    p.clear()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    r = p.add_run("Page ")
    set_run(r, size=9, color=GRAY)
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), "PAGE")
    fr = OxmlElement("w:r")
    trPr = OxmlElement("w:rPr")
    f = OxmlElement("w:rFonts")
    f.set(qn("w:ascii"), "Times New Roman")
    f.set(qn("w:hAnsi"), "Times New Roman")
    trPr.append(f)
    s = OxmlElement("w:sz")
    s.set(qn("w:val"), "18")
    trPr.append(s)
    fr.append(trPr)
    t = OxmlElement("w:t")
    t.text = "1"
    fr.append(t)
    field.append(fr)
    p._p.append(field)


def set_update_fields(doc):
    settings = doc.settings.element
    update = settings.find(qn("w:updateFields"))
    if update is None:
        update = OxmlElement("w:updateFields")
        settings.append(update)
    update.set(qn("w:val"), "true")


def find_paragraph(doc, exact):
    for p in doc.paragraphs:
        if p.text.strip() == exact:
            return p
    raise ValueError(f"Paragraph not found: {exact}")


def replace_table_cells(doc):
    # The supplied format has two student signature/name tables.
    names = ["Jay Patel", "Prince", ""]
    ids = ["23CP038", "23CP204", ""]
    for table_idx in (2, 3):
        if table_idx >= len(doc.tables):
            continue
        table = doc.tables[table_idx]
        if len(table.rows) >= 3:
            for col in range(min(3, len(table.columns))):
                if len(table.rows) > 1:
                    table.cell(1, col).text = names[col]
                if len(table.rows) > 2:
                    table.cell(2, col).text = ids[col]
        elif len(table.rows) >= 2:
            for col in range(min(3, len(table.columns))):
                table.cell(0, col).text = names[col]
                table.cell(1, col).text = ids[col]
        for row in table.rows:
            for cell in row.cells:
                for p in cell.paragraphs:
                    for run in p.runs:
                        set_run(run, size=10.5, bold=False)


def prepare_front_matter(doc):
    title = find_paragraph(doc, "TITLE OF THE PROJECT")
    set_para_text(title, "PRICEHUNT", size=20, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, style="Style")
    report_p = find_paragraph(doc, "A PROJECT REPORT")
    subtitle = report_p.insert_paragraph_before()
    subtitle.style = "Style"
    set_para_text(subtitle, "A Smart Product Price Comparison and Tracking Platform", size=13, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, style="Style")
    set_para_text(report_p, "A PROJECT REPORT", size=14, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, style="Style")

    for p in doc.paragraphs:
        if p.text.strip() == "Student – 1 (ID-1)":
            set_para_text(p, "Jay Patel (23CP038)", size=14, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)
        elif p.text.strip() == "Student – 2 (ID-2)":
            set_para_text(p, "Prince (23CP204)", size=14, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)
        elif p.text.strip() == "Student – 3 (ID-3)":
            set_para_text(p, "", size=12, align=WD_ALIGN_PARAGRAPH.CENTER)
        elif p.text.strip() == "Academic Year: 2026 – 2027":
            set_para_text(p, "Academic Year: 2026–2027", size=12, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)

    approval = next(p for p in doc.paragraphs if p.text.startswith("The project work entitled"))
    set_para_text(approval, "The project work entitled “PriceHunt: A Smart Product Price Comparison and Tracking Platform” carried out by Jay Patel (23CP038) and Prince (23CP204) is approved for submission in the course 4CP31, Project-I, for partial fulfilment of the degree of B. Tech. in Computer Engineering.", size=12)
    for p in doc.paragraphs:
        if p.text.strip() == "Date:":
            set_para_text(p, "Date: 03 December 2026", size=12)
        elif p.text.strip() == "Place:":
            set_para_text(p, "Place: Vallabh Vidyanagar", size=12)
        elif p.text.startswith("This is to certify that Project Work embodied"):
            set_para_text(p, "This is to certify that the project work embodied in this report titled “PriceHunt: A Smart Product Price Comparison and Tracking Platform” was carried out by Jay Patel (23CP038) and Prince (23CP204) under the course 4CP31, Project-I, for partial fulfilment of the degree of B. Tech. in Computer Engineering under the guidance of the faculty supervisors listed below.", size=12)
        elif p.text.strip() == "DECLARATION OF ORIGINALITY":
            set_para_text(p, "DECLARATION OF ORIGINALITY", size=15.5, bold=True)
        elif p.text.startswith("We hereby certify that we are the sole authors"):
            set_para_text(p, "We hereby declare that this report describes the PriceHunt project prepared by us under the course 4CP31, Project-I. To the best of our knowledge, it has not previously been submitted, in whole or in part, for a degree at another university or institution.", size=12)
        elif p.text.startswith("We certify that, to the best of our knowledge"):
            set_para_text(p, "Any material, ideas, diagrams, quotations, or technical facts adopted from other sources are acknowledged through citations and references. We have used the supplied project source and the documentation listed in the References section to prepare this report.", size=12)
        elif p.text.startswith("We declare that this is a true copy"):
            set_para_text(p, "We declare that this report is an accurate account of the project work submitted for review, subject to any revisions approved by the project review committee.", size=12)
        elif p.text.startswith("We have checked write-up of the present report"):
            set_para_text(p, "An institution-approved similarity report has not been generated as part of this document preparation. We will attach the official report before final submission if it is required by the institute.", size=12)
        elif p.text.strip() == "Institute Code: 007":
            set_para_text(p, "Institute Code: 007", size=12)
        elif p.text.strip() == "Institute Name: Birla Vishvakarma Mahavidyalaya (BVM) Engineering College":
            set_para_text(p, "Institute Name: Birla Vishvakarma Mahavidyalaya (BVM) Engineering College", size=12)

    ack = next(p for p in doc.paragraphs if p.text.startswith("On this page, comes your own true words"))
    set_para_text(ack, "We thank Birla Vishvakarma Mahavidyalaya and the Computer Engineering Department for providing the academic environment and resources needed to complete this project. We are grateful to our faculty supervisors for their guidance and feedback during the planning, design, and implementation of PriceHunt. We also thank our classmates, friends, and families for their encouragement throughout the project.", size=12)

    plagiarism_heading = find_paragraph(doc, "Plagiarism Report")
    placeholder = next(p for p in doc.paragraphs if p.text.startswith("This page will contain the"))
    placeholder.style = "Normal"
    set_para_text(placeholder, "Attach the similarity report produced by the institute-approved checking service before final submission. This project report does not claim an institutional similarity score.", size=12)
    replace_table_cells(doc)

    paras = doc.paragraphs
    start = next(i for i, p in enumerate(paras) if p.text.strip() == "Abstract") + 1
    end = next(i for i, p in enumerate(paras) if p.text.strip() == "Table of Contents")
    slots = [p for p in paras[start:end] if not p.text.strip()]
    abstract_text = [
        "Online shoppers often need to repeat searches across retailer websites to compare product variants, current offers, and changing prices. PriceHunt is a web-based product price comparison and tracking system that brings product discovery, listing comparison, price history, deal signals, and target-price alerts into one interface.",
        "The application searches Amazon and Flipkart for a user-entered product query, filters and groups relevant listings, and presents product details such as specifications, ratings, prices, discounts, and store links. A short-lived search cache supports repeated queries, while browser automation retrieves retailer-page information subject to availability and changes in the retailer websites.",
        "The price-history module displays daily price trends and summary values for selected seven-day and thirty-day periods. A deal-analysis module organizes listings by signals such as price drops, thirty-day lows, good deals, and sudden hikes. Signed-in users can save target prices for products; the backend checks active alerts and can send an email notification when a listing reaches its target.",
        "PriceHunt uses React and Vite for the frontend, Node.js and Express for the API, and MongoDB with Mongoose for persistence. Playwright supports retailer-page retrieval, while JSON Web Tokens and bcryptjs are used in account and password workflows. Nodemailer provides the email delivery path for price alerts.",
        "The project demonstrates an integrated workflow for searching, comparing, and monitoring online product prices. Some products with sparse history records may receive generated price-history estimates; these points are not verified retailer observations. Live results and notifications also depend on retailer page structure and valid database and email-service configuration.",
        "Keywords: product price comparison, price tracking, price history, deal analysis, Playwright, MongoDB, price alerts.",
    ]
    if len(slots) < len(abstract_text):
        raise ValueError(f"Abstract needs {len(abstract_text)} blank paragraphs; found {len(slots)}")
    for i, text in enumerate(abstract_text):
        align = WD_ALIGN_PARAGRAPH.LEFT if i == len(abstract_text) - 1 else WD_ALIGN_PARAGRAPH.JUSTIFY
        set_para_text(slots[i], text, size=12, align=align)


def remove_after_chapter_start(doc, chapter_para):
    body = doc._element.body
    nodes = list(body)
    start = nodes.index(chapter_para._p)
    for node in nodes[start + 1:]:
        if node.tag == qn("w:sectPr"):
            continue
        body.remove(node)


def fill_front_lists(doc):
    # Chapter TOC entries are linked to real heading bookmarks added below.
    toc_anchor = next(p for p in doc.paragraphs if "Table of Contents" == p.text.strip())
    toc_break = next(p for p in doc.paragraphs if p._p.xpath('.//w:br[@w:type="page"]') and p._p.getparent().index(p._p) > toc_anchor._p.getparent().index(toc_anchor._p))
    toc_entries = [
        ("ch1", "1. INTRODUCTION", 1),
        ("s1_1", "1.1 Project overview", 2), ("s1_2", "1.2 Problem statement", 2),
        ("s1_3", "1.3 Motivation", 2), ("s1_4", "1.4 Objectives", 2),
        ("s1_5", "1.5 Scope", 2), ("s1_6", "1.6 Stakeholders", 2),
        ("s1_7", "1.7 Existing system", 2), ("s1_8", "1.8 Proposed system", 2), ("s1_9", "1.9 Expected outcomes", 2),
        ("ch2", "2. RELATED WORK AND BACKGROUND", 1),
        ("s2_1", "2.1 Background", 2), ("s2_2", "2.2 Existing approaches and limitations", 2),
        ("s2_3", "2.3 Requirement analysis", 2), ("s2_4", "2.4 Technology stack", 2),
        ("s2_5", "2.5 Application architecture", 2), ("s2_6", "2.6 Technical context", 2),
        ("ch3", "3. MODELING AND DESIGN", 1),
        ("s3_1", "3.1 System architecture", 2), ("s3_2", "3.2 Use-case model", 2),
        ("s3_3", "3.3 Data-flow diagrams", 2), ("s3_4", "3.4 Entity–relationship and database design", 2),
        ("s3_5", "3.5 Access control and security", 2), ("s3_6", "3.6 Workflow and design considerations", 2),
        ("ch4", "4. IMPLEMENTATION", 1),
        ("s4_1", "4.1 Development environment", 2), ("s4_2", "4.2 Application structure", 2),
        ("s4_3", "4.3 Authentication and account management", 2), ("s4_4", "4.4 Product search and comparison", 2),
        ("s4_5", "4.5 Product details and specification matching", 2), ("s4_6", "4.6 Price history and analytics", 2),
        ("s4_7", "4.7 Exact-specification price comparison", 2), ("s4_8", "4.8 Price alerts", 2),
        ("s4_9", "4.9 Deal signals", 2), ("s4_10", "4.10 API and database integration", 2),
        ("s4_11", "4.11 Validation, limitations, and verification", 2),
        ("ch5", "5. CONCLUSIONS AND FUTURE SCOPE", 1),
        ("s5_1", "5.1 Conclusion", 2), ("s5_2", "5.2 Limitations", 2), ("s5_3", "5.3 Future scope", 2),
        ("references", "REFERENCES", 1),
    ]
    for anchor, label, level in toc_entries:
        add_toc_line(anchor, label, level, toc_break)

    # Reuse the preformatted figure and table list pages.
    fig_heading = next(p for p in doc.paragraphs if p.text.strip() == "List of Figures")
    fig_break = next(p for p in doc.paragraphs if p._p.xpath('.//w:br[@w:type="page"]') and p._p.getparent().index(p._p) > fig_heading._p.getparent().index(fig_heading._p))
    fig_entries = [
        ("fig_3_1", "Figure 3.1. High-level system architecture"),
        ("fig_3_2", "Figure 3.2. UML use-case model for PriceHunt"),
        ("fig_3_3", "Figure 3.3. Context-level data flow diagram"),
        ("fig_3_4", "Figure 3.4. Level-1 data flow diagram"),
        ("fig_3_5", "Figure 3.5. Entity–relationship and document model"),
        ("fig_3_6", "Figure 3.6. Activity diagrams for selected workflows"),
        ("fig_4_1", "Figure 4.1. Product search results interface"),
        ("fig_4_2", "Figure 4.2. Product detail and retailer offer interface"),
        ("fig_4_3", "Figure 4.3. Price history and analytics interface"),
        ("fig_4_4", "Figure 4.4. Exact-specification price comparison interface"),
        ("fig_4_5", "Figure 4.5. Price-drop alert setup interface"),
        ("fig_4_6", "Figure 4.6. Smart deals and price-swing interface"),
        ("fig_4_7", "Figure 4.7. User profile and saved alerts interface"),
    ]
    for anchor, label in fig_entries:
        add_list_line(anchor, label, anchor, fig_break)

    table_heading = next(p for p in doc.paragraphs if p.text.strip() == "List of Tables")
    # The table page ends at the next explicit page break after the list heading.
    table_break = next(p for p in doc.paragraphs if p._p.xpath('.//w:br[@w:type="page"]') and p._p.getparent().index(p._p) > table_heading._p.getparent().index(table_heading._p))
    for p in doc.paragraphs:
        if p.text.strip().startswith("(Remove this page"):
            p.clear()
    table_entries = [
        ("tbl_1_1", "Table 1.1. Stakeholders and responsibilities"),
        ("tbl_2_1", "Table 2.1. Existing approaches and limitations"),
        ("tbl_2_2", "Table 2.2. Functional requirements"),
        ("tbl_2_3", "Table 2.3. Non-functional requirements"),
        ("tbl_2_4", "Table 2.4. Technology stack"),
        ("tbl_3_1", "Table 3.1. Actors and use cases"),
        ("tbl_3_2", "Table 3.2. Access-control matrix"),
        ("tbl_4_1", "Table 4.1. Development environment details"),
        ("tbl_4_2", "Table 4.2. API and database operations"),
        ("tbl_4_3", "Table 4.3. Verification scenarios and evidence status"),
    ]
    for anchor, label in table_entries:
        add_list_line(anchor, label, anchor, table_break)

    abbr_heading = next(p for p in doc.paragraphs if p.text.strip() == "List of Symbols, Abbreviations and Nomenclature")
    chapter1 = next(p for p in doc.paragraphs if p.text.strip() == "1. INTRODUCTION (Chapter Title)")
    terms = [
        "API — Application Programming Interface",
        "DB — Database",
        "DFD — Data Flow Diagram",
        "ER — Entity–Relationship",
        "JWT — JSON Web Token",
        "MERN — MongoDB, Express, React, Node.js",
        "SMTP — Simple Mail Transfer Protocol",
        "UI — User Interface",
        "URL — Uniform Resource Locator",
    ]
    for term in terms:
        p = chapter1.insert_paragraph_before()
        p.paragraph_format.space_after = Pt(3)
        set_para_text(p, term, size=11, style="Body")
    return chapter1


def insert_chapters(doc, screens, chapter1):
    chapter1.style = "Heading 1"
    set_para_text(chapter1, "1. INTRODUCTION", size=16, bold=True, style="Heading 1")
    bookmark(chapter1, "ch1")
    add_body(doc, "PriceHunt is a web application that helps a shopper search for products across Amazon and Flipkart, compare available listings, inspect recent price movement, and monitor a target price. Its interface presents product cards, retailer details, price-history summaries, deal signals, and account-based alerts. The report describes the system implemented in the supplied project archive and the screens provided by the authors. [10]")

    add_heading(doc, "1.1 Project Overview", 2, "s1_1")
    add_body(doc, "The project addresses a common shopping task: the same product may appear in multiple retailer listings, while prices, titles, storage options, colours, and other specifications vary. PriceHunt brings search and comparison into one browser-based interface. A user can enter a product name, filter results by store, sort the list, open a product detail view, review a price graph, and follow a retailer link. A registered user can create and manage price alerts.")
    add_body(doc, "The client is implemented with React and Vite. The server uses Node.js and Express to expose JSON endpoints. MongoDB stores product search records, price history, user accounts, alerts, and deal signals through Mongoose models. Playwright automates retailer-page retrieval, while Nodemailer is used by the alert workflow to send email notifications. [1,2,3,4,5,6,7,8,10]")

    add_heading(doc, "1.2 Problem Statement", 2, "s1_2")
    add_body(doc, "A shopper who checks retailer websites separately must repeat searches, compare product variants manually, and revisit listings to notice a price change. A single current-price comparison also cannot show whether a price is near a recent low or whether a target price has been reached. Retailer listing pages may use different titles and product attributes, which makes a direct text comparison unreliable.")
    add_body(doc, "PriceHunt is intended to reduce this effort by collecting listing data from two stores, organizing the results in a common interface, retaining price snapshots, and supporting target-price monitoring. The system remains dependent on the availability and structure of third-party retailer pages and should be treated as an aid to comparison rather than a guarantee of a final checkout price.")

    add_heading(doc, "1.3 Motivation", 2, "s1_3")
    add_body(doc, "The project is motivated by the usefulness of price context. A current price is easier to interpret when it is shown beside recent minimum, average, and maximum values. Alerts also allow a user to monitor a product without repeatedly opening retailer pages. The project combines these tasks in a single interface and demonstrates how browser automation, a web API, persistent storage, and email delivery can work together.")

    add_heading(doc, "1.4 Objectives", 2, "s1_4")
    objectives = [
        "Provide a searchable product catalogue assembled from Amazon and Flipkart listings.",
        "Filter, sort, and group listings so shoppers can compare relevant products and variants.",
        "Show a product detail view with retailer, price, rating, and specification information where available.",
        "Store price snapshots and present recent price-history summaries and charts.",
        "Allow registered users to create, inspect, check, and remove price alerts.",
        "Identify deal and price-swing signals from available price-history records.",
        "Keep the client, API, scraping, data, and notification responsibilities in separable modules.",
    ]
    for i, item in enumerate(objectives, 1):
        add_body(doc, f"{i}. {item}", align=WD_ALIGN_PARAGRAPH.LEFT, after=3)

    add_heading(doc, "1.5 Scope", 2, "s1_5")
    add_body(doc, "The implemented scope covers product search from two online retailers, result filtering and sorting, exact-specification comparison, product details, price history, deal signals, registration and sign-in, saved alerts, scheduled alert checking, and email notification. The interface is a web application and the server is configured as a JSON API.")
    add_body(doc, "The project does not complete purchases, process payments, guarantee product availability, or control retailer inventory. It does not provide a universal catalogue for every retailer. The supplied implementation contains sample-history backfill logic for products with sparse records; consequently, some chart points may be generated estimates rather than observed retailer prices. This distinction is documented in Chapter 4 and should be considered when interpreting analytics. [10]")

    add_heading(doc, "1.6 Stakeholders", 2, "s1_6")
    add_body(doc, "Table 1.1 identifies the principal people and external systems involved in the project. The visitor and registered Hunter are user types represented in the application; retailer sites and the mail provider are external services.")
    add_table(doc, "Table 1.1. Stakeholders and responsibilities", ["Stakeholder", "Responsibility or interest"], [
        ("Visitor", "Search products, filter listings, compare prices, inspect details and price history, and open retailer links."),
        ("Registered Hunter", "Use visitor functions, maintain an account, create and manage price alerts, and receive alert email."),
        ("Project developers", "Maintain the client, server, data models, retailer automation, and notification workflow."),
        ("Amazon and Flipkart", "Provide public product listing pages from which the application attempts to collect listing details."),
        ("SMTP email service", "Accept outbound notification messages generated when an alert condition is met."),
    ], "tbl_1_1", widths=[1.55, 4.95])

    add_heading(doc, "1.7 Existing System", 2, "s1_7")
    add_body(doc, "Without a dedicated comparison tool, shoppers commonly search each store separately, compare variants by reading listing text, and keep their own notes about historical prices. Such a process can be adequate for a small number of products, but it requires repeated manual work and does not produce a consistent history or alert workflow.")

    add_heading(doc, "1.8 Proposed System", 2, "s1_8")
    add_body(doc, "PriceHunt provides one search view over retailer listings and combines it with product details, price-history visualizations, deal categories, and optional account-based alerts. Search results may be served from a short-lived database cache or fetched from the retailer pages. The server filters and groups collected listings before returning them to the client. Alert routes require a signed-in user, and the server associates each saved alert with that user account. [10]")

    add_heading(doc, "1.9 Expected Outcomes", 2, "s1_9")
    add_body(doc, "The expected outcome is a working demonstration of a cross-store product search and tracking workflow. The user should be able to move from a query to a relevant listing, inspect price context, set a target, and receive a notification when the system observes a qualifying price. The quality of each outcome depends on retailer-page access, product matching, database configuration, and the reliability of the email provider.")

    doc.add_page_break()
    add_heading(doc, "2. RELATED WORK AND BACKGROUND", 1, "ch2")
    add_heading(doc, "2.1 Background", 2, "s2_1")
    add_body(doc, "A product price-comparison system has to combine data that is published by separate sellers. The application therefore needs a consistent record for each listing, a method for collecting new values, a way to distinguish product variants, and a history store that can be queried over time. PriceHunt uses a document-oriented database for these records and an API layer to coordinate the browser client and retailer retrieval.")
    add_body(doc, "The project uses React components to compose interactive pages and Vite to serve and build the client application. Node.js provides the JavaScript runtime for the backend, and Express routes organize the API surface. MongoDB stores document records, while Mongoose schemas define the fields, validation, and indexes used by the application. [1,2,3,4,5,6]")

    add_heading(doc, "2.2 Existing Approaches and Limitations", 2, "s2_2")
    add_body(doc, "Table 2.1 compares the project with common ways of doing the same shopping task. The comparison is conceptual; it is not a measured benchmark against named commercial products.")
    add_table(doc, "Table 2.1. Existing approaches and limitations", ["Approach", "Strengths", "Limitations"], [
        ("Manual store-by-store search", "Uses retailer pages directly and exposes their current listing details.", "Requires repeated searches and manual comparison; historical context must be gathered separately."),
        ("Personal spreadsheet or notes", "Flexible and easy for a shopper to customize.", "Requires manual updates and does not normally collect prices or send alerts automatically."),
        ("PriceHunt", "Combines two-store search, listing comparison, price history, deal signals, and account-based alerts.", "Coverage is limited to configured sources; listing structure, matching quality, and sample-history generation affect results."),
    ], "tbl_2_1", widths=[1.45, 2.35, 2.7], font_size=9.1)

    add_heading(doc, "2.3 Requirement Analysis", 2, "s2_3")
    add_body(doc, "The functional requirements in Table 2.2 summarize capabilities visible in the supplied code and screenshots. They describe the intended behaviour, not a claim that every runtime scenario was independently tested for this report.")
    add_table(doc, "Table 2.2. Functional requirements", ["ID", "Requirement"], [
        ("FR-01", "The system shall accept a non-empty product query and return product listings."),
        ("FR-02", "The system shall search or refresh listings from Amazon and Flipkart."),
        ("FR-03", "The system shall filter irrelevant listings, reject price outliers, and group related results."),
        ("FR-04", "The system shall display product detail information and retailer links when available."),
        ("FR-05", "The system shall store and retrieve price-history records for product listings."),
        ("FR-06", "The system shall derive deal and price-movement signals from stored history."),
        ("FR-07", "The system shall allow a user to register, sign in, and retrieve account information."),
        ("FR-08", "The system shall let an authenticated user create, list, check, and remove price alerts."),
        ("FR-09", "The system shall compare an observed price with an alert target and send an email when eligible."),
    ], "tbl_2_2", widths=[0.85, 5.65])
    add_body(doc, "Table 2.3 lists quality requirements and project constraints. Availability, response time, and security values have not been measured; the entries are design goals to guide implementation and future evaluation.")
    add_table(doc, "Table 2.3. Non-functional requirements", ["Category", "Requirement or constraint"], [
        ("Usability", "Use clear search controls, product cards, retailer labels, and explicit alert states."),
        ("Correctness", "Validate incoming data and distinguish listing URLs and variants where possible."),
        ("Privacy", "Protect account endpoints; do not expose passwords in profile responses; avoid publishing account identifiers."),
        ("Maintainability", "Keep frontend components, API routes, models, scraping, and utilities in separate modules."),
        ("Performance", "Reuse recent search records where possible and limit the number of returned listings."),
        ("Availability", "Handle retailer or database failures without assuming every external source is reachable."),
        ("Portability", "Use environment configuration for database, mail, and authentication settings."),
        ("Data quality", "Label generated history backfill and avoid treating it as a verified historical observation."),
    ], "tbl_2_3", widths=[1.35, 5.15], font_size=9.2)

    add_heading(doc, "2.4 Technology Stack", 2, "s2_4")
    add_body(doc, "The versions below are the dependency ranges declared by the provided package manifests. The runtime versions of Node.js and MongoDB are not pinned in those manifests. Table 2.4 summarizes the application technologies and their project roles.")
    add_table(doc, "Table 2.4. Technology stack", ["Technology", "Declared version or source", "Role in PriceHunt"], [
        ("React", "^19.3.1", "Builds reusable client components and interactive page state. [1]"),
        ("Vite", "^8.3.5", "Provides the frontend development server and production build. [2]"),
        ("Node.js", "Runtime not pinned", "Executes the JavaScript backend. [3]"),
        ("Express", "^5.3.0", "Defines JSON routes and middleware for API requests. [4]"),
        ("MongoDB and Mongoose", "Mongoose ^9.11.4; server version not pinned", "Persists product, user, history, alert, and deal documents. [5,6]"),
        ("Playwright", "^1.64.1", "Automates browser interactions used to retrieve retailer listing data. [7]"),
        ("Nodemailer", "^10.6.3", "Sends outbound email messages for alert events. [8]"),
        ("JWT and bcryptjs", "jsonwebtoken ^9.0.3; bcryptjs ^3.0.3", "Issues signed session tokens and hashes stored passwords. [9,10]"),
    ], "tbl_2_4", widths=[1.25, 1.9, 3.35], font_size=9.0)

    add_heading(doc, "2.5 Application Architecture", 2, "s2_5")
    add_body(doc, "The client and server are separate applications. The browser sends JSON requests to the Express API. The server chooses between recent cached records and retailer searches, applies filtering and grouping, writes product and price records to MongoDB, and returns results. Authentication and alert operations use signed tokens. A background alert process periodically retrieves current listings and evaluates saved targets. The React client uses the returned records to render the search, product, history, deals, alert, and account views. Figure 3.1 presents this architecture in detail.")

    add_heading(doc, "2.6 Technical Context", 2, "s2_6")
    add_body(doc, "The report uses official technical documentation for the component model, build process, API routing, database model, browser automation, mail delivery, and token format. React documents components and state-driven interfaces; Vite documents development and build workflows; Express documents route handling; and Mongoose documents schemas and models. [1,2,4,6]")
    add_body(doc, "The supplied implementation uses browser automation rather than a retailer-provided API. Playwright documents browser control across Chromium, Firefox, and WebKit, but its documentation does not guarantee that an external site will permit automated access. Any deployment should review each retailer's current access requirements and adjust the data collection method accordingly. [7,10]")

    doc.add_page_break()
    add_heading(doc, "3. MODELING AND DESIGN", 1, "ch3")
    add_heading(doc, "3.1 System Architecture", 2, "s3_1")
    add_body(doc, "Figure 3.1 shows the major runtime components. The React client submits search, account, and alert actions to the Express API. The backend coordinates retailer retrieval, filtering, history storage, deal analysis, authentication, and email delivery. MongoDB holds the durable records used by those functions. Vite is used to develop and build the browser client; it is not the database or application API.")
    add_figure(doc, DIAGRAMS / "architecture.png", "Figure 3.1. High-level system architecture.", "fig_3_1", 6.35)

    add_heading(doc, "3.2 Use-Case Model", 2, "s3_2")
    add_body(doc, "The visitor can search, filter, compare, inspect product details and price history, browse deal signals, and open a retailer listing. Registration and saved price alerts require an authenticated Hunter account. The retailer websites and email provider are external systems rather than PriceHunt user roles. Table 3.1 summarizes these use cases, and Figure 3.2 shows their relationship to the system boundary.")
    add_table(doc, "Table 3.1. Actors and use cases", ["Actor", "Use cases"], [
        ("Visitor", "Search and refresh listings; filter and sort; view product details and history; inspect deal signals; follow a retailer link."),
        ("Registered Hunter", "All visitor use cases; register or sign in; view profile; create, check, and remove price alerts."),
        ("Retailer site", "Respond to automated search or refresh attempts with listing data where access is available."),
        ("SMTP provider", "Deliver an alert message when the server detects that a monitored price meets its target."),
    ], "tbl_3_1", widths=[1.55, 4.95])
    add_figure(doc, DIAGRAMS / "use_case.png", "Figure 3.2. UML use-case model for PriceHunt.", "fig_3_2", 6.35)

    add_heading(doc, "3.3 Data-Flow Diagrams", 2, "s3_3")
    add_body(doc, "The context diagram in Figure 3.3 treats PriceHunt as one process. The user supplies queries and account actions; external retailers provide listing responses; and the mail provider accepts outbound notification messages. The level-1 diagram in Figure 3.4 decomposes the system into search, comparison, history, account/alert, and deal-analysis processes. Persistent records are written to and read from MongoDB.")
    add_figure(doc, DIAGRAMS / "context_dfd.png", "Figure 3.3. Context-level data flow diagram.", "fig_3_3", 6.35)
    add_figure(doc, DIAGRAMS / "level1_dfd.png", "Figure 3.4. Level-1 data flow diagram.", "fig_3_4", 6.35)

    add_heading(doc, "3.4 Entity–Relationship and Database Design", 2, "s3_4")
    add_body(doc, "The supplied models define five main collections: User, Product, PriceHistory, PriceAlert, and Deal. Figure 3.5 summarizes their important fields. A PriceAlert has a direct user reference through userId. Product history and deal records are associated with a listing through productUrl; they are not represented as formal Mongoose references to Product. The listing URL therefore acts as a shared key for these records. [6,10]")
    add_figure(doc, DIAGRAMS / "erd.png", "Figure 3.5. Entity–relationship and document model.", "fig_3_5", 6.2)

    add_heading(doc, "3.5 Access Control and Security", 2, "s3_5")
    add_body(doc, "PriceHunt distinguishes public browsing from account-protected actions. Table 3.2 presents the application access model observed in the routes. Registration and login return a signed token; protected alert routes validate the token and scope records to the associated user. The User model hashes a password before save and exposes a password-comparison method. The `/me` route excludes the stored password from its response. [9,10]")
    add_table(doc, "Table 3.2. Access-control matrix", ["Capability", "Visitor", "Signed-in Hunter"], [
        ("Search, filter, sort, and view products", "Allowed", "Allowed"),
        ("View price history and deal signals", "Allowed", "Allowed"),
        ("Register or sign in", "Allowed", "Already authenticated or sign out"),
        ("Read or manage saved alerts", "Not allowed", "Own account alerts"),
        ("Check an alert immediately", "Not allowed", "Own account alerts"),
        ("Open retailer product page", "Allowed", "Allowed"),
    ], "tbl_3_2", widths=[2.65, 1.8, 2.05], font_size=9.1)

    add_heading(doc, "3.6 Workflow and Design Considerations", 2, "s3_6")
    add_body(doc, "Figure 3.6 presents the two principal workflows. Search may use a fresh cache or retrieve listings from both stores, after which the server filters, groups, and records the results. In the alert workflow, an authenticated user saves a target price; a manual check or background sweep obtains a listing price and compares it with the target. A qualifying observation triggers a notification and updates the alert state. [10]")
    add_body(doc, "The design separates presentation from data retrieval so the browser can display cached or freshly collected results through the same response shape. Price-history summaries are calculated from records associated with a listing URL. The model is simple to query, but it depends on stable retailer URLs and sufficiently trustworthy source data. Generated history backfill must be distinguished from real observations.")
    add_figure(doc, DIAGRAMS / "activity.png", "Figure 3.6. Activity diagrams for selected PriceHunt workflows.", "fig_3_6", 6.2)

    doc.add_page_break()
    add_heading(doc, "4. IMPLEMENTATION", 1, "ch4")
    add_heading(doc, "4.1 Development Environment", 2, "s4_1")
    add_body(doc, "Table 4.1 lists the versions declared in the supplied client and server manifests. Runtime versions for Node.js and MongoDB were not pinned in the source package. The browser screenshots supplied with the project show the user interface in a desktop browser.")
    add_table(doc, "Table 4.1. Development environment details", ["Component", "Declared version", "Use"], [
        ("Frontend", "React ^19.3.1, Vite ^8.3.5", "Client-side application and development/build commands."),
        ("Backend", "Express ^5.3.0 on Node.js", "HTTP API, middleware, scraping orchestration, and background work."),
        ("Database layer", "MongoDB via Mongoose ^9.11.4", "Persistent product, history, user, alert, and deal documents."),
        ("Browser automation", "Playwright ^1.64.1", "Retailer listing retrieval."),
        ("Email", "Nodemailer ^10.6.3", "Alert notification delivery."),
        ("Authentication", "jsonwebtoken ^9.0.3 and bcryptjs ^3.0.3", "Signed token and password hashing support."),
    ], "tbl_4_1", widths=[1.35, 2.15, 3.0], font_size=9.1)

    add_heading(doc, "4.2 Application Structure", 2, "s4_2")
    add_body(doc, "The frontend is organized into page and modal components, including the main application view, product detail page, price-history chart, deal page, sign-in modal, price-alert modal, and profile modal. Shared search and account state are handled in the main client component. The backend separates route handlers, Mongoose models, retailer automation, filtering, alert checking, deal analysis, and email service utilities. This separation is reflected in the module map in Table 4.2.")

    add_heading(doc, "4.3 Authentication and Account Management", 2, "s4_3")
    add_body(doc, "The account routes support registration, login, and retrieval of the current user. Registration validates required fields, normalizes email, and stores a hashed password through a Mongoose save hook. Login checks the submitted password and returns a signed token with an expiry. The client uses that token for the current-user and alert requests. The profile view provides the account and saved-alert summary shown in Figure 4.7. [9,10]")

    add_heading(doc, "4.4 Product Search and Comparison", 2, "s4_4")
    add_body(doc, "The search page accepts a product query and shows retailer-labelled product cards. The backend checks for recent cached results before starting live collection, supports an explicit refresh option, applies relevance and price-outlier filters, and groups related products. The client adds store filters and sorting controls. Figure 4.1 shows the submitted search-results screen. Search output depends on the retailer pages that were reachable when the search ran.")
    add_figure(doc, screens["search"], "Figure 4.1. Product search results interface (author-provided screen capture).", "fig_4_1", 6.35)

    add_heading(doc, "4.5 Product Details and Specification Matching", 2, "s4_5")
    add_body(doc, "A product detail view presents the selected listing, current price, rating information, available variant attributes, a retailer link, and a control to create a price alert. A specification matcher compares product titles and attributes to group listings that appear to describe the same configuration. Because seller titles and catalogue metadata can be incomplete, a match should be treated as an application estimate rather than a retailer-certified identity. Figure 4.2 shows the product detail screen.")
    add_figure(doc, screens["detail"], "Figure 4.2. Product detail and retailer offer interface (author-provided screen capture).", "fig_4_2", 6.35)

    add_heading(doc, "4.6 Price History and Analytics", 2, "s4_6")
    add_body(doc, "The history endpoint reads dated price records for a retailer URL and returns the selected time window, current price, and minimum, average, and maximum values. The client renders these values as summary cards and a chart. The interface supports seven-day and thirty-day views in the supplied screen. Figure 4.3 shows the chart and buying-advice panel. The server can seed missing daily records when history is sparse; those generated estimates can make a chart appear complete but should not be described as verified observations. [10]")
    add_figure(doc, screens["history"], "Figure 4.3. Price history and analytics interface (author-provided screen capture).", "fig_4_3", 6.35)

    add_heading(doc, "4.7 Exact-Specification Price Comparison", 2, "s4_7")
    add_body(doc, "The product page includes a comparison section that seeks listings matching the selected specification, such as model family and storage configuration. It identifies the selected listing and shows comparison listings with store links. Figure 4.4 shows this component. Comparisons remain dependent on title parsing and available attributes, so duplicate or near-match listings may still require shopper review.")
    add_figure(doc, screens["compare"], "Figure 4.4. Exact-specification price comparison interface (author-provided screen capture).", "fig_4_4", 6.35)

    add_heading(doc, "4.8 Price Alerts", 2, "s4_8")
    add_body(doc, "An authenticated user can select a target price and save the alert with the product URL, retailer, current price at setup, and account identifier. The API supports listing the user's alerts, creating or updating an alert, requesting an immediate check, and deleting an alert. A scheduled backend sweep also evaluates active alerts. When the observed listing price meets the target, the server records a triggered state and attempts email delivery through Nodemailer. Figure 4.5 shows the alert modal with the email address redacted. [8,10]")
    add_figure(doc, screens["alert"], "Figure 4.5. Price-drop alert setup interface; account email redacted (author-provided screen capture).", "fig_4_5", 4.2)

    add_heading(doc, "4.9 Deal Signals", 2, "s4_9")
    add_body(doc, "The deals route returns records classified from recent price graphs, including sudden drops, thirty-day lows, good deals, and sudden hikes. Each record may include the current, previous, average, minimum, and maximum prices, a signal label, percentage changes, and a small sparkline. The client groups the results into filters and store selections. Figure 4.6 shows the deal dashboard. Signal counts and prices in the capture are example display data and are not treated as measured project performance. [10]")
    add_figure(doc, screens["deals"], "Figure 4.6. Smart deals and price-swing interface (author-provided screen capture).", "fig_4_6", 6.35)

    add_heading(doc, "4.10 API and Database Integration", 2, "s4_10")
    add_body(doc, "Table 4.2 maps the main API operations to their purposes and authentication requirements. Express routes communicate in JSON; Mongoose models define the stored fields and indexes. Express route handlers match HTTP methods and paths, while Mongoose schemas map documents to database collections. [4,6]")
    add_table(doc, "Table 4.2. API and database operations", ["Method and path", "Purpose", "Access"], [
        ("GET /api/products/search", "Search and refresh product listings.", "Public"),
        ("GET /api/products/history", "Read product price history and summary values.", "Public"),
        ("GET /api/deals", "Read deal and price-swing records.", "Public"),
        ("POST /api/auth/register", "Create a user account and return a token.", "Public"),
        ("POST /api/auth/login", "Verify credentials and return a token.", "Public"),
        ("GET /api/auth/me", "Return the authenticated account profile.", "JWT required"),
        ("GET /api/alerts", "List alerts for the authenticated user.", "JWT required"),
        ("POST /api/alerts", "Create or update a price alert.", "JWT required"),
        ("POST /api/alerts/:id/check", "Request an immediate alert price check.", "JWT required"),
        ("DELETE /api/alerts/:id", "Remove an alert owned by the authenticated user.", "JWT required"),
    ], "tbl_4_2", widths=[2.15, 3.1, 1.25], font_size=8.7)

    add_heading(doc, "4.11 Validation, Limitations, and Verification", 2, "s4_11")
    add_body(doc, "The API rejects an empty or excessively long search query and returns error responses for missing required inputs. Registration checks required account fields and a minimum password length; alert routes require a valid token and operate on the signed-in user's alerts. These checks are visible in the source code. Runtime behaviour depends on valid database, retailer, and SMTP configuration. [10]")
    add_body(doc, "The project package does not include an automated test suite. Table 4.3 is therefore a verification checklist derived from the source code and supplied UI captures. No runtime test was executed while preparing this report, so the evidence status is stated explicitly rather than reported as a pass.")
    add_table(doc, "Table 4.3. Verification scenarios and evidence status", ["ID", "Scenario", "Evidence to check", "Status for this report"], [
        ("VR-01", "Search with a valid query", "Search route, retailer result cards, and response status.", "Not run; source path identified."),
        ("VR-02", "Refresh listings from both stores", "Refresh parameter, scraper results, and partial-failure handling.", "Not run; source path identified."),
        ("VR-03", "Open price history for a listing", "Database records, summary values, and chart output.", "Not run; generated backfill noted."),
        ("VR-04", "Create an alert while signed in", "Token validation, ownership, saved target, and profile list.", "UI shown; runtime not verified."),
        ("VR-05", "Trigger an alert at or below target", "Price comparison, triggered state, and mail-provider response.", "Not run; source path identified."),
        ("VR-06", "Read deal signals", "Classification records and deal filters in the client.", "UI shown; runtime not verified."),
    ], "tbl_4_3", widths=[0.55, 1.65, 2.45, 1.85], font_size=8.3)
    add_body(doc, "The supplied profile capture includes an account email and identifier. Those values have been redacted in Figure 4.7. The report does not reproduce environment credentials or secrets from the project archive.")
    add_figure(doc, screens["profile"], "Figure 4.7. User profile and saved alerts; email and account identifier redacted (author-provided screen capture).", "fig_4_7", 4.15)

    doc.add_page_break()
    add_heading(doc, "5. CONCLUSIONS AND FUTURE SCOPE", 1, "ch5")
    add_heading(doc, "5.1 Conclusion", 2, "s5_1")
    add_body(doc, "PriceHunt brings product search, retailer comparison, price-history views, deal signals, and target-price alerts into one web application. The supplied code demonstrates a React/Vite frontend, an Express API on Node.js, MongoDB persistence through Mongoose, browser automation for two retailer sources, and email notification support. The diagrams and screenshots in this report describe the architecture and workflows represented by the source and submitted UI captures. [10]")
    add_body(doc, "The project is useful as a prototype for comparing prices and monitoring selected listings. Its practical value depends on reliable listing retrieval, product matching, trustworthy price-history data, and correctly configured account and mail services. The stated verification status should be replaced with actual runtime results after the project is exercised in its intended deployment environment.")

    add_heading(doc, "5.2 Limitations", 2, "s5_2")
    limitations = [
        "Retailer page changes, access controls, or network conditions can interrupt automated listing collection.",
        "Product title parsing and specification matching can confuse variants or return duplicate listings.",
        "Sparse price-history records may be filled with generated estimates; generated points must be labelled or disabled in a production analytics view.",
        "Current prices, stock, shipping, and checkout totals can change after the application retrieves a listing.",
        "The supplied source uses broad cross-origin configuration and contains a fallback authentication secret in code; a deployment should use a strong external secret and restrict allowed origins.",
        "The report preparation did not run an end-to-end or integration test, and the supplied archive does not include a formal test suite.",
    ]
    for item in limitations:
        add_body(doc, "• " + item, align=WD_ALIGN_PARAGRAPH.LEFT, size=11.5, after=4)

    add_heading(doc, "5.3 Future Scope", 2, "s5_3")
    future = [
        "Add supported retailer APIs or other approved data feeds, with source-specific rate and error handling.",
        "Record provenance for each price observation and separate observed values from generated or imported data.",
        "Improve product identity matching using normalized attributes such as model, storage, colour, and variant identifiers.",
        "Add automated tests for API validation, user ownership, alert triggers, and retailer failures, then record measured results.",
        "Add user-controlled alert preferences, notification history, and clearer email delivery status.",
        "Harden deployment configuration with restricted CORS origins, externally managed secrets, secure transport, and credential hygiene.",
        "Evaluate response time, data freshness, matching precision, and alert delivery against a documented sample set.",
    ]
    for item in future:
        add_body(doc, "• " + item, align=WD_ALIGN_PARAGRAPH.LEFT, size=11.5, after=4)

    doc.add_page_break()
    add_heading(doc, "REFERENCES", 1, "references")
    references = [
        "Meta Open Source, “Quick Start,” React Documentation. [Online]. Available: https://react.dev/learn. [Accessed: Dec. 3, 2026].",
        "Vite Team, “Getting Started,” Vite Guide. [Online]. Available: https://vite.dev/guide/. [Accessed: Dec. 3, 2026].",
        "OpenJS Foundation, “Introduction to Node.js,” Node.js Learn. [Online]. Available: https://nodejs.org/learn/getting-started/introduction-to-nodejs. [Accessed: Dec. 3, 2026].",
        "Express.js, “Routing,” Express Guide. [Online]. Available: https://expressjs.com/en/guide/routing/. [Accessed: Dec. 3, 2026].",
        "MongoDB, Inc., “MongoDB Manual Contents and Topic Guide,” MongoDB Manual. [Online]. Available: https://www.mongodb.com/docs/manual/contents/. [Accessed: Dec. 3, 2026].",
        "Mongoose, “Schemas,” Mongoose Documentation. [Online]. Available: https://mongoosejs.com/docs/guide.html. [Accessed: Dec. 3, 2026].",
        "Microsoft, “Installation,” Playwright Documentation. [Online]. Available: https://playwright.dev/docs/intro. [Accessed: Dec. 3, 2026].",
        "Nodemailer, “About Nodemailer,” Nodemailer Documentation. [Online]. Available: https://nodemailer.com/about/. [Accessed: Dec. 3, 2026].",
        "M. Jones, J. Bradley, and N. Sakimura, “JSON Web Token (JWT),” RFC 7519, Internet Engineering Task Force, May 2015. [Online]. Available: https://www.rfc-editor.org/rfc/rfc7519. [Accessed: Dec. 3, 2026].",
        "J. Patel and Prince, “PriceHunt project source code,” project archive supplied for this report, Dec. 2026. Main components include the React client, Express server, Mongoose models, retailer scrapers, and alert/deal utilities.",
    ]
    for i, ref in enumerate(references, 1):
        p = doc.add_paragraph(style="Body")
        p.paragraph_format.left_indent = Inches(0.3)
        p.paragraph_format.first_line_indent = Inches(-0.3)
        p.paragraph_format.space_after = Pt(10)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        r = p.add_run(f"[{i}] {ref}")
        set_run(r, size=12)


def main():
    create_diagrams()
    screens = redact_screenshots()
    doc = Document(TEMPLATE)
    tune_styles(doc)
    prepare_front_matter(doc)
    chapter1 = fill_front_lists(doc)
    remove_after_chapter_start(doc, chapter1)
    insert_chapters(doc, screens, chapter1)
    for sec in doc.sections:
        sec.page_width = Inches(8.5)
        sec.page_height = Inches(11)
        sec.top_margin = Inches(1)
        sec.bottom_margin = Inches(1)
        sec.left_margin = Inches(1)
        sec.right_margin = Inches(1)
        add_page_number(sec)
    if doc.sections:
        doc.sections[0].different_first_page_header_footer = True
    set_update_fields(doc)
    doc.core_properties.title = "PriceHunt: A Smart Product Price Comparison and Tracking Platform"
    doc.core_properties.subject = "Project Report, 4CP31 Project-I, Academic Year 2026–2027"
    doc.core_properties.author = "Jay Patel; Prince"
    doc.core_properties.keywords = "PriceHunt, price comparison, price history, price alerts, project report"
    doc.save(OUTPUT)
    print(f"Saved {OUTPUT}")
    print(f"Source template SHA-256: {hashlib.sha256(TEMPLATE.read_bytes()).hexdigest()}")
    print(f"Paragraphs: {len(doc.paragraphs)}; tables: {len(doc.tables)}; inline figures: {len(doc.inline_shapes)}")


if __name__ == "__main__":
    main()
