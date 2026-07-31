from __future__ import annotations

import html
import re
from pathlib import Path

from docx import Document
from docx.document import Document as _Document
from docx.oxml.ns import qn
from docx.table import Table as DocxTable
from docx.text.paragraph import Paragraph as DocxParagraph
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    Image,
    KeepTogether,
    PageBreak,
    PageTemplate,
    Paragraph,
    Preformatted,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[2]
INPUT_DOCX = ROOT / "docs" / "EventSphere_Complete_Project_Documentation.docx"
OUTPUT_PDF = ROOT / "output" / "pdf" / "EventSphere_Complete_Project_Documentation.pdf"
EXTRACT_DIR = ROOT / "docs" / "complete-documentation" / "qa" / "pdf-images"
EXTRACT_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_PDF.parent.mkdir(parents=True, exist_ok=True)

INK = colors.HexColor("#17161D")
CHARCOAL = colors.HexColor("#242229")
MUTED = colors.HexColor("#66646D")
BLUE = colors.HexColor("#2E74B5")
DARK_BLUE = colors.HexColor("#1F4D78")
LIME = colors.HexColor("#B9FF4A")
PURPLE = colors.HexColor("#6656E8")
PALE_BLUE = colors.HexColor("#E8EEF5")
LINE = colors.HexColor("#DAD9DE")
WHITE = colors.white


def register_fonts():
    paths = {
        "Calibri": "C:/Windows/Fonts/calibri.ttf",
        "Calibri-Bold": "C:/Windows/Fonts/calibrib.ttf",
        "Calibri-Italic": "C:/Windows/Fonts/calibrii.ttf",
        "Calibri-BoldItalic": "C:/Windows/Fonts/calibriz.ttf",
        "Consolas": "C:/Windows/Fonts/consola.ttf",
    }
    for name, path in paths.items():
        if Path(path).exists():
            pdfmetrics.registerFont(TTFont(name, path))
    if "Calibri" in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFontFamily(
            "Calibri",
            normal="Calibri",
            bold="Calibri-Bold" if "Calibri-Bold" in pdfmetrics.getRegisteredFontNames() else "Calibri",
            italic="Calibri-Italic" if "Calibri-Italic" in pdfmetrics.getRegisteredFontNames() else "Calibri",
            boldItalic="Calibri-BoldItalic" if "Calibri-BoldItalic" in pdfmetrics.getRegisteredFontNames() else "Calibri",
        )


register_fonts()
BODY_FONT = "Calibri" if "Calibri" in pdfmetrics.getRegisteredFontNames() else "Helvetica"
BOLD_FONT = "Calibri-Bold" if "Calibri-Bold" in pdfmetrics.getRegisteredFontNames() else "Helvetica-Bold"
ITALIC_FONT = "Calibri-Italic" if "Calibri-Italic" in pdfmetrics.getRegisteredFontNames() else "Helvetica-Oblique"
CODE_FONT = "Consolas" if "Consolas" in pdfmetrics.getRegisteredFontNames() else "Courier"


def iter_block_items(parent):
    if isinstance(parent, _Document):
        parent_element = parent.element.body
    else:
        raise TypeError("Only full Document input is supported")
    for child in parent_element.iterchildren():
        if child.tag == qn("w:p"):
            yield DocxParagraph(child, parent)
        elif child.tag == qn("w:tbl"):
            yield DocxTable(child, parent)


def build_numbering_map(doc: Document):
    numbering = doc.part.numbering_part.element
    abstract_formats = {}
    for abstract in numbering.findall(qn("w:abstractNum")):
        abstract_id = abstract.get(qn("w:abstractNumId"))
        level = abstract.find(qn("w:lvl"))
        num_fmt = level.find(qn("w:numFmt")) if level is not None else None
        abstract_formats[abstract_id] = num_fmt.get(qn("w:val")) if num_fmt is not None else "decimal"
    num_formats = {}
    for num in numbering.findall(qn("w:num")):
        num_id = num.get(qn("w:numId"))
        abstract_ref = num.find(qn("w:abstractNumId"))
        abstract_id = abstract_ref.get(qn("w:val")) if abstract_ref is not None else None
        num_formats[num_id] = abstract_formats.get(abstract_id, "decimal")
    return num_formats


def paragraph_num_id(paragraph: DocxParagraph):
    p_pr = paragraph._p.pPr
    if p_pr is None:
        return None
    num_pr = p_pr.find(qn("w:numPr"))
    if num_pr is None:
        return None
    num_id = num_pr.find(qn("w:numId"))
    return num_id.get(qn("w:val")) if num_id is not None else None


def contains_page_break(paragraph: DocxParagraph):
    return bool(paragraph._p.xpath(".//w:br[@w:type='page']"))


def has_page_break_before(paragraph: DocxParagraph):
    p_pr = paragraph._p.pPr
    if p_pr is None:
        return False
    marker = p_pr.find(qn("w:pageBreakBefore"))
    return marker is not None and marker.get(qn("w:val"), "true") != "false"


def paragraph_shading(paragraph: DocxParagraph):
    p_pr = paragraph._p.pPr
    if p_pr is None:
        return None
    shading = p_pr.find(qn("w:shd"))
    if shading is None:
        return None
    return shading.get(qn("w:fill"))


def rich_text(paragraph: DocxParagraph):
    chunks = []
    for run in paragraph.runs:
        value = html.escape(run.text or "").replace("\n", "<br/>")
        if not value:
            continue
        if run.bold:
            value = f"<b>{value}</b>"
        if run.italic:
            value = f"<i>{value}</i>"
        chunks.append(value)
    if chunks:
        return "".join(chunks)
    return html.escape(paragraph.text or "")


def extract_images(paragraph: DocxParagraph, doc: Document, index_start: int):
    images = []
    current = index_start
    for blip in paragraph._p.xpath(".//a:blip"):
        relationship_id = blip.get(qn("r:embed"))
        if not relationship_id:
            continue
        part = doc.part.related_parts[relationship_id]
        content_type = getattr(part, "content_type", "image/png")
        suffix = ".jpg" if "jpeg" in content_type else ".png"
        path = EXTRACT_DIR / f"embedded-{current:03d}{suffix}"
        path.write_bytes(part.blob)
        images.append(path)
        current += 1
    return images, current


def image_flowable(path: Path):
    from PIL import Image as PILImage

    with PILImage.open(path) as source:
        width, height = source.size
    max_width = 6.25 * inch
    max_height = 5.15 * inch
    scale = min(max_width / width, max_height / height)
    flowable = Image(str(path), width=width * scale, height=height * scale)
    flowable.hAlign = "CENTER"
    return flowable


def cell_text(cell):
    lines = [paragraph.text.strip() for paragraph in cell.paragraphs if paragraph.text.strip()]
    return "<br/>".join(html.escape(value) for value in lines)


def docx_table_to_reportlab(table: DocxTable, styles):
    data = []
    for row_index, row in enumerate(table.rows):
        row_data = []
        for cell in row.cells:
            style = styles["table_header"] if row_index == 0 else styles["table_body"]
            row_data.append(Paragraph(cell_text(cell) or " ", style))
        data.append(row_data)

    grid = table._tbl.tblGrid
    widths_dxa = [int(col.get(qn("w:w"))) for col in grid.findall(qn("w:gridCol"))]
    col_widths = [value / 20 for value in widths_dxa]
    font_size = 7.25 if len(data) > 24 else 8.1
    result = Table(data, colWidths=col_widths, repeatRows=1, splitByRow=1, hAlign="LEFT")
    result.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), PALE_BLUE),
                ("TEXTCOLOR", (0, 0), (-1, -1), INK),
                ("FONTNAME", (0, 0), (-1, 0), BOLD_FONT),
                ("FONTNAME", (0, 1), (-1, -1), BODY_FONT),
                ("FONTSIZE", (0, 0), (-1, -1), font_size),
                ("LEADING", (0, 0), (-1, -1), font_size + 2),
                ("GRID", (0, 0), (-1, -1), 0.45, LINE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    return result


class EventSpherePdf(BaseDocTemplate):
    def __init__(self, filename, **kwargs):
        super().__init__(filename, **kwargs)
        frame = Frame(
            self.leftMargin,
            self.bottomMargin,
            self.width,
            self.height,
            leftPadding=0,
            rightPadding=0,
            topPadding=0,
            bottomPadding=0,
            id="content",
        )
        self.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=self.draw_page)])
        self._bookmark_index = 0

    def draw_page(self, canvas, document):
        canvas.saveState()
        canvas.setTitle("EventSphere Management - Complete Project Documentation")
        canvas.setAuthor("EventSphere Project Team")
        if document.page > 1:
            canvas.setFont(BOLD_FONT, 7.8)
            canvas.setFillColor(MUTED)
            canvas.drawRightString(
                LETTER[0] - self.rightMargin,
                LETTER[1] - 32,
                "EVENTSPHERE  |  COMPLETE PROJECT DOCUMENTATION",
            )
            canvas.setFont(BODY_FONT, 8.5)
            canvas.drawString(self.leftMargin, 28, "EventSphere Management")
            canvas.drawRightString(LETTER[0] - self.rightMargin, 28, f"Page {document.page}")
        canvas.restoreState()

    def afterFlowable(self, flowable):
        if isinstance(flowable, Paragraph) and flowable.style.name in ("H1", "H2"):
            level = 0 if flowable.style.name == "H1" else 1
            self._bookmark_index += 1
            key = f"heading-{self._bookmark_index}"
            self.canv.bookmarkPage(key)
            plain_text = re.sub(r"<[^>]+>", "", flowable.getPlainText())
            self.canv.addOutlineEntry(plain_text, key, level=level, closed=False)


def make_styles():
    styles = getSampleStyleSheet()
    result = {}
    result["body"] = ParagraphStyle(
        "Body",
        parent=styles["BodyText"],
        fontName=BODY_FONT,
        fontSize=10.2,
        leading=13.2,
        textColor=INK,
        spaceAfter=6,
    )
    result["H1"] = ParagraphStyle(
        "H1",
        parent=result["body"],
        fontName=BOLD_FONT,
        fontSize=16,
        leading=19,
        textColor=BLUE,
        spaceBefore=18,
        spaceAfter=10,
        keepWithNext=True,
    )
    result["H2"] = ParagraphStyle(
        "H2",
        parent=result["body"],
        fontName=BOLD_FONT,
        fontSize=13,
        leading=16,
        textColor=BLUE,
        spaceBefore=14,
        spaceAfter=7,
        keepWithNext=True,
    )
    result["H3"] = ParagraphStyle(
        "H3",
        parent=result["body"],
        fontName=BOLD_FONT,
        fontSize=12,
        leading=15,
        textColor=DARK_BLUE,
        spaceBefore=10,
        spaceAfter=5,
        keepWithNext=True,
    )
    result["cover_kicker"] = ParagraphStyle(
        "CoverKicker",
        fontName=BOLD_FONT,
        fontSize=10,
        leading=12,
        textColor=PURPLE,
        alignment=TA_CENTER,
        spaceAfter=18,
    )
    result["cover_title"] = ParagraphStyle(
        "CoverTitle",
        fontName=BOLD_FONT,
        fontSize=30,
        leading=34,
        textColor=INK,
        alignment=TA_CENTER,
        spaceAfter=8,
    )
    result["cover_subtitle"] = ParagraphStyle(
        "CoverSubtitle",
        fontName=BODY_FONT,
        fontSize=15,
        leading=19,
        textColor=MUTED,
        alignment=TA_CENTER,
        spaceAfter=8,
    )
    result["cover_scope"] = ParagraphStyle(
        "CoverScope",
        fontName=BOLD_FONT,
        fontSize=9.5,
        leading=12,
        textColor=DARK_BLUE,
        alignment=TA_CENTER,
        spaceAfter=22,
    )
    result["cover_meta"] = ParagraphStyle(
        "CoverMeta",
        fontName=BODY_FONT,
        fontSize=9,
        leading=11,
        textColor=MUTED,
        alignment=TA_CENTER,
        spaceAfter=0,
    )
    result["caption"] = ParagraphStyle(
        "Caption",
        fontName=ITALIC_FONT,
        fontSize=8.5,
        leading=10.5,
        textColor=MUTED,
        alignment=TA_CENTER,
        spaceBefore=4,
        spaceAfter=10,
    )
    result["bullet"] = ParagraphStyle(
        "BulletBody",
        parent=result["body"],
        leftIndent=18,
        firstLineIndent=-10,
        bulletIndent=4,
        spaceAfter=4,
    )
    result["number"] = ParagraphStyle(
        "NumberBody",
        parent=result["body"],
        leftIndent=22,
        firstLineIndent=-14,
        bulletIndent=2,
        spaceAfter=4,
    )
    result["code"] = ParagraphStyle(
        "Code",
        fontName=CODE_FONT,
        fontSize=7.8,
        leading=10,
        textColor=CHARCOAL,
        leftIndent=8,
        rightIndent=8,
        spaceBefore=4,
        spaceAfter=8,
        backColor=colors.HexColor("#F3F4F6"),
        borderPadding=7,
    )
    result["callout"] = ParagraphStyle(
        "Callout",
        parent=result["body"],
        fontSize=9.6,
        leading=12,
        leftIndent=8,
        rightIndent=8,
        spaceAfter=0,
    )
    result["table_header"] = ParagraphStyle(
        "TableHeader",
        fontName=BOLD_FONT,
        fontSize=8,
        leading=10,
        textColor=INK,
    )
    result["table_body"] = ParagraphStyle(
        "TableBody",
        fontName=BODY_FONT,
        fontSize=8,
        leading=10,
        textColor=INK,
    )
    result["end"] = ParagraphStyle(
        "End",
        fontName=BOLD_FONT,
        fontSize=10,
        leading=12,
        textColor=PURPLE,
        alignment=TA_CENTER,
        spaceBefore=18,
    )
    return result


def build_pdf():
    source = Document(INPUT_DOCX)
    styles = make_styles()
    numbering_formats = build_numbering_map(source)
    counters = {}
    story = []
    pending_image = None
    image_index = 1

    def flush_image():
        nonlocal pending_image
        if pending_image is not None:
            story.append(pending_image)
            story.append(Spacer(1, 5))
            pending_image = None

    blocks = list(iter_block_items(source))
    for block in blocks:
        if isinstance(block, DocxTable):
            flush_image()
            story.append(docx_table_to_reportlab(block, styles))
            story.append(Spacer(1, 8))
            continue

        paragraph = block
        style_name = paragraph.style.name if paragraph.style else "Normal"
        text = paragraph.text.strip()
        images, image_index = extract_images(paragraph, source, image_index)

        if images:
            flush_image()
            image_items = [image_flowable(path) for path in images]
            pending_image = KeepTogether(image_items)
            if not text:
                continue

        if style_name == "Caption":
            caption = Paragraph(rich_text(paragraph), styles["caption"])
            if pending_image is not None:
                story.append(KeepTogether([pending_image, caption]))
                story.append(Spacer(1, 2))
                pending_image = None
            else:
                story.append(caption)
            continue

        flush_image()

        if contains_page_break(paragraph) and not text:
            if not story or not isinstance(story[-1], PageBreak):
                story.append(PageBreak())
            continue

        if has_page_break_before(paragraph):
            if not story or not isinstance(story[-1], PageBreak):
                story.append(PageBreak())

        if not text:
            story.append(Spacer(1, 3))
            continue

        if text == "COMPLETE PROJECT DOCUMENTATION":
            story.append(Paragraph(html.escape(text), styles["cover_kicker"]))
            continue
        if text == "EventSphere Management" and len(story) < 8:
            story.append(Paragraph(html.escape(text), styles["cover_title"]))
            continue
        if text == "End-to-end MERN event and expo management platform":
            story.append(Paragraph(html.escape(text), styles["cover_subtitle"]))
            continue
        if text.startswith("Functional specification |"):
            story.append(Paragraph(html.escape(text), styles["cover_scope"]))
            continue
        if text.startswith("Version 1.0"):
            story.append(Paragraph(html.escape(text), styles["cover_meta"]))
            continue
        if text == "END OF DOCUMENT":
            story.append(Paragraph(text, styles["end"]))
            continue

        if style_name == "Heading 1":
            story.append(Paragraph(rich_text(paragraph), styles["H1"]))
            continue
        if style_name == "Heading 2":
            story.append(Paragraph(rich_text(paragraph), styles["H2"]))
            continue
        if style_name == "Heading 3":
            story.append(Paragraph(rich_text(paragraph), styles["H3"]))
            continue
        if style_name == "Code Block":
            story.append(Preformatted(paragraph.text, styles["code"]))
            continue

        shading = paragraph_shading(paragraph)
        if shading:
            background = colors.HexColor(f"#{shading}") if re.fullmatch(r"[0-9A-Fa-f]{6}", shading) else colors.HexColor("#F4F4F2")
            callout = Table([[Paragraph(rich_text(paragraph), styles["callout"])]], colWidths=[6.5 * inch])
            callout.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, -1), background),
                        ("BOX", (0, 0), (-1, -1), 0.5, LINE),
                        ("LINEBEFORE", (0, 0), (0, -1), 3, PURPLE),
                        ("LEFTPADDING", (0, 0), (-1, -1), 10),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                        ("TOPPADDING", (0, 0), (-1, -1), 8),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                    ]
                )
            )
            story.append(callout)
            story.append(Spacer(1, 8))
            continue

        num_id = paragraph_num_id(paragraph)
        if num_id is not None:
            number_format = numbering_formats.get(num_id, "decimal")
            if number_format == "bullet":
                story.append(Paragraph(rich_text(paragraph), styles["bullet"], bulletText="•"))
            else:
                counters[num_id] = counters.get(num_id, 0) + 1
                story.append(Paragraph(rich_text(paragraph), styles["number"], bulletText=f"{counters[num_id]}."))
            continue

        story.append(Paragraph(rich_text(paragraph), styles["body"]))

    flush_image()
    pdf = EventSpherePdf(
        str(OUTPUT_PDF),
        pagesize=LETTER,
        leftMargin=1 * inch,
        rightMargin=1 * inch,
        topMargin=0.72 * inch,
        bottomMargin=0.65 * inch,
        title="EventSphere Management - Complete Project Documentation",
        author="EventSphere Project Team",
        subject="Functional, technical, operational, and testing documentation",
    )
    pdf.build(story)
    print(OUTPUT_PDF)


if __name__ == "__main__":
    build_pdf()
