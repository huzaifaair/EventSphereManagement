from __future__ import annotations

from datetime import date
from pathlib import Path
from typing import Iterable, Sequence

from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[2]
WORK_DIR = ROOT / "docs" / "complete-documentation"
SCREENSHOT_DIR = WORK_DIR / "screenshots"
ASSET_DIR = WORK_DIR / "assets"
OUTPUT_DOCX = ROOT / "docs" / "EventSphere_Complete_Project_Documentation.docx"

ASSET_DIR.mkdir(parents=True, exist_ok=True)

# Selected preset: compact_reference_guide.
PAGE_WIDTH_DXA = 9360
TABLE_INDENT_DXA = 120
BODY_FONT = "Calibri"
BODY_SIZE = 11
BODY_AFTER = 6
BODY_LINE = 1.25
H1_SIZE, H1_BEFORE, H1_AFTER = 16, 18, 10
H2_SIZE, H2_BEFORE, H2_AFTER = 13, 14, 7
H3_SIZE, H3_BEFORE, H3_AFTER = 12, 10, 5

# EventSphere brand override, applied consistently to cover, callouts, and figures.
INK = "17161D"
CHARCOAL = "242229"
MUTED = "66646D"
LIGHT = "F4F4F2"
LINE = "DAD9DE"
BLUE = "2E74B5"
DARK_BLUE = "1F4D78"
LIME = "B9FF4A"
PURPLE = "6656E8"
PALE_BLUE = "E8EEF5"
PALE_LIME = "F2FFD9"
WHITE = "FFFFFF"
RED = "9B1C1C"
GOLD = "7A5A00"


def rgb(hex_value: str) -> RGBColor:
    return RGBColor.from_string(hex_value)


def set_run_font(
    run,
    name: str = BODY_FONT,
    size: float | None = None,
    color: str | None = None,
    bold: bool | None = None,
    italic: bool | None = None,
):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    if size is not None:
        run.font.size = Pt(size)
    if color:
        run.font.color.rgb = rgb(color)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic


def set_cell_shading(cell, fill: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)
    shd.set(qn("w:val"), "clear")


def set_cell_margins(cell, top=80, start=120, bottom=80, end=120):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_geometry(table, widths_in: Sequence[float], indent_dxa: int = TABLE_INDENT_DXA):
    widths_dxa = [round(value * 1440) for value in widths_in]
    total = sum(widths_dxa)
    if total != PAGE_WIDTH_DXA:
        widths_dxa[-1] += PAGE_WIDTH_DXA - total

    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    tbl_pr = table._tbl.tblPr

    layout = tbl_pr.find(qn("w:tblLayout"))
    if layout is None:
        layout = OxmlElement("w:tblLayout")
        tbl_pr.append(layout)
    layout.set(qn("w:type"), "fixed")

    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:w"), str(PAGE_WIDTH_DXA))
    tbl_w.set(qn("w:type"), "dxa")

    tbl_ind = tbl_pr.find(qn("w:tblInd"))
    if tbl_ind is None:
        tbl_ind = OxmlElement("w:tblInd")
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn("w:w"), str(indent_dxa))
    tbl_ind.set(qn("w:type"), "dxa")

    grid = table._tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths_dxa:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)

    for row in table.rows:
        for index, cell in enumerate(row.cells):
            cell.width = Inches(widths_dxa[index] / 1440)
            tc_w = cell._tc.get_or_add_tcPr().find(qn("w:tcW"))
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                cell._tc.get_or_add_tcPr().append(tc_w)
            tc_w.set(qn("w:w"), str(widths_dxa[index]))
            tc_w.set(qn("w:type"), "dxa")
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    marker = OxmlElement("w:tblHeader")
    marker.set(qn("w:val"), "true")
    tr_pr.append(marker)


def set_keep_with_next(paragraph, value=True):
    paragraph.paragraph_format.keep_with_next = value


def add_field(paragraph, instruction: str):
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), instruction)
    run = OxmlElement("w:r")
    props = OxmlElement("w:rPr")
    fonts = OxmlElement("w:rFonts")
    fonts.set(qn("w:ascii"), BODY_FONT)
    fonts.set(qn("w:hAnsi"), BODY_FONT)
    color = OxmlElement("w:color")
    color.set(qn("w:val"), MUTED)
    size = OxmlElement("w:sz")
    size.set(qn("w:val"), "18")
    props.extend([fonts, color, size])
    text = OxmlElement("w:t")
    text.text = "1"
    run.extend([props, text])
    field.append(run)
    paragraph._p.append(field)


def add_numbering_definition(doc: Document, kind: str) -> int:
    numbering = doc.part.numbering_part.element
    abstract_ids = [
        int(node.get(qn("w:abstractNumId")))
        for node in numbering.findall(qn("w:abstractNum"))
    ]
    num_ids = [int(node.get(qn("w:numId"))) for node in numbering.findall(qn("w:num"))]
    abstract_id = (max(abstract_ids) + 1) if abstract_ids else 1
    num_id = (max(num_ids) + 1) if num_ids else 1

    abstract = OxmlElement("w:abstractNum")
    abstract.set(qn("w:abstractNumId"), str(abstract_id))
    multi = OxmlElement("w:multiLevelType")
    multi.set(qn("w:val"), "singleLevel")
    abstract.append(multi)

    level = OxmlElement("w:lvl")
    level.set(qn("w:ilvl"), "0")
    start = OxmlElement("w:start")
    start.set(qn("w:val"), "1")
    num_fmt = OxmlElement("w:numFmt")
    num_fmt.set(qn("w:val"), "bullet" if kind == "bullet" else "decimal")
    level_text = OxmlElement("w:lvlText")
    level_text.set(qn("w:val"), "•" if kind == "bullet" else "%1.")
    justification = OxmlElement("w:lvlJc")
    justification.set(qn("w:val"), "left")

    p_pr = OxmlElement("w:pPr")
    tabs = OxmlElement("w:tabs")
    tab = OxmlElement("w:tab")
    tab.set(qn("w:val"), "num")
    tab.set(qn("w:pos"), "540")
    tabs.append(tab)
    indent = OxmlElement("w:ind")
    indent.set(qn("w:left"), "540")
    indent.set(qn("w:hanging"), "271")
    spacing = OxmlElement("w:spacing")
    spacing.set(qn("w:after"), "80")
    spacing.set(qn("w:line"), "300")
    spacing.set(qn("w:lineRule"), "auto")
    p_pr.extend([tabs, indent, spacing])

    r_pr = OxmlElement("w:rPr")
    fonts = OxmlElement("w:rFonts")
    fonts.set(qn("w:ascii"), BODY_FONT)
    fonts.set(qn("w:hAnsi"), BODY_FONT)
    r_pr.append(fonts)

    level.extend([start, num_fmt, level_text, justification, p_pr, r_pr])
    abstract.append(level)
    numbering.append(abstract)

    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(num_id))
    abstract_ref = OxmlElement("w:abstractNumId")
    abstract_ref.set(qn("w:val"), str(abstract_id))
    num.append(abstract_ref)
    numbering.append(num)
    return num_id


def apply_numbering(paragraph, num_id: int):
    p_pr = paragraph._p.get_or_add_pPr()
    num_pr = p_pr.find(qn("w:numPr"))
    if num_pr is None:
        num_pr = OxmlElement("w:numPr")
        p_pr.append(num_pr)
    ilvl = OxmlElement("w:ilvl")
    ilvl.set(qn("w:val"), "0")
    num_id_element = OxmlElement("w:numId")
    num_id_element.set(qn("w:val"), str(num_id))
    num_pr.extend([ilvl, num_id_element])


def configure_styles(doc: Document):
    normal = doc.styles["Normal"]
    normal.font.name = BODY_FONT
    normal._element.rPr.rFonts.set(qn("w:ascii"), BODY_FONT)
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), BODY_FONT)
    normal.font.size = Pt(BODY_SIZE)
    normal.font.color.rgb = rgb(INK)
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(BODY_AFTER)
    normal.paragraph_format.line_spacing = BODY_LINE

    for style_name, size, color, before, after in (
        ("Heading 1", H1_SIZE, BLUE, H1_BEFORE, H1_AFTER),
        ("Heading 2", H2_SIZE, BLUE, H2_BEFORE, H2_AFTER),
        ("Heading 3", H3_SIZE, DARK_BLUE, H3_BEFORE, H3_AFTER),
    ):
        style = doc.styles[style_name]
        style.font.name = BODY_FONT
        style._element.rPr.rFonts.set(qn("w:ascii"), BODY_FONT)
        style._element.rPr.rFonts.set(qn("w:hAnsi"), BODY_FONT)
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = rgb(color)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True
        style.paragraph_format.keep_together = True

    if "Document Subtitle" not in doc.styles:
        subtitle = doc.styles.add_style("Document Subtitle", WD_STYLE_TYPE.PARAGRAPH)
    else:
        subtitle = doc.styles["Document Subtitle"]
    subtitle.font.name = BODY_FONT
    subtitle._element.rPr.rFonts.set(qn("w:ascii"), BODY_FONT)
    subtitle._element.rPr.rFonts.set(qn("w:hAnsi"), BODY_FONT)
    subtitle.font.size = Pt(15)
    subtitle.font.color.rgb = rgb(MUTED)
    subtitle.paragraph_format.space_after = Pt(16)

    caption = doc.styles["Caption"]
    caption.font.name = BODY_FONT
    caption._element.rPr.rFonts.set(qn("w:ascii"), BODY_FONT)
    caption._element.rPr.rFonts.set(qn("w:hAnsi"), BODY_FONT)
    caption.font.size = Pt(9)
    caption.font.italic = True
    caption.font.color.rgb = rgb(MUTED)
    caption.paragraph_format.space_before = Pt(4)
    caption.paragraph_format.space_after = Pt(10)
    caption.paragraph_format.keep_together = True

    if "Code Block" not in doc.styles:
        code = doc.styles.add_style("Code Block", WD_STYLE_TYPE.PARAGRAPH)
    else:
        code = doc.styles["Code Block"]
    code.font.name = "Consolas"
    code._element.rPr.rFonts.set(qn("w:ascii"), "Consolas")
    code._element.rPr.rFonts.set(qn("w:hAnsi"), "Consolas")
    code.font.size = Pt(8.5)
    code.font.color.rgb = rgb(CHARCOAL)
    code.paragraph_format.space_before = Pt(4)
    code.paragraph_format.space_after = Pt(8)
    code.paragraph_format.line_spacing = 1.05


def configure_page(doc: Document):
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(1)
    section.right_margin = Inches(1)
    section.bottom_margin = Inches(1)
    section.left_margin = Inches(1)
    section.header_distance = Inches(0.492)
    section.footer_distance = Inches(0.492)
    section.different_first_page_header_footer = True

    header = section.header
    paragraph = header.paragraphs[0]
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    paragraph.paragraph_format.space_after = Pt(0)
    run = paragraph.add_run("EVENTSPHERE  |  COMPLETE PROJECT DOCUMENTATION")
    set_run_font(run, size=8.5, color=MUTED, bold=True)

    footer = section.footer
    paragraph = footer.paragraphs[0]
    paragraph.paragraph_format.space_before = Pt(0)
    paragraph.paragraph_format.space_after = Pt(0)
    paragraph.paragraph_format.tab_stops.add_tab_stop(Inches(6.5))
    left = paragraph.add_run("EventSphere Management")
    set_run_font(left, size=9, color=MUTED)
    tab = paragraph.add_run("\tPage ")
    set_run_font(tab, size=9, color=MUTED)
    add_field(paragraph, "PAGE")
    of_run = paragraph.add_run(" of ")
    set_run_font(of_run, size=9, color=MUTED)
    add_field(paragraph, "NUMPAGES")

    settings = doc.settings._element
    update = settings.find(qn("w:updateFields"))
    if update is None:
        update = OxmlElement("w:updateFields")
        settings.append(update)
    update.set(qn("w:val"), "true")


def add_paragraph(
    doc: Document,
    text: str = "",
    *,
    bold: bool = False,
    italic: bool = False,
    color: str = INK,
    size: float = BODY_SIZE,
    align=None,
    after: float | None = None,
    keep_next: bool = False,
):
    paragraph = doc.add_paragraph()
    if align is not None:
        paragraph.alignment = align
    if after is not None:
        paragraph.paragraph_format.space_after = Pt(after)
    paragraph.paragraph_format.keep_with_next = keep_next
    run = paragraph.add_run(text)
    set_run_font(run, size=size, color=color, bold=bold, italic=italic)
    return paragraph


def add_rich_paragraph(doc: Document, parts: Sequence[tuple[str, dict]], *, after=6):
    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_after = Pt(after)
    for text, options in parts:
        run = paragraph.add_run(text)
        set_run_font(
            run,
            name=options.get("font", BODY_FONT),
            size=options.get("size", BODY_SIZE),
            color=options.get("color", INK),
            bold=options.get("bold"),
            italic=options.get("italic"),
        )
    return paragraph


def add_heading(doc: Document, text: str, level: int = 1, page_break=False):
    paragraph = doc.add_paragraph(text, style=f"Heading {level}")
    if page_break:
        paragraph.paragraph_format.page_break_before = True
    return paragraph


def add_bullet(doc: Document, text: str, num_id: int, *, bold_label: str | None = None):
    paragraph = doc.add_paragraph()
    apply_numbering(paragraph, num_id)
    if bold_label and text.startswith(bold_label):
        first = paragraph.add_run(bold_label)
        set_run_font(first, bold=True)
        rest = paragraph.add_run(text[len(bold_label):])
        set_run_font(rest)
    else:
        run = paragraph.add_run(text)
        set_run_font(run)
    return paragraph


def add_numbered(doc: Document, text: str, num_id: int):
    paragraph = doc.add_paragraph()
    apply_numbering(paragraph, num_id)
    run = paragraph.add_run(text)
    set_run_font(run)
    return paragraph


def add_callout(doc: Document, label: str, text: str, fill=PALE_LIME, accent=INK):
    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(4)
    paragraph.paragraph_format.space_after = Pt(10)
    paragraph.paragraph_format.left_indent = Inches(0.12)
    paragraph.paragraph_format.right_indent = Inches(0.12)
    paragraph.paragraph_format.keep_together = True
    p_pr = paragraph._p.get_or_add_pPr()
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), fill)
    shading.set(qn("w:val"), "clear")
    p_pr.append(shading)
    borders = OxmlElement("w:pBdr")
    left_border = OxmlElement("w:left")
    left_border.set(qn("w:val"), "single")
    left_border.set(qn("w:sz"), "22")
    left_border.set(qn("w:space"), "8")
    left_border.set(qn("w:color"), accent)
    borders.append(left_border)
    p_pr.append(borders)
    label_run = paragraph.add_run(f"{label}: ")
    set_run_font(label_run, size=10.5, color=accent, bold=True)
    text_run = paragraph.add_run(text)
    set_run_font(text_run, size=10.5, color=INK)
    return paragraph


def add_code_block(doc: Document, text: str):
    paragraph = doc.add_paragraph(style="Code Block")
    p_pr = paragraph._p.get_or_add_pPr()
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), "F3F4F6")
    p_pr.append(shading)
    margins = OxmlElement("w:ind")
    margins.set(qn("w:left"), "160")
    margins.set(qn("w:right"), "160")
    p_pr.append(margins)
    for index, line in enumerate(text.splitlines()):
        if index:
            paragraph.add_run().add_break()
        run = paragraph.add_run(line)
        set_run_font(run, name="Consolas", size=8.5, color=CHARCOAL)
    return paragraph


def add_table(
    doc: Document,
    headers: Sequence[str],
    rows: Iterable[Sequence[str]],
    widths: Sequence[float],
    *,
    font_size: float = 9,
    header_fill: str = PALE_BLUE,
    first_col_bold: bool = False,
):
    rows = list(rows)
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    set_table_geometry(table, widths)
    header = table.rows[0]
    repeat_table_header(header)
    for index, text in enumerate(headers):
        cell = header.cells[index]
        set_cell_shading(cell, header_fill)
        paragraph = cell.paragraphs[0]
        paragraph.paragraph_format.space_after = Pt(0)
        run = paragraph.add_run(str(text))
        set_run_font(run, size=font_size, color=INK, bold=True)
    for row_values in rows:
        cells = table.add_row().cells
        for index, value in enumerate(row_values):
            paragraph = cells[index].paragraphs[0]
            paragraph.paragraph_format.space_after = Pt(0)
            run = paragraph.add_run(str(value))
            set_run_font(run, size=font_size, color=INK, bold=first_col_bold and index == 0)
    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(2)
    return table


def add_figure(doc: Document, image_path: Path, caption: str, figure_number: int, width=6.3, alt_text=""):
    paragraph = doc.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.space_before = Pt(4)
    paragraph.paragraph_format.space_after = Pt(2)
    paragraph.paragraph_format.keep_with_next = True
    run = paragraph.add_run()
    shape = run.add_picture(str(image_path), width=Inches(width))
    shape._inline.docPr.set("descr", alt_text or caption)
    caption_paragraph = doc.add_paragraph(
        f"Figure {figure_number}. {caption}",
        style="Caption",
    )
    caption_paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    return figure_number + 1


def page_break(doc: Document):
    doc.add_page_break()


def get_font(size: int, bold=False):
    candidates = [
        Path("C:/Windows/Fonts/seguisb.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf"),
        Path("C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf"),
    ]
    for candidate in candidates:
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size)
    return ImageFont.load_default()


def draw_centered_text(draw, box, text, font, fill, spacing=6):
    left, top, right, bottom = box
    lines = text.split("\n")
    heights = []
    for line in lines:
        bbox = draw.textbbox((0, 0), line, font=font)
        heights.append(bbox[3] - bbox[1])
    total = sum(heights) + spacing * (len(lines) - 1)
    y = top + (bottom - top - total) / 2
    for line, height in zip(lines, heights):
        bbox = draw.textbbox((0, 0), line, font=font)
        width = bbox[2] - bbox[0]
        draw.text((left + (right - left - width) / 2, y), line, font=font, fill=fill)
        y += height + spacing


def rounded_box(draw, box, fill, outline, radius=28, width=3):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def arrow(draw, start, end, color, width=8):
    draw.line([start, end], fill=color, width=width)
    x2, y2 = end
    x1, y1 = start
    if abs(x2 - x1) >= abs(y2 - y1):
        direction = 1 if x2 > x1 else -1
        points = [(x2, y2), (x2 - 22 * direction, y2 - 14), (x2 - 22 * direction, y2 + 14)]
    else:
        direction = 1 if y2 > y1 else -1
        points = [(x2, y2), (x2 - 14, y2 - 22 * direction), (x2 + 14, y2 - 22 * direction)]
    draw.polygon(points, fill=color)


def create_architecture_diagram(path: Path):
    image = Image.new("RGB", (1800, 980), "#F7F7F5")
    draw = ImageDraw.Draw(image)
    title = get_font(46, True)
    subtitle = get_font(24)
    heading = get_font(27, True)
    body = get_font(20)

    draw.text((70, 50), "EventSphere system architecture", font=title, fill="#17161D")
    draw.text(
        (70, 112),
        "Request, real-time, authentication, and persistence flow",
        font=subtitle,
        fill="#66646D",
    )

    boxes = [
        ((70, 250, 390, 580), "#FFFFFF", "#6656E8", "Users", "Organizer\nExhibitor\nAttendee"),
        ((510, 250, 850, 580), "#17161D", "#17161D", "React client", "React 19 + Vite\nCustom router\nAPI client + loaders\nSocket.IO client"),
        ((970, 250, 1310, 580), "#FFFFFF", "#2E74B5", "API server", "Express 5 REST API\nJWT + role guards\nSocket.IO server\nValidation + analytics"),
        ((1430, 250, 1730, 580), "#FFFFFF", "#65A30D", "Data layer", "MongoDB + Mongoose\n10 collections\nPersistent store\nMemory adapter"),
    ]
    for box, fill, outline, heading_text, body_text in boxes:
        rounded_box(draw, box, fill, outline, radius=34, width=5)
        text_color = "#FFFFFF" if fill == "#17161D" else "#17161D"
        draw_centered_text(draw, (box[0], box[1] + 24, box[2], box[1] + 105), heading_text, heading, text_color)
        draw_centered_text(draw, (box[0] + 15, box[1] + 120, box[2] - 15, box[3] - 20), body_text, body, text_color, spacing=10)

    arrow(draw, (390, 415), (510, 415), "#6656E8")
    arrow(draw, (850, 415), (970, 415), "#6656E8")
    arrow(draw, (1310, 415), (1430, 415), "#2E74B5")
    draw.text((406, 360), "UI", font=body, fill="#66646D")
    draw.text((870, 342), "HTTP / JSON", font=body, fill="#66646D")
    draw.text((1340, 342), "Mongoose", font=body, fill="#66646D")

    rounded_box(draw, (250, 690, 1550, 865), "#F2FFD9", "#B9FF4A", radius=28, width=4)
    draw_centered_text(draw, (270, 705, 1530, 755), "Cross-cutting quality and security controls", heading, "#17161D")
    draw_centered_text(
        draw,
        (290, 760, 1510, 845),
        "Helmet  |  CORS allow-list  |  BCrypt  |  JWT (8 hours)  |  Rate limiting  |  Zod validation\nCompression  |  Morgan logs  |  Health endpoint  |  Responsive UI  |  Automated tests",
        body,
        "#242229",
        spacing=10,
    )
    image.save(path, quality=95)


def create_role_workflow_diagram(path: Path):
    image = Image.new("RGB", (1800, 1080), "#F7F7F5")
    draw = ImageDraw.Draw(image)
    title = get_font(46, True)
    role_font = get_font(30, True)
    item_font = get_font(20)
    center_font = get_font(31, True)
    draw.text((70, 48), "Role-based workflow map", font=title, fill="#17161D")

    roles = [
        ("Organizer", "#E8EEF5", "#2E74B5", ["Create and publish events", "Manage sessions and booths", "Review applications", "Analyze engagement"]),
        ("Exhibitor", "#F2FFD9", "#65A30D", ["Build company profile", "Apply to expos", "Reserve booths", "Message stakeholders"]),
        ("Attendee", "#F0ECFF", "#6656E8", ["Discover and register", "Bookmark sessions", "Search exhibitors", "Send feedback"]),
    ]
    y_positions = [210, 480, 750]
    for (role, fill, outline, items), y in zip(roles, y_positions):
        rounded_box(draw, (70, y, 620, y + 220), fill, outline, radius=28, width=4)
        draw.text((105, y + 28), role, font=role_font, fill="#17161D")
        for index, item in enumerate(items):
            draw.ellipse((110, y + 92 + index * 30, 122, y + 104 + index * 30), fill=outline)
            draw.text((140, y + 82 + index * 30), item, font=item_font, fill="#242229")
        arrow(draw, (620, y + 110), (785, y + 110), outline, width=7)

    rounded_box(draw, (785, 285, 1710, 870), "#17161D", "#17161D", radius=42, width=4)
    draw_centered_text(draw, (820, 325, 1675, 420), "Shared EventSphere operating workspace", center_font, "#B9FF4A")
    shared_items = [
        "Event catalog and details",
        "Authentication and role authorization",
        "Schedule and booth operations",
        "Applications, registrations, and profiles",
        "Notifications, messages, and feedback",
        "Analytics, reports, and real-time refresh",
    ]
    for index, item in enumerate(shared_items):
        y = 475 + index * 58
        draw.rounded_rectangle((875, y, 1625, y + 42), radius=16, fill="#2B2931")
        draw.text((905, y + 8), item, font=item_font, fill="#FFFFFF")
    image.save(path, quality=95)


def create_data_model_diagram(path: Path):
    image = Image.new("RGB", (1800, 1120), "#F7F7F5")
    draw = ImageDraw.Draw(image)
    title = get_font(46, True)
    box_font = get_font(24, True)
    small = get_font(18)
    draw.text((70, 48), "MongoDB collection relationship map", font=title, fill="#17161D")

    nodes = {
        "users": (710, 150, 1090, 270),
        "events": (710, 410, 1090, 530),
        "sessions": (120, 700, 430, 810),
        "booths": (485, 700, 795, 810),
        "applications": (850, 700, 1160, 810),
        "registrations": (1215, 700, 1535, 810),
        "profiles": (120, 300, 430, 410),
        "messages": (120, 485, 430, 595),
        "feedback": (1370, 300, 1680, 410),
        "notifications": (1370, 485, 1680, 595),
    }
    fills = {
        "users": "#F0ECFF",
        "events": "#F2FFD9",
        "sessions": "#FFFFFF",
        "booths": "#FFFFFF",
        "applications": "#FFFFFF",
        "registrations": "#FFFFFF",
        "profiles": "#E8EEF5",
        "messages": "#E8EEF5",
        "feedback": "#E8EEF5",
        "notifications": "#E8EEF5",
    }
    outlines = {"users": "#6656E8", "events": "#65A30D"}

    connections = [
        ("users", "profiles"),
        ("users", "messages"),
        ("users", "feedback"),
        ("users", "notifications"),
        ("users", "applications"),
        ("users", "registrations"),
        ("events", "sessions"),
        ("events", "booths"),
        ("events", "applications"),
        ("events", "registrations"),
        ("events", "feedback"),
    ]
    for source, target in connections:
        source_box, target_box = nodes[source], nodes[target]
        start = ((source_box[0] + source_box[2]) // 2, (source_box[1] + source_box[3]) // 2)
        end = ((target_box[0] + target_box[2]) // 2, (target_box[1] + target_box[3]) // 2)
        draw.line([start, end], fill="#B8B7BD", width=5)

    for name, box in nodes.items():
        rounded_box(draw, box, fills[name], outlines.get(name, "#2E74B5"), radius=24, width=4)
        draw_centered_text(draw, box, name, box_font, "#17161D")

    draw.text((70, 990), "Key links: userId connects user-owned records; eventId connects operational event records.", font=small, fill="#66646D")
    draw.text((70, 1025), "MongoDB ObjectIds are normalized to string id values before API responses.", font=small, fill="#66646D")
    image.save(path, quality=95)


def create_testing_diagram(path: Path):
    image = Image.new("RGB", (1800, 1000), "#F7F7F5")
    draw = ImageDraw.Draw(image)
    title = get_font(46, True)
    heading = get_font(28, True)
    body = get_font(20)
    metric = get_font(34, True)
    draw.text((70, 50), "Automated quality strategy", font=title, fill="#17161D")

    layers = [
        ((160, 720, 1640, 890), "#E8EEF5", "Unit and component tests", "Vitest + Testing Library", "Backend 44/44 | Frontend 6/6"),
        ((300, 505, 1500, 675), "#F2FFD9", "API contract tests", "Supertest + isolated MongoDB", "36/36 API contracts"),
        ((470, 290, 1330, 460), "#F0ECFF", "Browser journeys", "Playwright + Chromium", "3/3 E2E scenarios"),
        ((650, 105, 1150, 245), "#17161D", "Load smoke", "Concurrent API reads", "200/200 passed"),
    ]
    for box, fill, label, technology, result in layers:
        text_color = "#FFFFFF" if fill == "#17161D" else "#17161D"
        rounded_box(draw, box, fill, "#17161D", radius=28, width=3)
        draw.text((box[0] + 35, box[1] + 24), label, font=heading, fill=text_color)
        draw.text((box[0] + 35, box[1] + 73), technology, font=body, fill=text_color)
        bbox = draw.textbbox((0, 0), result, font=metric)
        draw.text((box[2] - 35 - (bbox[2] - bbox[0]), box[1] + 55), result, font=metric, fill="#B9FF4A" if fill == "#17161D" else "#2E74B5")
    image.save(path, quality=95)


def build_document():
    architecture_path = ASSET_DIR / "architecture.png"
    role_path = ASSET_DIR / "role-workflow.png"
    data_path = ASSET_DIR / "data-model.png"
    testing_path = ASSET_DIR / "testing-strategy.png"
    create_architecture_diagram(architecture_path)
    create_role_workflow_diagram(role_path)
    create_data_model_diagram(data_path)
    create_testing_diagram(testing_path)

    doc = Document()
    configure_page(doc)
    configure_styles(doc)
    bullet_id = add_numbering_definition(doc, "bullet")
    organizer_steps_id = add_numbering_definition(doc, "decimal")
    exhibitor_steps_id = add_numbering_definition(doc, "decimal")
    attendee_steps_id = add_numbering_definition(doc, "decimal")
    request_steps_id = add_numbering_definition(doc, "decimal")
    auth_steps_id = add_numbering_definition(doc, "decimal")
    doc.core_properties.title = "EventSphere Management - Complete Project Documentation"
    doc.core_properties.subject = "Complete functional, technical, operational, and testing documentation"
    doc.core_properties.author = "EventSphere Project Team"
    doc.core_properties.keywords = "MERN, React, Express, MongoDB, Socket.IO, EventSphere"
    doc.core_properties.comments = "Generated from the verified EventSphere project source and documentation."

    figure = 1

    # Cover page: editorial_cover pattern with EventSphere brand override.
    add_paragraph(
        doc,
        "COMPLETE PROJECT DOCUMENTATION",
        bold=True,
        color=PURPLE,
        size=10,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        after=18,
    )
    add_paragraph(
        doc,
        "EventSphere Management",
        bold=True,
        color=INK,
        size=30,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        after=8,
    )
    add_paragraph(
        doc,
        "End-to-end MERN event and expo management platform",
        color=MUTED,
        size=15,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        after=8,
    )
    add_paragraph(
        doc,
        "Functional specification | Technical architecture | User workflows | API | Database | Testing | Operations",
        bold=True,
        color=DARK_BLUE,
        size=9.5,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        after=22,
    )
    cover_image = SCREENSHOT_DIR / "01-home.png"
    if cover_image.exists():
        figure = add_figure(
            doc,
            cover_image,
            "EventSphere public landing experience.",
            figure,
            width=6.15,
            alt_text="EventSphere public home page showing the hero area, navigation, and live overview card.",
        )
    add_paragraph(
        doc,
        f"Version 1.0  |  Prepared {date(2026, 7, 31).strftime('%d %B %Y')}  |  Project status: locally verified",
        color=MUTED,
        size=9.5,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        after=0,
    )
    page_break(doc)

    # Document control and contents.
    add_heading(doc, "Document control", level=1)
    add_table(
        doc,
        ["Field", "Value"],
        [
            ("Document", "EventSphere Management - Complete Project Documentation"),
            ("Version", "1.0"),
            ("Prepared for", "Project submission, GitHub handoff, setup, maintenance, and technical review"),
            ("Scope", "Frontend, backend, database, API, security, real-time behavior, UX, testing, deployment, and operations"),
            ("Source basis", "Verified project source, README, API reference, test report, compliance report, and live application"),
            ("Status", "Complete local implementation with production deployment items identified separately"),
        ],
        [1.55, 4.95],
        font_size=9.5,
        first_col_bold=True,
    )
    add_callout(
        doc,
        "Purpose",
        "This manual explains what the platform does, where each feature is implemented, how data moves through the system, how to run and test it, and what remains environment-specific for production.",
    )

    add_heading(doc, "Contents", level=1)
    contents = [
        ("Executive summary", "Purpose, scope, outcomes, and quality evidence"),
        ("Requirements and capabilities", "Functional and non-functional coverage"),
        ("Users and workflows", "Organizer, exhibitor, and attendee journeys"),
        ("User interface guide", "Annotated live application screens"),
        ("System architecture", "Frontend, API, real-time, and database flow"),
        ("Frontend implementation", "React composition, router, API client, context, loaders, and pages"),
        ("Backend implementation", "Express composition, authorization, validation, stores, and services"),
        ("Database design", "Collections, relationships, persistence, and seed data"),
        ("API reference", "All tested REST endpoints and access levels"),
        ("Security and privacy", "Authentication, password handling, consent, and controls"),
        ("Real-time behavior", "Socket.IO events and refresh model"),
        ("UX quality", "Responsive behavior, accessibility, and professional loading states"),
        ("Setup and operation", "Clone, environment, MongoDB, ports, commands, and accounts"),
        ("Testing and evidence", "Unit, API, browser, load, build, and coverage results"),
        ("Deployment and maintenance", "Production architecture, monitoring, backups, and roadmap"),
        ("Troubleshooting and appendices", "Known errors, scripts, environment reference, and glossary"),
    ]
    add_table(doc, ["Section", "Coverage"], contents, [2.25, 4.25], font_size=9)
    page_break(doc)

    # Executive summary.
    add_heading(doc, "Executive summary", level=1)
    add_paragraph(
        doc,
        "EventSphere is a full-stack event and expo operating platform implemented with React, Express, MongoDB, and Node.js. It gives organizers one command center for event operations, lets exhibitors manage participation and booth workflows, and gives attendees a guided discovery, registration, bookmarking, and feedback experience.",
    )
    add_paragraph(
        doc,
        "The solution follows an npm workspace architecture. The React client communicates with an Express REST API and Socket.IO server. The backend applies validation, authentication, and role checks before delegating persistence to either a MongoDB store or a deterministic in-memory store. The same application behavior is exercised by unit, API contract, end-to-end, and load tests.",
    )
    add_heading(doc, "Verified quality summary", level=2)
    add_table(
        doc,
        ["Quality area", "Verified result", "Evidence"],
        [
            ("Backend automation", "44/44 passed", "Vitest unit and Express integration suites"),
            ("Frontend automation", "6/6 passed", "Vitest and Testing Library"),
            ("Real MongoDB API", "36/36 passed", "Isolated API contract database"),
            ("Browser journeys", "3/3 passed", "Chromium + Playwright + real MongoDB"),
            ("Load smoke", "200/200 passed", "Concurrent public event reads"),
            ("Production build", "Passed", "Vite optimized build"),
            ("Browser console", "0 errors/warnings", "Verified end-to-end run"),
            ("Mobile overflow", "0 px at 375 px", "Responsive browser verification"),
        ],
        [1.75, 1.35, 3.4],
        font_size=9,
    )
    add_callout(
        doc,
        "Acceptance position",
        "The functional MERN application is complete and verified locally against the supplied project scope. Production-only claims such as uptime, TLS, off-machine backups, legal certification, and multi-instance scaling require a deployed environment and are documented as operational acceptance items.",
    )

    add_heading(doc, "Project objectives", level=2)
    for item in [
        "Replace fragmented event spreadsheets, forms, and messages with a single shared workspace.",
        "Provide secure, role-specific experiences without exposing protected data or actions.",
        "Keep event, schedule, booth, application, and message views fresh through real-time events.",
        "Provide organizers with actionable engagement metrics and downloadable reporting.",
        "Deliver a professional responsive interface with clear loading, error, success, and empty states.",
        "Make local setup and testing repeatable for collaborators cloning the GitHub repository.",
    ]:
        add_bullet(doc, item, bullet_id)

    # Requirements.
    add_heading(doc, "Requirements and capabilities", level=1, page_break=True)
    add_paragraph(
        doc,
        "The implementation maps the supplied EventSphere project brief to concrete user interfaces, API routes, data collections, and automated tests. The following matrix shows the delivered capability and its principal implementation location.",
    )
    requirements = [
        ("Multi-role accounts", "Registration, login, consent, role workspace", "Auth.jsx; auth.routes.js; auth.js", "Implemented"),
        ("Organizer event CRUD", "Create, edit, publish, cancel, delete", "Dashboard.jsx; event.routes.js", "Implemented"),
        ("Session management", "Create, update, delete schedule items", "Dashboard.jsx; management.routes.js", "Implemented"),
        ("Booth operations", "Create, reserve, allocate, record traffic", "ExpoFloor.jsx; management.routes.js", "Implemented"),
        ("Exhibitor applications", "Submit, approve, reject, notify", "Dashboard.jsx; management.routes.js", "Implemented"),
        ("Exhibitor profile", "Company, category, products, contact, staff", "Dashboard.jsx; profiles API", "Implemented"),
        ("Attendee registration", "Event registration with duplicate protection", "EventDetails.jsx; event.routes.js", "Implemented"),
        ("Session bookmarks", "Toggle bookmark and reminder", "EventDetails.jsx; event.routes.js", "Implemented"),
        ("Discovery and search", "Published events and approved exhibitors", "Home.jsx; EventDetails.jsx; events APIs", "Implemented"),
        ("Messaging", "Private user messages and meeting workflow", "Dashboard.jsx; engagement.routes.js", "Implemented"),
        ("Feedback", "Ratings, categories, organizer review", "EventDetails.jsx; engagement.routes.js", "Implemented"),
        ("Analytics", "Attendance, applications, booths, ratings, popularity", "Dashboard.jsx; engagement.routes.js", "Implemented"),
        ("CSV reporting", "Downloadable analytics report", "api.js; analytics/report endpoint", "Implemented"),
        ("Real-time updates", "Events, schedule, booths, applications, messages", "useRealtime.js; Socket.IO server", "Implemented"),
        ("Responsive UX", "Desktop/mobile navigation and layouts", "Layout.jsx; styles.css", "Implemented"),
        ("Professional loaders", "Route, network, page, skeleton, action loaders", "GlobalLoaders.jsx; Loaders.jsx; loading.js", "Implemented"),
        ("Automated testing", "Unit, API, E2E, load, build checks", "server/test; client tests; tests/e2e; scripts", "Implemented"),
    ]
    add_table(
        doc,
        ["Requirement", "Delivered behavior", "Primary implementation", "Status"],
        requirements,
        [1.3, 2.05, 2.25, 0.9],
        font_size=8.1,
    )

    add_heading(doc, "Non-functional coverage", level=2)
    for label, text in [
        ("Performance", "Compression is enabled, responses are scoped to required data, and a 200-request local load smoke completed without failures."),
        ("Security", "Passwords are hashed, tokens expire, routes enforce roles and ownership, and API security middleware is enabled."),
        ("Privacy", "Account data consent is mandatory and password/reset fields are removed from public user responses."),
        ("Usability", "Clear labels, role-adapted dashboards, responsive navigation, empty states, loaders, and inline feedback reduce ambiguity."),
        ("Reliability", "Health checks, predictable environment configuration, seed data, automated tests, and isolated databases support repeatable operation."),
        ("Maintainability", "Frontend modules, route groups, store abstraction, and documented scripts separate responsibilities."),
    ]:
        add_bullet(doc, f"{label}: {text}", bullet_id, bold_label=f"{label}:")

    # Users and workflows.
    add_heading(doc, "Users and workflows", level=1, page_break=True)
    figure = add_figure(
        doc,
        role_path,
        "Role-based user journeys converging on the shared EventSphere workspace.",
        figure,
        width=6.3,
        alt_text="Diagram showing organizer, exhibitor, and attendee workflows connected to the shared EventSphere workspace.",
    )

    add_heading(doc, "Organizer workflow", level=2)
    for step in [
        "Register or sign in with the organizer role.",
        "Open the command center and select or create an event.",
        "Manage event details, schedule sessions, and configure booths.",
        "Review exhibitor applications and approve or reject each submission.",
        "Monitor registrations, booth occupancy, traffic, ratings, and popular sessions.",
        "Review feedback, communicate with users, and download the analytics CSV.",
    ]:
        add_numbered(doc, step, organizer_steps_id)
    add_paragraph(
        doc,
        "Primary code locations: client/src/pages/Dashboard.jsx, server/src/routes/event.routes.js, server/src/routes/management.routes.js, and server/src/routes/engagement.routes.js.",
        italic=True,
        color=MUTED,
        size=9.5,
    )

    add_heading(doc, "Exhibitor workflow", level=2)
    for step in [
        "Register or sign in with the exhibitor role.",
        "Complete the company profile, product list, contact details, logo URL, and staff.",
        "Browse published expos and submit one application per event.",
        "Monitor application status and receive review notifications.",
        "Reserve an available booth or work with the organizer on allocation.",
        "Use messaging to coordinate event participation.",
    ]:
        add_numbered(doc, step, exhibitor_steps_id)
    add_paragraph(
        doc,
        "Primary code locations: client/src/pages/Dashboard.jsx and the applications, profiles, booths, and messages routes.",
        italic=True,
        color=MUTED,
        size=9.5,
    )

    add_heading(doc, "Attendee workflow", level=2)
    for step in [
        "Discover a published expo from the public home page.",
        "Review event details, schedule, booths, and approved exhibitors.",
        "Register for the event and receive a confirmation notification.",
        "Bookmark sessions and receive reminder notifications.",
        "Search exhibitors, record booth visits, and send meeting or message requests.",
        "Submit a rating, issue, suggestion, or general feedback.",
    ]:
        add_numbered(doc, step, attendee_steps_id)
    add_paragraph(
        doc,
        "Primary code locations: client/src/pages/Home.jsx, client/src/pages/EventDetails.jsx, and the event and engagement routes.",
        italic=True,
        color=MUTED,
        size=9.5,
    )

    # UI guide screenshots.
    add_heading(doc, "User interface guide", level=1, page_break=True)
    add_paragraph(
        doc,
        "The following images were captured from the verified local application at a desktop viewport. Each screen is linked to the implementation modules that render it and the API behavior that supplies its data.",
    )

    screenshot_sections = [
        (
            "Public discovery experience",
            "01-home.png",
            "The landing page introduces EventSphere, provides Expos and Platform section navigation, renders published events, and presents system capabilities. Event cards are loaded from GET /api/events with a minimum-duration skeleton state.",
            "client/src/pages/Home.jsx; client/src/components/Layout.jsx; client/src/lib/api.js; server/src/routes/event.routes.js",
            "Public home page with EventSphere navigation, hero content, operational preview, and event discovery area.",
        ),
        (
            "Account registration",
            "02-registration.png",
            "Registration adapts to organizer, exhibitor, or attendee roles. It validates name, email, password strength, password confirmation, and account-data consent before calling POST /api/auth/register.",
            "client/src/pages/Auth.jsx; server/src/validation.js; server/src/routes/auth.routes.js",
            "EventSphere registration page with full name, email, password, role, and consent inputs.",
        ),
        (
            "Attendee dashboard",
            "03-attendee-dashboard.png",
            "The attendee workspace summarizes personal event registrations, bookmarks, notifications, messages, and feedback actions. Its content is assembled from user-scoped APIs after AuthContext restores the signed-in account.",
            "client/src/pages/Dashboard.jsx; client/src/context/AuthContext.jsx; registrations, notifications, messages, and feedback APIs",
            "Attendee dashboard showing personal expo journey and role-specific navigation.",
        ),
        (
            "Event details and engagement",
            "04-event-details.png",
            "The event page combines event metadata, schedule, bookmark state, interactive booth layout, approved exhibitors, registration, messaging, and feedback. Real-time events trigger a data refresh when event operations change.",
            "client/src/pages/EventDetails.jsx; client/src/components/ExpoFloor.jsx; client/src/hooks/useRealtime.js",
            "Event details screen with event information, tabs, and attendee engagement actions.",
        ),
        (
            "Organizer command center",
            "05-organizer-dashboard.png",
            "The organizer dashboard exposes overview metrics and operational modules for events, sessions, booths, applications, analytics, feedback, and communication. API actions are protected by organizer role middleware.",
            "client/src/pages/Dashboard.jsx; server/src/auth.js; event, management, and engagement route groups",
            "Organizer command center with metrics, sidebar modules, and event operations.",
        ),
        (
            "Exhibitor workspace",
            "06-exhibitor-dashboard.png",
            "The exhibitor workspace provides profile management, application state, booth activity, and communication. Exhibitor ownership checks prevent a user from overwriting another profile or reserving an unavailable booth.",
            "client/src/pages/Dashboard.jsx; server/src/routes/management.routes.js; server/src/routes/engagement.routes.js",
            "Exhibitor dashboard showing role-specific workspace navigation and event participation information.",
        ),
    ]
    for title, filename, description, implementation, alt in screenshot_sections:
        add_heading(doc, title, level=2, page_break=True)
        add_paragraph(doc, description)
        image_path = SCREENSHOT_DIR / filename
        if image_path.exists():
            figure = add_figure(doc, image_path, f"{title} in the verified EventSphere application.", figure, width=6.25, alt_text=alt)
        add_callout(doc, "Implementation reference", implementation, fill=PALE_BLUE, accent=DARK_BLUE)

    # Architecture.
    add_heading(doc, "System architecture", level=1, page_break=True)
    add_paragraph(
        doc,
        "EventSphere follows a layered client-server architecture. The browser renders the React single-page application. The client calls the Express REST API for data and connects to the same server with Socket.IO for change notifications. The API applies security and validation middleware before accessing MongoDB through a store abstraction.",
    )
    figure = add_figure(
        doc,
        architecture_path,
        "End-to-end system architecture and cross-cutting controls.",
        figure,
        width=6.3,
        alt_text="Architecture diagram connecting users, React client, Express API server, MongoDB, and cross-cutting security controls.",
    )
    add_heading(doc, "Request lifecycle", level=2)
    for step in [
        "A page or user action calls the shared api() client with a relative API path.",
        "The API client reads the JWT from localStorage and adds an Authorization Bearer header when available.",
        "Express security, CORS, compression, JSON parsing, logging, and route middleware process the request.",
        "Authentication middleware verifies the token; role middleware checks the requested operation.",
        "Zod validates structured registration, login, event, and session inputs.",
        "The selected MongoStore or MemoryStore executes the persistence operation.",
        "The route returns JSON or CSV and may broadcast a Socket.IO event.",
        "React updates local state; global and action loaders are removed after the response completes.",
    ]:
        add_numbered(doc, step, request_steps_id)

    add_heading(doc, "Runtime services", level=2)
    add_table(
        doc,
        ["Service", "Normal port", "Responsibility", "Entry point"],
        [
            ("React/Vite", "5173", "SPA UI, navigation, state, API calls, Socket.IO client", "client/src/main.jsx"),
            ("Express/Socket.IO", "5000", "REST endpoints, security, authorization, events", "server/src/index.js"),
            ("MongoDB", "27017", "Persistent application data", "MONGO_URI database"),
            ("E2E API", "5001", "Isolated API used by Playwright", "playwright.config.js"),
            ("E2E preview", "4173", "Built frontend used by Playwright", "Vite preview"),
        ],
        [1.3, 0.8, 3.2, 1.2],
        font_size=9,
    )

    # Frontend.
    add_heading(doc, "Frontend implementation", level=1, page_break=True)
    add_paragraph(
        doc,
        "The frontend is a React 19 application built by Vite. It deliberately uses a small custom router and context-based authentication rather than a larger framework, keeping the academic project easy to inspect. Shared API, real-time, loader, and layout modules prevent each page from reimplementing infrastructure concerns.",
    )
    frontend_map = [
        ("main.jsx", "Creates the React root and composes RouterProvider, AuthProvider, and App."),
        ("App.jsx", "Maps the current pathname to Home, Auth, Dashboard, EventDetails, or Navigate."),
        ("lib/router.jsx", "History navigation, hash section scrolling, active links, route transition state, and parameter extraction."),
        ("lib/api.js", "JSON requests, JWT header injection, server error propagation, CSV download, and global request activity."),
        ("lib/loading.js", "Keeps loaders visible for a professional minimum duration."),
        ("context/AuthContext.jsx", "Restores /auth/me, stores the current user, and owns login/register/logout session state."),
        ("hooks/useRealtime.js", "Connects Socket.IO, joins a private user room, and refreshes pages after broadcast events."),
        ("components/Layout.jsx", "Brand header, responsive menu, role navigation, logout, and footer."),
        ("components/GlobalLoaders.jsx", "Top network activity bar and branded route transition loader."),
        ("components/Loaders.jsx", "Reusable page, dashboard, event-grid, and event-detail skeletons."),
        ("components/ExpoFloor.jsx", "Renders booth layout and role-dependent booth interactions."),
        ("components/Toast.jsx", "Success and error feedback for asynchronous actions."),
        ("pages/Home.jsx", "Public discovery, hero, published event cards, and platform feature content."),
        ("pages/Auth.jsx", "Login, registration, password rules, field errors, and submit loaders."),
        ("pages/Dashboard.jsx", "Organizer, exhibitor, and attendee role workspaces."),
        ("pages/EventDetails.jsx", "Event schedule, booths, exhibitors, registration, bookmarks, messaging, and feedback."),
        ("styles.css", "Brand system, desktop/mobile layouts, forms, dashboards, loaders, skeletons, and reduced motion."),
    ]
    add_table(doc, ["Module", "Responsibility"], frontend_map, [1.65, 4.85], font_size=8.7, first_col_bold=True)

    add_heading(doc, "Routing and navigation", level=2)
    add_code_block(
        doc,
        """/
/login
/register
/dashboard
/events/:id
/#expos
/#features""",
    )
    add_paragraph(
        doc,
        "The router stores the full pathname, query string, and hash. Navigation uses history.pushState or replaceState, updates React state, scrolls to page-top for non-hash routes, and scrolls the requested section into view for #expos and #features. The responsive menu closes after a navigation choice.",
    )

    add_heading(doc, "Frontend data and state", level=2)
    for item in [
        "Auth state: AuthContext owns user identity and local JWT persistence.",
        "Page state: each page owns its current records, errors, filters, selected event, tab, and action status.",
        "Server state refresh: pages reload after successful mutations and after relevant Socket.IO events.",
        "Global network state: the API client counts active requests and notifies the global activity loader.",
        "Route state: RouterProvider exposes pathname, navigation, and transition activity.",
    ]:
        add_bullet(doc, item, bullet_id)

    # Backend.
    add_heading(doc, "Backend implementation", level=1, page_break=True)
    add_paragraph(
        doc,
        "The backend is an Express 5 application served through a Node.js HTTP server with Socket.IO attached. The startup sequence loads configuration, connects the selected data store, seeds deterministic development records, builds the Express app, and then starts the HTTP listener.",
    )
    backend_map = [
        ("server/src/index.js", "Connect store, seed data, attach Socket.IO, join private rooms, and listen on PORT."),
        ("server/src/app.js", "Security middleware, CORS, compression, JSON parsing, logging, route mounting, health, 404, and error handling."),
        ("server/src/config.js", "Load root/server environment files and normalize ports, origins, database mode, and seed settings."),
        ("server/src/auth.js", "JWT creation/verification, optional auth, role guards, and safe public user serialization."),
        ("server/src/validation.js", "Zod schemas and consistent field-level validation responses."),
        ("routes/auth.routes.js", "Register, login, current user, password recovery/reset, and organizer user list."),
        ("routes/event.routes.js", "Public events, details, organizer CRUD, attendee registration, bookmarks, and personal registrations."),
        ("routes/management.routes.js", "Sessions, booths, applications, profiles, and exhibitor directory."),
        ("routes/engagement.routes.js", "Messages, notifications, feedback, analytics, and CSV reporting."),
        ("db/models.js", "Mongoose schemas for all collections."),
        ("db/store.js", "MongoStore and MemoryStore implementations behind one CRUD contract."),
        ("db/seed.js", "Demo accounts, event, sessions, booths, profile, application, registration, notification, and feedback."),
    ]
    add_table(doc, ["Module", "Responsibility"], backend_map, [1.9, 4.6], font_size=8.7, first_col_bold=True)

    add_heading(doc, "Express middleware order", level=2)
    middleware_rows = [
        ("1", "Helmet", "Sets defensive HTTP headers"),
        ("2", "CORS", "Allows configured local or production client origins"),
        ("3", "Compression", "Compresses eligible responses"),
        ("4", "express.json", "Parses JSON with a 1 MB limit"),
        ("5", "Morgan", "Logs non-test HTTP requests"),
        ("6", "Auth rate limit", "Limits authentication route volume"),
        ("7", "Route modules", "Execute public, authenticated, role, and owner checks"),
        ("8", "404 handler", "Returns a consistent Route not found JSON response"),
        ("9", "Error handler", "Returns a safe error message and status"),
    ]
    add_table(doc, ["Order", "Middleware", "Purpose"], middleware_rows, [0.65, 1.55, 4.3], font_size=9)

    add_heading(doc, "Store abstraction", level=2)
    add_paragraph(
        doc,
        "Routes depend on create, find, findOne, findById, updateById, and deleteById methods. MongoStore delegates to Mongoose and normalizes _id to id. MemoryStore clones JavaScript records and provides the same asynchronous interface. This makes unit testing fast while preserving real-MongoDB contract testing.",
    )

    # Database.
    add_heading(doc, "Database design", level=1, page_break=True)
    figure = add_figure(
        doc,
        data_path,
        "MongoDB collections and principal user/event relationships.",
        figure,
        width=6.3,
        alt_text="Relationship diagram for users, events, sessions, booths, applications, registrations, profiles, messages, feedback, and notifications.",
    )
    collection_rows = [
        ("users", "name, email, password, role, consent, resetToken, resetExpires", "Identity and authentication"),
        ("events", "title, date, endDate, location, status, capacity, organizerId", "Central event record"),
        ("sessions", "eventId, title, speaker, topic, location, startsAt, endsAt", "Event schedule"),
        ("booths", "eventId, code, zone, size, status, exhibitorId, traffic", "Floor allocation and engagement"),
        ("applications", "eventId, userId, company, category, documents, status", "Exhibitor approval lifecycle"),
        ("registrations", "eventId, userId, sessionId, type, status", "Event passes and bookmarks"),
        ("profiles", "userId, company, category, description, products, contact, staff", "Exhibitor directory data"),
        ("messages", "fromUserId, toUserId, eventId, body, read", "Private communication"),
        ("feedback", "userId, eventId, rating, category, message, status", "Experience and support input"),
        ("notifications", "userId, message, type, read", "Confirmations, reminders, and reviews"),
    ]
    add_table(doc, ["Collection", "Key fields", "Purpose"], collection_rows, [1.1, 3.55, 1.85], font_size=8.3, first_col_bold=True)

    add_heading(doc, "Persistence behavior", level=2)
    for item in [
        "Mongoose timestamps create createdAt and updatedAt values automatically.",
        "User email is unique, lowercase, and indexed.",
        "Event, session, booth, application, profile, and relationship lookup fields use indexes where defined.",
        "Flexible schemas keep the academic project easy to extend while strict route-level validation protects key inputs.",
        "MongoDB records are normalized before JSON responses so clients receive id instead of _id.",
        "Development seed data is inserted only when the organizer demo account does not already exist.",
    ]:
        add_bullet(doc, item, bullet_id)

    add_heading(doc, "Seed dataset", level=2)
    add_table(
        doc,
        ["Record group", "Seeded example"],
        [
            ("Accounts", "Organizer Zara Khan, exhibitor Omar Raza, attendee Aisha Malik"),
            ("Event", "FutureTech Expo 2026 at Expo Centre Lahore"),
            ("Sessions", "Opening keynote and Robotics that leave the lab"),
            ("Booths", "Reserved A-01 and available A-02 / R-11"),
            ("Exhibitor", "Nova Robotics profile and pending application"),
            ("Attendee activity", "Event registration, bookmark, confirmation notification, and feedback"),
        ],
        [1.55, 4.95],
        font_size=9.2,
        first_col_bold=True,
    )

    # API.
    add_heading(doc, "API reference", level=1, page_break=True)
    add_paragraph(
        doc,
        "Base URL: http://localhost:5000/api. Protected endpoints require an Authorization: Bearer <JWT> header. The table below lists every endpoint covered by the real-MongoDB contract suite.",
    )
    api_rows = [
        ("GET", "/health", "Public", "API and database status"),
        ("POST", "/auth/register", "Public", "Create organizer, exhibitor, or attendee"),
        ("POST", "/auth/login", "Public", "Authenticate and return JWT"),
        ("GET", "/auth/me", "Signed in", "Restore the current account"),
        ("POST", "/auth/forgot-password", "Public", "Prepare password reset instructions"),
        ("POST", "/auth/reset-password", "Public", "Replace password with valid reset token"),
        ("GET", "/auth/users", "Organizer", "List safe user records"),
        ("GET", "/events", "Public", "List published events"),
        ("GET", "/events/:id", "Public", "Event, sessions, booths, approved exhibitors"),
        ("POST", "/events", "Organizer", "Create an event"),
        ("PUT", "/events/:id", "Organizer", "Update an event"),
        ("DELETE", "/events/:id", "Organizer", "Delete an event"),
        ("POST", "/events/:id/register", "Signed in", "Register for an event"),
        ("POST", "/events/:id/sessions/:sessionId/bookmark", "Signed in", "Toggle session bookmark"),
        ("GET", "/events/:id/my-registrations", "Signed in", "Read personal event records"),
        ("POST", "/sessions", "Organizer", "Create a session"),
        ("PUT", "/sessions/:id", "Organizer", "Update a session"),
        ("DELETE", "/sessions/:id", "Organizer", "Delete a session"),
        ("GET", "/events/:eventId/booths", "Public", "Read event booths"),
        ("POST", "/events/:eventId/booths", "Organizer", "Create a booth"),
        ("PATCH", "/booths/:id", "Organizer/Exhibitor", "Allocate or reserve a booth"),
        ("POST", "/booths/:id/visit", "Signed in", "Increment booth traffic"),
        ("GET", "/applications", "Organizer", "Review exhibitor applications"),
        ("POST", "/events/:eventId/applications", "Exhibitor", "Submit an event application"),
        ("PATCH", "/applications/:id", "Organizer", "Approve, reject, or reset status"),
        ("GET", "/profiles/me", "Exhibitor", "Read personal company profile"),
        ("PUT", "/profiles/me", "Exhibitor", "Create or update company profile"),
        ("GET", "/events/:eventId/exhibitors", "Public", "Search approved exhibitors"),
        ("GET", "/messages", "Signed in", "Read sent and received messages"),
        ("POST", "/messages", "Signed in", "Send a private message"),
        ("GET", "/notifications", "Signed in", "Read personal notifications"),
        ("PATCH", "/notifications/:id/read", "Owner", "Mark notification read"),
        ("POST", "/feedback", "Signed in", "Submit rating or message"),
        ("GET", "/feedback", "Organizer", "Review all feedback"),
        ("GET", "/events/:eventId/analytics", "Organizer", "Read event metrics"),
        ("GET", "/events/:eventId/analytics/report", "Organizer", "Download analytics CSV"),
    ]
    add_table(doc, ["Method", "Route", "Access", "Purpose"], api_rows, [0.65, 2.85, 1.1, 1.9], font_size=7.9)

    add_heading(doc, "Response conventions", level=2)
    for item in [
        "Successful creates return HTTP 201 and the created record.",
        "Successful deletes return HTTP 204 with no response body.",
        "Validation errors return HTTP 400 with a primary message and field-level errors.",
        "Missing or invalid credentials return HTTP 401.",
        "Authenticated users without the required role receive HTTP 403.",
        "Duplicate resources or unavailable booths return HTTP 409.",
        "Missing records return HTTP 404 with a user-readable message.",
        "Unexpected errors are handled centrally and return a safe error message.",
    ]:
        add_bullet(doc, item, bullet_id)

    add_heading(doc, "Example authenticated request", level=2)
    add_code_block(
        doc,
        """GET /api/auth/me HTTP/1.1
Host: localhost:5000
Authorization: Bearer <JWT>
Content-Type: application/json""",
    )
    add_heading(doc, "Example validation response", level=2)
    add_code_block(
        doc,
        """{
  "message": "Use at least 8 characters",
  "errors": [
    { "field": "password", "message": "Use at least 8 characters" }
  ]
}""",
    )

    # Security.
    add_heading(doc, "Security and privacy", level=1, page_break=True)
    security_rows = [
        ("Password storage", "BCrypt cost factor 12; plaintext passwords are never stored."),
        ("Session tokens", "JWT contains user ID, role, and email; expires after eight hours."),
        ("Route protection", "requireAuth verifies Bearer tokens and rejects invalid or expired sessions."),
        ("Role protection", "allowRoles enforces organizer/exhibitor permissions at the API boundary."),
        ("Ownership", "Notification, profile, booth, message, and user-scoped reads enforce record ownership."),
        ("Input validation", "Zod validates registration, login, event, and session structures."),
        ("Consent", "Registration requires explicit data-storage consent."),
        ("Data minimization", "publicUser removes password and reset fields from API responses."),
        ("Account recovery", "Reset tokens are random, stored as SHA-256 hashes, and expire after 30 minutes."),
        ("Enumeration resistance", "Forgot-password returns a generic message when an email does not exist."),
        ("HTTP hardening", "Helmet, CORS allow-list, compression, request limits, and auth rate limiting."),
        ("Logging", "Morgan logs requests outside tests; health endpoint exposes service/database status only."),
    ]
    add_table(doc, ["Control", "Implementation"], security_rows, [1.65, 4.85], font_size=8.7, first_col_bold=True)

    add_heading(doc, "Authentication flow", level=2)
    for step in [
        "The client validates visible form fields and sends credentials to the authentication API.",
        "The registration route lowercases email, rejects duplicates, and hashes the password.",
        "The login route compares the submitted password with the BCrypt hash.",
        "The server signs an eight-hour JWT and returns a safe user object.",
        "AuthContext stores the token locally and calls /auth/me when the app reloads.",
        "The API client attaches the token to protected requests.",
        "Logout removes the token and user state, then navigates to the login page.",
    ]:
        add_numbered(doc, step, auth_steps_id)

    add_callout(
        doc,
        "Production security note",
        "LocalStorage token handling is suitable for the academic SPA, but a production review should consider hardened cookie-based sessions, token rotation, Content Security Policy, secret management, HTTPS, audit logs, and penetration testing.",
        fill="FFF5E5",
        accent=GOLD,
    )

    # Realtime and UX.
    add_heading(doc, "Real-time behavior", level=1, page_break=True)
    realtime_rows = [
        ("event:update", "Created, updated, or deleted event", "Refresh event and dashboard views"),
        ("schedule:update", "Session created or updated", "Refresh event schedule"),
        ("booth:update", "Booth created, allocated, reserved, or visited", "Refresh floor and analytics"),
        ("application:update", "Application status changed", "Refresh organizer/exhibitor application views"),
        ("message:new", "Private message created", "Refresh recipient message view"),
    ]
    add_table(doc, ["Socket event", "Triggered by", "Client effect"], realtime_rows, [1.45, 2.7, 2.35], font_size=9)
    add_paragraph(
        doc,
        "The useRealtime hook keeps the current refresh callback in a ref so the socket connection does not need to reconnect on every render. A signed-in user emits user:join with the account ID and joins the server-side user:<id> room for private message delivery.",
    )

    add_heading(doc, "Responsive, accessible, and loading behavior", level=1)
    quality_rows = [
        ("Desktop navigation", "Full navigation visible; mobile menu hidden above the 760 px breakpoint."),
        ("Mobile navigation", "Hamburger visible; menu opens vertically and closes after navigation."),
        ("Section links", "Expos and Platform update the hash and smooth-scroll to the correct home section."),
        ("Page loaders", "Home event cards, dashboard, and event details use purpose-built skeleton layouts."),
        ("Global loaders", "A top synchronization bar tracks active API requests; branded loader covers route transitions."),
        ("Action loaders", "Authentication, bookmark, save, submit, send, and mutation controls expose busy states."),
        ("Error feedback", "Server messages, field errors, page error states, retry actions, and toasts."),
        ("Accessibility", "Semantic headings, labels, roles, aria-live status, busy labels, and keyboard controls."),
        ("Reduced motion", "Animations and smooth scrolling are disabled when prefers-reduced-motion is enabled."),
        ("Responsive data layout", "Event cards, dashboards, metrics, forms, floor plan, and footer reflow across breakpoints."),
    ]
    add_table(doc, ["Area", "Behavior"], quality_rows, [1.65, 4.85], font_size=8.7, first_col_bold=True)
    add_callout(
        doc,
        "Loader implementation",
        "NetworkActivityLoader subscribes to the API request counter; RouteTransitionLoader follows router transition state; keepLoaderVisible prevents imperceptibly short flashes; page skeletons mirror final content geometry.",
        fill=PALE_BLUE,
        accent=DARK_BLUE,
    )

    # Setup.
    add_heading(doc, "Setup and local operation", level=1, page_break=True)
    add_heading(doc, "Prerequisites", level=2)
    for item in [
        "Git",
        "Node.js 20.19+ or 22.12+",
        "npm 10+",
        "MongoDB Community Server for persistent local data, or memory mode for a temporary demo",
    ]:
        add_bullet(doc, item, bullet_id)

    add_heading(doc, "Clone and install", level=2)
    add_code_block(
        doc,
        """git clone <repository-url>
cd <repository-folder>
npm install""",
    )
    add_paragraph(
        doc,
        "The root package uses npm workspaces, so the single npm install command installs root tooling plus client and server dependencies.",
    )

    add_heading(doc, "Environment file", level=2)
    add_code_block(
        doc,
        """PORT=5000
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace-with-a-long-random-local-secret
MONGO_URI=mongodb://127.0.0.1:27017/eventsphere
USE_MEMORY_DB=false
SEED_DATA=true
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000""",
    )
    add_table(
        doc,
        ["Variable", "Purpose"],
        [
            ("PORT", "Express and Socket.IO listener port"),
            ("CLIENT_URL", "Allowed frontend origin"),
            ("JWT_SECRET", "JWT signing secret; never commit a real production value"),
            ("MONGO_URI", "MongoDB host, port, and database"),
            ("USE_MEMORY_DB", "Select memory adapter when true"),
            ("SEED_DATA", "Insert deterministic demo records unless false"),
            ("VITE_API_URL", "Frontend REST base URL"),
            ("VITE_SOCKET_URL", "Documented frontend Socket.IO URL"),
        ],
        [1.55, 4.95],
        font_size=9.2,
        first_col_bold=True,
    )

    add_heading(doc, "MongoDB options", level=2)
    for label, text in [
        ("Installed MongoDB", "Recommended for a GitHub clone. Start the local service on 127.0.0.1:27017 and run npm run dev."),
        ("Portable MongoDB", "The helper supports tools/mongodb/MongoDB/Server/8.0/bin, but this large platform-specific folder is ignored by Git."),
        ("Memory mode", "Run npm run dev:memory when persistence is not required. All records reset when the API stops."),
    ]:
        add_bullet(doc, f"{label}: {text}", bullet_id, bold_label=f"{label}:")

    add_heading(doc, "Development commands", level=2)
    commands = [
        ("npm run dev", "MongoDB helper + API watch mode + Vite frontend"),
        ("npm run dev:memory", "Memory API + Vite frontend"),
        ("npm run dev:api:mongo", "MongoDB helper + API only"),
        ("npm run mongo:check", "Verify database connection and collection counts"),
        ("npm run build", "Create optimized client/dist build"),
        ("npm start", "Start server without watch mode"),
        ("npm test", "Backend and frontend test suites"),
        ("npm run test:api", "API contracts with memory store"),
        ("npm run test:api:mongo", "API contracts with isolated MongoDB"),
        ("npm run test:e2e", "Build and run Chromium journeys"),
        ("npm run test:load", "Concurrent public API read smoke test"),
        ("npm run test:all", "Unit/integration plus E2E suite"),
    ]
    add_table(doc, ["Command", "Purpose"], commands, [2.05, 4.45], font_size=9, first_col_bold=True)

    add_heading(doc, "Local URLs and ports", level=2)
    add_table(
        doc,
        ["Service", "URL / port", "Use"],
        [
            ("Frontend", "http://localhost:5173", "Application UI"),
            ("API info", "http://localhost:5000/api", "Route group information"),
            ("Health", "http://localhost:5000/api/health", "API and database status"),
            ("Events", "http://localhost:5000/api/events", "Published events JSON"),
            ("MongoDB", "127.0.0.1:27017", "Persistent database"),
            ("E2E API", "127.0.0.1:5001", "Isolated Playwright backend"),
            ("E2E preview", "127.0.0.1:4173", "Built Playwright frontend"),
        ],
        [1.2, 2.55, 2.75],
        font_size=9,
    )

    add_heading(doc, "Demo accounts", level=2)
    add_table(
        doc,
        ["Role", "Email", "Password"],
        [
            ("Organizer", "organizer@eventsphere.dev", "Password123!"),
            ("Exhibitor", "exhibitor@eventsphere.dev", "Password123!"),
            ("Attendee", "attendee@eventsphere.dev", "Password123!"),
        ],
        [1.25, 3.35, 1.9],
        font_size=9.5,
    )

    # Testing.
    add_heading(doc, "Testing and quality evidence", level=1, page_break=True)
    figure = add_figure(
        doc,
        testing_path,
        "Layered automated testing strategy and latest verified result.",
        figure,
        width=6.3,
        alt_text="Testing strategy diagram showing load, browser, API contract, unit, and component test layers.",
    )
    add_heading(doc, "Test suite design", level=2)
    test_rows = [
        ("Backend unit/integration", "server/test", "Tokens, validation, routing, permissions, workflows, and error cases"),
        ("Frontend unit/component", "client/src/**/*.test.*", "API serialization, auth headers, error propagation, and loader components"),
        ("MongoDB contracts", "server/test/api.contract.test.js", "Every documented endpoint against isolated real MongoDB"),
        ("Browser E2E", "tests/e2e/eventsphere.spec.js", "Attendee, organizer, and new-account journeys"),
        ("Load smoke", "scripts/load-smoke.mjs", "Concurrent GET /api/events requests and latency summary"),
        ("Build check", "npm run build", "Vite production compilation and asset generation"),
    ]
    add_table(doc, ["Layer", "Location", "Coverage"], test_rows, [1.55, 2.25, 2.7], font_size=8.7)

    add_heading(doc, "End-to-end scenarios", level=2)
    for item in [
        "Attendee discovers an expo, signs in, opens the event, and bookmarks a session.",
        "Organizer signs in, opens applications, and approves Nova Robotics.",
        "New attendee sees password guidance, registers, observes route loading, logs out, and signs back in.",
    ]:
        add_bullet(doc, item, bullet_id)

    add_heading(doc, "Security assertions in API tests", level=2)
    for item in [
        "Public users cannot reveal draft events with includeDrafts=true.",
        "Organizer-only routes reject attendee and exhibitor tokens.",
        "Exhibitors cannot reserve a booth for another user.",
        "Exhibitors cannot overwrite another profile owner ID.",
        "Messages, notifications, applications, feedback, and analytics enforce access rules.",
        "Passwords are hashed and security headers, JWT checks, and auth rate limits are active.",
    ]:
        add_bullet(doc, item, bullet_id)

    add_heading(doc, "Test isolation", level=2)
    add_paragraph(
        doc,
        "The default backend suite uses the deterministic memory adapter. The MongoDB API suite uses an isolated eventsphere_contract_test database. Playwright starts the API on port 5001 with eventsphere_e2e and the built frontend on port 4173. Test databases are separate from the normal eventsphere development database.",
    )

    # Deployment and operations.
    add_heading(doc, "Deployment and operations", level=1, page_break=True)
    add_heading(doc, "Recommended production topology", level=2)
    for item in [
        "Build the React client and serve client/dist through a static host or CDN.",
        "Run one or more stateless Express API instances behind a reverse proxy or load balancer.",
        "Use a managed MongoDB replica set with automated backups and tested restore procedures.",
        "Store JWT_SECRET, MONGO_URI, and service credentials in the hosting platform secret manager.",
        "Set NODE_ENV=production and CLIENT_URL to the deployed HTTPS frontend origin.",
        "Enable WebSocket support at the proxy and use a shared Socket.IO adapter for multiple API instances.",
        "Connect forgot-password to a transactional email provider; production responses do not include reset tokens.",
        "Centralize logs and add uptime, latency, error-rate, database, and backup alerts.",
    ]:
        add_bullet(doc, item, bullet_id)

    add_heading(doc, "Production acceptance checklist", level=2)
    production_rows = [
        ("HTTPS and domain", "Pending deployment", "Valid TLS, redirects, security headers, configured origin"),
        ("Managed MongoDB", "Pending deployment", "Replica set, least privilege, encryption, backup policy"),
        ("Secrets", "Pending deployment", "No secrets in repository; platform secret store used"),
        ("Email reset", "Pending provider", "Reset link delivery, expiry, abuse monitoring"),
        ("Monitoring", "Pending platform", "Health, latency, 4xx/5xx, logs, and alert ownership"),
        ("Backup recovery", "Pending operations", "Automated schedule plus documented restore drill"),
        ("Horizontal scale", "Pending demand", "Shared Socket.IO adapter and stateless API validation"),
        ("Browser certification", "Partial", "Chromium verified; formal Firefox/Safari/device matrix pending"),
        ("Legal/privacy review", "Pending policy", "Retention, deletion, cookie/token, and jurisdiction review"),
        ("Penetration testing", "Pending external review", "Independent security test before public launch"),
    ]
    add_table(doc, ["Control", "Current status", "Production evidence required"], production_rows, [1.55, 1.55, 3.4], font_size=8.4)

    add_heading(doc, "Monitoring and maintenance", level=2)
    for item in [
        "Monitor GET /api/health and alert when the API or database is unavailable.",
        "Track request latency, response codes, authentication failures, and rate-limit events.",
        "Review dependency updates and run npm test, npm run build, and npm run test:e2e before merging.",
        "Back up MongoDB and perform restore tests on a defined schedule.",
        "Review database indexes as event, application, message, and registration volume grows.",
        "Maintain API and compliance documentation whenever a route or user workflow changes.",
    ]:
        add_bullet(doc, item, bullet_id)

    # Troubleshooting.
    add_heading(doc, "Troubleshooting", level=1, page_break=True)
    troubleshooting = [
        ("White frontend screen", "Confirm Vite is on 5173, open the browser console, hard refresh, and verify /api/health. A successful HTML response alone does not prove React rendered."),
        ("EADDRINUSE on 5000", "An old API is still running. Stop the identified process or the original npm run dev terminal."),
        ("Vite uses 5174", "Port 5173 is occupied. Stop the old frontend and restart so documented URLs and origins remain consistent."),
        ("MongoDB connection error", "Start MongoDB, verify MONGO_URI, run npm run mongo:check, or use npm run dev:memory."),
        ("Portable mongod missing", "tools/mongodb is ignored by Git. Install MongoDB Community or use memory mode."),
        ("npm.ps1 disabled", "Use Command Prompt or call npm.cmd install and npm.cmd run dev in PowerShell."),
        ("Registration rejected", "Check name, email, 8+ character password, uppercase, number, matching confirmation, consent, and duplicate email."),
        ("401 response", "Sign in again; the token is missing, invalid, or expired."),
        ("403 response", "The signed-in role does not have permission for that operation."),
        ("Route not found", "Use the documented /api routes on port 5000 and the React UI on port 5173."),
        ("E2E server conflict", "The suite intentionally requires free ports 5001 and 4173 because reuseExistingServer is false."),
    ]
    add_table(doc, ["Symptom", "Resolution"], troubleshooting, [1.65, 4.85], font_size=8.7, first_col_bold=True)

    add_heading(doc, "Windows port inspection", level=2)
    add_code_block(
        doc,
        """Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in 27017,5000,5001,5173,5174,4173 } |
  Select-Object LocalPort,OwningProcess""",
    )
    add_callout(
        doc,
        "Process safety",
        "Inspect the exact PID and command line before stopping a process. Do not terminate unrelated Node.js or MongoDB services.",
        fill="FFF1F1",
        accent=RED,
    )

    # Maintenance roadmap.
    add_heading(doc, "Maintenance and enhancement roadmap", level=1, page_break=True)
    roadmap = [
        ("High", "Transactional password-reset email", "Complete production account recovery"),
        ("High", "Deployment pipeline and secret management", "Repeatable secure releases"),
        ("High", "Managed MongoDB backups and restore tests", "Operational resilience"),
        ("Medium", "Refresh-token or hardened cookie session strategy", "Improved long-lived session security"),
        ("Medium", "Shared Socket.IO adapter", "Multi-instance real-time scaling"),
        ("Medium", "Stricter schemas and compound indexes", "Data quality and high-volume performance"),
        ("Medium", "Firefox and Safari test projects", "Expanded browser certification"),
        ("Medium", "File/object storage for application documents and logos", "Replace document URL references"),
        ("Low", "Administrative audit trail", "Track material account and event operations"),
        ("Low", "Internationalization and timezone preferences", "Support broader event regions"),
        ("Low", "Advanced analytics aggregation", "Scale reporting beyond application-side calculations"),
    ]
    add_table(doc, ["Priority", "Enhancement", "Outcome"], roadmap, [0.8, 3.2, 2.5], font_size=8.8)

    # Appendices.
    add_heading(doc, "Appendix A - Repository structure", level=1, page_break=True)
    add_code_block(
        doc,
        """EventSphere-Managment/
|-- client/
|   |-- src/components/      Shared UI, floor plan, loaders, layout, toast
|   |-- src/context/         Authentication state
|   |-- src/hooks/           Socket.IO refresh hook
|   |-- src/lib/             API client, router, loading helpers
|   |-- src/pages/           Home, auth, dashboard, event details
|   `-- vite.config.js
|-- server/
|   |-- src/db/              Mongoose models, stores, seed data
|   |-- src/routes/          Auth, events, management, engagement
|   |-- src/app.js           Express composition
|   |-- src/config.js        Environment normalization
|   |-- src/auth.js          JWT and role middleware
|   `-- src/index.js         HTTP and Socket.IO startup
|-- tests/e2e/               Playwright journeys
|-- scripts/                 Mongo helper, Mongo check, load smoke
|-- docs/                    API, test, user, developer, compliance docs
|-- package.json             Root workspace scripts
|-- playwright.config.js
`-- README.md""",
    )

    add_heading(doc, "Appendix B - Registration rules", level=1)
    add_table(
        doc,
        ["Field", "Rule"],
        [
            ("Full name", "Trimmed; minimum 2 characters; maximum 80"),
            ("Email", "Valid email format; normalized to lowercase; unique"),
            ("Password", "Minimum 8 characters; at least one uppercase letter and one number"),
            ("Confirm password", "Client-side match with password"),
            ("Role", "organizer, exhibitor, or attendee"),
            ("Consent", "Must be accepted"),
        ],
        [1.55, 4.95],
        font_size=9.2,
    )

    add_heading(doc, "Appendix C - Analytics definitions", level=1)
    add_table(
        doc,
        ["Metric", "Definition"],
        [
            ("Attendees", "Unique users with event-type registrations for the selected event"),
            ("Exhibitor applications", "Count of all event applications"),
            ("Approved exhibitors", "Applications with approved status"),
            ("Booth occupancy", "Percentage of booths whose status is not available"),
            ("Booth traffic", "Sum of recorded booth visit counters"),
            ("Average rating", "Mean of numeric feedback ratings, rounded to one decimal"),
            ("Session popularity", "Sessions sorted by bookmark registration count"),
        ],
        [1.65, 4.85],
        font_size=9.2,
    )

    add_heading(doc, "Appendix D - Glossary", level=1)
    glossary = [
        ("API", "Application Programming Interface used by the client to access server data and operations."),
        ("JWT", "Signed JSON Web Token that represents an authenticated EventSphere session."),
        ("MERN", "MongoDB, Express, React, and Node.js technology stack."),
        ("Mongoose", "MongoDB object modeling library used by MongoStore."),
        ("SPA", "Single-page application; navigation updates the view without full document reloads."),
        ("Socket.IO", "Real-time transport used for operational update notifications and private messages."),
        ("Store abstraction", "Shared CRUD interface implemented by MongoStore and MemoryStore."),
        ("E2E", "End-to-end browser testing of complete user journeys."),
        ("RBAC", "Role-based access control for organizer, exhibitor, and attendee capabilities."),
        ("Seed data", "Deterministic demo records inserted into an empty development store."),
    ]
    add_table(doc, ["Term", "Definition"], glossary, [1.35, 5.15], font_size=9.2, first_col_bold=True)

    add_heading(doc, "Appendix E - Source documents", level=1)
    source_rows = [
        ("README.md", "GitHub onboarding, setup, commands, architecture, testing, and troubleshooting"),
        ("docs/API.md", "REST route and Socket.IO reference"),
        ("docs/API_TEST_REPORT.md", "Per-route real-MongoDB test evidence"),
        ("docs/USER_GUIDE.md", "Role-based usage guide"),
        ("docs/DEVELOPER_GUIDE.md", "Architecture, security, testing, and operations"),
        ("docs/WINDOWS_TESTING_GUIDE.md", "Windows commands, ports, accounts, and loader checks"),
        ("docs/REQUIREMENTS_COMPLIANCE.md", "Project brief coverage and production-only acceptance items"),
        ("MERN-EventSphere_Management (2).pdf", "Original project brief supplied for the implementation"),
    ]
    add_table(doc, ["Source", "Use in this manual"], source_rows, [2.65, 3.85], font_size=9)
    add_callout(
        doc,
        "Documentation maintenance",
        "Update this manual whenever user roles, API contracts, environment variables, database collections, test evidence, or deployment assumptions change.",
    )

    add_paragraph(
        doc,
        "END OF DOCUMENT",
        bold=True,
        color=PURPLE,
        size=10,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        after=0,
    )

    doc.save(OUTPUT_DOCX)
    print(OUTPUT_DOCX)


if __name__ == "__main__":
    build_document()
