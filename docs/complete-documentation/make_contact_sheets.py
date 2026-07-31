from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "complete-documentation" / "qa" / "pdf-render"
OUTPUT = ROOT / "docs" / "complete-documentation" / "qa" / "contact-sheets"
OUTPUT.mkdir(parents=True, exist_ok=True)

pages = sorted(SOURCE.glob("page-*.png"))
for sheet_index, start in enumerate(range(0, len(pages), 4), start=1):
    batch = pages[start : start + 4]
    with Image.open(batch[0]) as sample:
        page_width, page_height = sample.size
    gutter = 20
    label_height = 28
    sheet = Image.new(
        "RGB",
        (page_width * 2 + gutter * 3, (page_height + label_height) * 2 + gutter * 3),
        "white",
    )
    draw = ImageDraw.Draw(sheet)
    for index, path in enumerate(batch):
        row, column = divmod(index, 2)
        x = gutter + column * (page_width + gutter)
        y = gutter + row * (page_height + label_height + gutter)
        draw.text((x, y), path.stem.replace("-", " ").title(), fill="#444444")
        with Image.open(path) as page:
            sheet.paste(page.convert("RGB"), (x, y + label_height))
    sheet.save(OUTPUT / f"sheet-{sheet_index:02d}.jpg", quality=90)

print(f"{len(pages)} pages -> {len(list(OUTPUT.glob('sheet-*.jpg')))} contact sheets")
