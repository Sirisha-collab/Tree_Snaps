"""PDF report generation with ReportLab (open source)."""
from __future__ import annotations

import io
import math
from datetime import datetime
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import (
    Flowable,
    Image,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

EMERALD = colors.HexColor("#047857")
EMERALD_DARK = colors.HexColor("#064e3b")
EMERALD_LIGHT = colors.HexColor("#d1fae5")
MINT = colors.HexColor("#ecfdf5")
EARTH = colors.HexColor("#92400e")
SAND = colors.HexColor("#fef3c7")
INK = colors.HexColor("#1f2937")
MUTED = colors.HexColor("#6b7280")

_REPLACE = {"≈": "~", "→": "->", "≥": ">=", "≤": "<=", "±": "+/-", "×": "x", "•": "-"}


def clean(text) -> str:
    """Escape for ReportLab markup and keep to the WinAnsi range of built-in fonts."""
    s = str(text or "")
    for a, b in _REPLACE.items():
        s = s.replace(a, b)
    s = s.encode("cp1252", "replace").decode("cp1252")
    return escape(s)


def _styles():
    ss = getSampleStyleSheet()
    return {
        "h1": ParagraphStyle("h1", parent=ss["Title"], fontName="Helvetica-Bold", fontSize=24,
                             textColor=EMERALD_DARK, leading=28, spaceAfter=2, alignment=0),
        "sci": ParagraphStyle("sci", fontName="Helvetica-Oblique", fontSize=13, textColor=EMERALD, leading=16),
        "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=13, textColor=EMERALD_DARK,
                             spaceBefore=12, spaceAfter=6, leading=16),
        "body": ParagraphStyle("body", fontName="Helvetica", fontSize=9.5, textColor=INK, leading=13.5),
        "small": ParagraphStyle("small", fontName="Helvetica", fontSize=8, textColor=MUTED, leading=11),
        "label": ParagraphStyle("label", fontName="Helvetica-Bold", fontSize=8, textColor=MUTED, leading=10),
        "value": ParagraphStyle("value", fontName="Helvetica-Bold", fontSize=10.5, textColor=INK, leading=13),
        "big": ParagraphStyle("big", fontName="Helvetica-Bold", fontSize=20, textColor=EARTH, leading=24),
        "center": ParagraphStyle("center", fontName="Helvetica", fontSize=8, textColor=MUTED, alignment=TA_CENTER),
    }


class Bar(Flowable):
    """Horizontal percentage bar."""

    def __init__(self, value: int, width: float, color=EMERALD, height: float = 7):
        super().__init__()
        self.value, self.width, self.height, self.color = value, width, height, color

    def wrap(self, *_):
        return self.width, self.height

    def draw(self):
        c = self.canv
        c.setFillColor(colors.HexColor("#e5e7eb"))
        c.roundRect(0, 0, self.width, self.height, self.height / 2, stroke=0, fill=1)
        c.setFillColor(self.color)
        w = max(self.height, self.width * max(0, min(100, self.value)) / 100)
        c.roundRect(0, 0, w, self.height, self.height / 2, stroke=0, fill=1)


class AgeRange(Flowable):
    """Timeline showing the estimated age range against the species lifespan."""

    def __init__(self, lo: int, hi: int, width: float):
        super().__init__()
        self.lo, self.hi, self.width, self.height = lo, hi, width, 34
        self.scale_max = max(50, math.ceil(hi * 1.4 / 50) * 50)

    def wrap(self, *_):
        return self.width, self.height

    def draw(self):
        c = self.canv
        y = 16
        c.setFillColor(colors.HexColor("#f5f5f4"))
        c.roundRect(0, y, self.width, 10, 5, stroke=0, fill=1)
        x0 = self.width * self.lo / self.scale_max
        x1 = self.width * self.hi / self.scale_max
        c.setFillColor(colors.HexColor("#d97706"))
        c.roundRect(x0, y, max(8, x1 - x0), 10, 5, stroke=0, fill=1)
        c.setFont("Helvetica", 7)
        c.setFillColor(MUTED)
        for i in range(0, 6):
            v = int(self.scale_max * i / 5)
            x = self.width * i / 5
            c.drawCentredString(min(max(x, 8), self.width - 8), 3, f"{v}y")


def _section(title: str, st) -> Paragraph:
    return Paragraph(clean(title), st["h2"])


def _bullets(items, st) -> list:
    return [Paragraph(f"<font color='#047857'><b>&#8226;</b></font>&nbsp;&nbsp;{clean(i)}", st["body"]) for i in items]


def _card(rows, width, bg=MINT, border=EMERALD_LIGHT) -> Table:
    t = Table(rows, colWidths=[width])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("BOX", (0, 0), (-1, -1), 0.6, border),
        ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def build_pdf(result: dict, image_bytes: bytes | None) -> bytes:
    buf = io.BytesIO()
    st = _styles()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm,
                            topMargin=30 * mm, bottomMargin=18 * mm,
                            title="TreeSnap AI Report", author="TreeSnap AI")
    W = doc.width
    ident, age, info = result["identification"], result["age"], result["tree_info"]
    fake = (result.get("authenticity") or {}).get("status") == "artificial"
    created = result.get("created_at", "")
    try:
        created_fmt = datetime.fromisoformat(created).strftime("%d %b %Y, %H:%M UTC")
    except ValueError:
        created_fmt = created

    def header_footer(canvas, _doc):
        canvas.saveState()
        pw, ph = A4
        canvas.setFillColor(EMERALD_DARK)
        canvas.rect(0, ph - 22 * mm, pw, 22 * mm, stroke=0, fill=1)
        canvas.setFillColor(EMERALD)
        canvas.rect(0, ph - 23.2 * mm, pw, 1.2 * mm, stroke=0, fill=1)
        canvas.setFillColor(colors.white)
        canvas.setFont("Helvetica-Bold", 16)
        canvas.drawString(16 * mm, ph - 13 * mm, "TreeSnap AI")
        canvas.setFont("Helvetica", 9)
        canvas.drawString(16 * mm, ph - 18 * mm, "Tree Identification & Age Estimation Report")
        canvas.drawRightString(pw - 16 * mm, ph - 13 * mm, created_fmt)
        canvas.drawRightString(pw - 16 * mm, ph - 18 * mm, f"Report ID: {result.get('id', '')[:12]}")
        canvas.setFillColor(MUTED)
        canvas.setFont("Helvetica", 7.5)
        canvas.drawString(16 * mm, 10 * mm,
                          "AI-generated estimate. Verify important decisions with a certified arborist.")
        canvas.drawRightString(pw - 16 * mm, 10 * mm, f"Page {_doc.page}")
        canvas.restoreState()

    story: list = []

    summary = result.get("summary")
    if summary:
        white = ParagraphStyle("qa", parent=st["body"], textColor=colors.white, fontSize=10.5, leading=15)
        big = ParagraphStyle("qa_big", parent=white, fontName="Helvetica-Bold", fontSize=14, leading=19)
        rows = [
            [Paragraph("<font color='#a7f3d0' size='8'><b>QUICK ANSWER</b></font>", white)],
            [Paragraph(clean(summary["sentence"]), big)],
            [Paragraph(f"<font color='#fde68a'><b>Age:</b></font> {clean(summary['age_text'])}{'' if summary.get('artificial') else ' (estimate)'}", white)],
        ]
        if summary.get("uses"):
            rows.append([Paragraph("<font color='#a7f3d0'><b>Uses:</b></font> " + clean(" | ".join(summary["uses"])), white)])
        auth = result.get("authenticity") or {}
        if auth.get("status") in {"artificial", "possibly_artificial"}:
            signs = auth.get("signs") or auth.get("opencv_reasons") or []
            label = "Artificial tree" if auth["status"] == "artificial" else "Possibly artificial"
            rows.append([Paragraph(f"<font color='#fecaca'><b>{label}:</b></font> " + clean("; ".join(signs[:4])), white)])
        qa = _card(rows, W, bg=EMERALD_DARK, border=EMERALD_DARK)
        story += [qa, Spacer(1, 10)]

    # ---- hero: photo + identity --------------------------------------------
    img_w = W * 0.42
    photo = Spacer(img_w, 10)
    if image_bytes:
        ir = ImageReader(io.BytesIO(image_bytes))
        iw, ih = ir.getSize()
        h = min(img_w * ih / iw, 95 * mm)
        photo = Image(io.BytesIO(image_bytes), width=h * iw / ih, height=h)

    conf = ident["confidence"]
    conf_color = EMERALD if conf >= 65 else (colors.HexColor("#d97706") if conf >= 45 else colors.HexColor("#dc2626"))
    right_w = W - img_w - 8 * mm
    taxonomy = Table(
        [[Paragraph("FAMILY", st["label"]), Paragraph("GENUS", st["label"]), Paragraph("SPECIES", st["label"])],
         [Paragraph(clean(ident["family"]), st["value"]),
          Paragraph(f"<i>{clean(ident['genus'])}</i>", st["value"]),
          Paragraph(f"<i>{clean(ident['species'])}</i>", st["value"])]],
        colWidths=[right_w / 3] * 3,
    )
    taxonomy.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 1)]))
    identity = [
        Paragraph(clean((result.get("summary") or {}).get("name") or ident["common_name"]), st["h1"]),
        Paragraph(clean(ident["scientific_name"]), st["sci"]),
        Spacer(1, 8),
        taxonomy,
        Spacer(1, 10),
        Paragraph(f"IDENTIFICATION CONFIDENCE &nbsp; <font color='#{conf_color.hexval()[2:]}'>"
                  f"{conf}% ({clean(ident['confidence_label'])})</font>", st["label"]),
        Spacer(1, 3), Bar(conf, right_w, conf_color), Spacer(1, 10),
        *([Paragraph("REAL OR ARTIFICIAL?", st["label"]), Paragraph("Artificial tree", st["big"])]
          if fake else [Paragraph("ESTIMATED AGE", st["label"]),
                        Paragraph(f"About {age.get('approx_years') or age['display']} years" if age.get("approx_years")
                                  else clean(age["display"]), st["big"])]),
        *([] if fake else [Paragraph(f"Likely range {clean(age['display'])} &middot; Reliability: {age['reliability']}% ({clean(age['reliability_label'])}) "
                  f"&middot; Life stage: {clean(age['life_stage']).title()}", st["small"]),]),
    ]
    also = (result.get("summary") or {}).get("also_called") or ident["other_common_names"]
    if also:
        identity += [Spacer(1, 6), Paragraph("Also called: " + clean(", ".join(also)), st["small"])]
    hero = Table([[photo, identity]], colWidths=[img_w + 8 * mm, right_w])
    hero.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    story += [hero, Spacer(1, 6)]

    if result.get("low_confidence") and result.get("guidance_message"):
        rows = [[Paragraph("<b>Low confidence – more photos recommended</b>", st["body"])],
                [Paragraph(clean(result["guidance_message"]), st["body"])]]
        rows += [[Paragraph("&#8226; " + clean(v["label"]), st["body"])] for v in result.get("requested_views", [])]
        story.append(_card(rows, W, bg=SAND, border=colors.HexColor("#fcd34d")))

    if ident.get("confidence_rationale") or ident.get("key_features"):
        story.append(_section("Why this identification", st))
        if ident.get("confidence_rationale"):
            story.append(Paragraph(clean(ident["confidence_rationale"]), st["body"]))
        story += _bullets(ident.get("key_features", []), st)

    # ---- age -----------------------------------------------------------------
    age_block = [_section("Age estimation", st),
                 AgeRange(age["min_years"], age["max_years"], W), Spacer(1, 4)]
    facts = [
        ("Method", age["method_label"]),
        ("Growth factor", f"{age['growth_factor']['min']}–{age['growth_factor']['max']} years per inch of diameter"
                          f" ({age['growth_rate']} growth)"),
    ]
    if age.get("circumference_cm"):
        facts.append(("Measured circumference", f"{age['circumference_cm']:.0f} cm"))
    if age.get("trunk_diameter_cm"):
        d = age["trunk_diameter_cm"]
        facts.append(("Trunk diameter", f"{d['min']} cm" if d["measured"] else f"~{d['min']}–{d['max']} cm (visual)"))
    t = Table([[Paragraph(clean(k), st["label"]), Paragraph(clean(v), st["body"])] for k, v in facts],
              colWidths=[38 * mm, W - 38 * mm])
    t.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
    age_block += [t, Spacer(1, 4)]
    age_block += _bullets(age.get("indicators", []), st)
    age_block += [Spacer(1, 6), _card([[Paragraph("<b>Important:</b> " + clean(age["disclaimer"]), st["small"])]], W,
                                     bg=colors.HexColor("#fafaf9"), border=colors.HexColor("#e7e5e4"))]
    if not fake:
        story.append(KeepTogether(age_block))

    # ---- tree info -------------------------------------------------------------
    story.append(_section("Tree profile", st))
    if info.get("description"):
        story += [Paragraph(clean(info["description"]), st["body"]), Spacer(1, 6)]
    stats = [("Typical lifespan", info["typical_lifespan"]), ("Typical height", info["typical_height"]),
             ("Native range", info["native_range"]), ("Conservation", info["conservation_status"])]
    cells = [[Paragraph(clean(k.upper()), st["label"]), Paragraph(clean(v), st["body"])] for k, v in stats]
    grid = Table([cells[0] + cells[1], cells[2] + cells[3]], colWidths=[28 * mm, W / 2 - 28 * mm] * 2)
    grid.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), MINT), ("BOX", (0, 0), (-1, -1), 0.5, EMERALD_LIGHT),
        ("INNERGRID", (0, 0), (-1, -1), 0.3, EMERALD_LIGHT), ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(grid)

    ch = info.get("characteristics", {})
    rows = [[Paragraph(clean(k.replace("_", " ").title()), st["label"]), Paragraph(clean(v), st["body"])]
            for k, v in ch.items() if v]
    if rows:
        story.append(_section("Characteristics", st))
        ct = Table(rows, colWidths=[28 * mm, W - 28 * mm])
        ct.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0),
                                ("LINEBELOW", (0, 0), (-1, -2), 0.3, colors.HexColor("#e5e7eb"))]))
        story.append(ct)

    if info.get("environmental_benefits"):
        story.append(_section("Environmental benefits", st))
        story += _bullets(info["environmental_benefits"], st)
    if info.get("wildlife_value"):
        story += [Spacer(1, 3), Paragraph("<b>Wildlife:</b> " + clean(info["wildlife_value"]), st["body"])]

    def why_when_rows(items, title_key, edible_flag=False):
        rows = []
        for u in items:
            if isinstance(u, str):
                u = {title_key: u}
            title = clean(u.get(title_key, ""))
            if u.get("part") and title_key == "use":
                title += f" <font color='#6b7280'>({clean(u['part'])})</font>"
            if edible_flag:
                tag = "<font color='#047857'>Edible</font>" if u.get("edible") else "<font color='#dc2626'>Not edible</font>"
                title += f" &nbsp;{tag}"
            lines = [Paragraph(f"<b>{title}</b>", st["body"])]
            if u.get("why"):
                lines.append(Paragraph(f"<font color='#047857'><b>Why:</b></font> {clean(u['why'])}", st["body"]))
            if u.get("when"):
                lines.append(Paragraph(f"<font color='#92400e'><b>When:</b></font> {clean(u['when'])}", st["body"]))
            rows.append([lines])
        t = Table(rows, colWidths=[W])
        t.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 4),
                               ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                               ("LINEBELOW", (0, 0), (-1, -2), 0.3, colors.HexColor("#e5e7eb"))]))
        return t

    if info.get("medicinal_uses"):
        story.append(_section("Medicinal & traditional uses", st))
        story.append(why_when_rows(info["medicinal_uses"], "use"))
        story += [Spacer(1, 3), Paragraph(clean(info["medical_disclaimer"]), st["small"])]

    ed = info.get("edibility") or {}
    if ed.get("parts") or ed.get("summary"):
        story.append(_section(f"Is it edible? - {ed.get('verdict', 'unknown').title()}", st))
        if ed.get("summary"):
            story += [Paragraph(clean(ed["summary"]), st["body"]), Spacer(1, 4)]
        if ed.get("parts"):
            story.append(why_when_rows(ed["parts"], "part", edible_flag=True))
        story += [Spacer(1, 3), Paragraph(clean(ed.get("disclaimer", "")), st["small"])]
    if info.get("toxicity_warning"):
        story += [Spacer(1, 6), _card([[Paragraph("<b>Toxicity warning:</b> " + clean(info["toxicity_warning"]), st["body"])]],
                                     W, bg=colors.HexColor("#fef2f2"), border=colors.HexColor("#fecaca"))]

    if ident.get("lookalike_checks"):
        story.append(_section("How it was told apart from look-alikes", st))
        rows = [[Paragraph("<b>Feature</b>", st["label"]), Paragraph("<b>Seen in photo</b>", st["label"]),
                 Paragraph("<b>Points to</b>", st["label"])]]
        for c in ident["lookalike_checks"]:
            rows.append([Paragraph(clean(c["feature"]), st["body"]), Paragraph(clean(c["observed"]), st["body"]),
                         Paragraph(f"<i>{clean(c['supports'])}</i>", st["body"])])
        lt = Table(rows, colWidths=[32 * mm, W - 82 * mm, 50 * mm])
        lt.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0),
                                ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.HexColor("#e5e7eb"))]))
        story.append(lt)

    if ident.get("alternatives"):
        story.append(_section("Similar species to rule out", st))
        rows = [[Paragraph("<b>Species</b>", st["label"]), Paragraph("<b>Match</b>", st["label"]),
                 Paragraph("<b>How to tell apart</b>", st["label"])]]
        for a in ident["alternatives"]:
            rows.append([Paragraph(f"{clean(a['common_name'])}<br/><i>{clean(a['scientific_name'])}</i>", st["body"]),
                         Paragraph(f"{a['confidence']}%", st["body"]),
                         Paragraph(clean(a["distinguishing_tip"]), st["body"])])
        at = Table(rows, colWidths=[52 * mm, 16 * mm, W - 68 * mm])
        at.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0),
                                ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.HexColor("#e5e7eb"))]))
        story.append(at)

    if info.get("fun_fact"):
        story += [Spacer(1, 10), _card([[Paragraph("<b>Did you know?</b> " + clean(info["fun_fact"]), st["body"])]], W)]

    story.append(_section("Photo quality", st))
    story.append(Paragraph(f"Overall photo quality score: <b>{result['photo_quality_score']}/100</b> "
                           f"&middot; Photos analysed: {len(result.get('photos', []))} "
                           f"&middot; AI model: {clean(result.get('model', ''))}", st["body"]))
    story += _bullets(result.get("photo_quality_issues", []), st)

    doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)
    return buf.getvalue()
