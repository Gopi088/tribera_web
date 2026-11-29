"""Apply approved text fragments to the original PDF without rebuilding its layout.

Requires PyMuPDF, fonttools and brotli. Draft by default; --publish updates runtime assets.
"""

import base64
import hashlib
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

import pymupdf as fitz
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parent.parent
SPEC = ROOT / "src/data/v9/sample-report-copy.json"
spec = json.loads(SPEC.read_text())
original = fitz.open(ROOT / spec["sourcePdf"])
edited = fitz.open(ROOT / spec["sourcePdf"])
output = ROOT / "artifacts/sample-report-copy"
output.mkdir(parents=True, exist_ok=True)
font_path = ROOT / "public/fonts/fraunces-400.ttf"
font = fitz.Font(fontfile=str(font_path))
mono_path = output / "jetbrains-mono-400.ttf"
mono = TTFont(ROOT / "public/fonts/jetbrains-mono-400.woff2")
mono.flavor = None
mono.save(mono_path)
body_path = output / "inter-tight-400.ttf"
body = TTFont(ROOT / "public/fonts/inter-tight-400.woff2")
body.flavor = None
body.save(body_path)
fonts = {
    "Fraunces-Regular": (font_path, font),
    "JetBrainsMono-Regular": (mono_path, fitz.Font(fontfile=str(mono_path))),
    "InterTight-Regular": (body_path, fitz.Font(fontfile=str(body_path))),
}
allowed = {}
preview_insertions = []
preview_masks = []

for edit_number, edit in enumerate(spec["edits"]):
    index = edit["page"] - 1
    page = edited[index]
    fragments = page.search_for(edit["old"])
    if len(fragments) != len(edit["newLines"]):
        raise ValueError("Replacement must preserve the original line count")
    spans = [
        span
        for block in page.get_text("dict")["blocks"]
        for line in block.get("lines", [])
        for span in line["spans"]
    ]
    insertions = []
    for rect, text in zip(fragments, edit["newLines"]):
        span = next(s for s in spans if fitz.Rect(s["bbox"]).contains(rect.tl + (0.1, 0.1)))
        if span["font"] not in fonts:
            raise ValueError("Unexpected source font; inspect the PDF before editing")
        edit_font_path, edit_font = fonts[span["font"]]
        fill = next(
            (drawing["fill"]
            for drawing in reversed(page.get_drawings())
            if drawing["fill"] and drawing["rect"].contains(rect.tl)),
            (1, 1, 1),
        )
        width = edit_font.text_length(text, fontsize=span["size"])
        # Original verdict text column ends at x=533 points. Never resize to fit.
        if rect.x0 + width > 533:
            raise ValueError("Copy exceeds the original text column")
        color = tuple(((span["color"] >> shift) & 255) / 255 for shift in (16, 8, 0))
        insertions.append((rect.x0, span["origin"][1], text, span["size"], color))
        if index == 0:
            preview_insertions.append(insertions[-1])
            preview_masks.append((fitz.Rect(rect.x0 - 0.7, rect.y0 - 0.7, rect.x1 + 0.7, rect.y1 + 0.7), fill))
        allowed.setdefault(index, []).append(
            fitz.Rect(rect.x0 - 2, rect.y0 - 2, max(rect.x1, rect.x0 + width) + 2, rect.y1 + 2)
        )
        page.add_redact_annot(rect, fill=fill, cross_out=False)
    # Remove only the old text, preserving the callout background and other graphics.
    page.apply_redactions(images=0, graphics=0)
    resource = f"copy-edit-{edit_number}"
    page.insert_font(fontname=resource, fontfile=str(edit_font_path))
    for x, y, text, size, color in insertions:
        page.insert_text((x, y), text, fontname=resource, fontsize=size, color=color)

pdf_path = output / "sample-write-up.pdf"
edited.save(pdf_path, garbage=3, deflate=True)
edited.close()
edited = fitz.open(pdf_path)
if len(edited) != len(original):
    raise ValueError("Page count changed")

changed_pixels = 0
for index in range(len(original)):
    before = original[index].get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
    after = edited[index].get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
    if (before.width, before.height) != (after.width, after.height):
        raise ValueError("Page geometry changed")
    if index not in allowed:
        if before.samples != after.samples:
            raise ValueError("Untouched page changed visually")
        continue
    regions = [r * fitz.Matrix(2, 2) for r in allowed[index]]
    for byte, (a, b) in enumerate(zip(before.samples, after.samples)):
        if a == b:
            continue
        pixel = byte // before.n
        x, y = pixel % before.width, pixel // before.width
        if not any(r.contains(fitz.Point(x, y)) for r in regions):
            raise ValueError(f"Unexpected visual change outside edited text: {x}, {y}")
        changed_pixels += 1
    before.save(output / f"page-{index + 1}-before.png")
    after.save(output / f"page-{index + 1}-after.png")

for edit in spec["edits"]:
    text = " ".join(edited[edit["page"] - 1].get_text(sort=True).split())
    if edit["old"] in text or any(line not in text for line in edit["newLines"]):
        raise ValueError("Text replacement did not complete")

# Preserve the original preview's raster pixels. Re-exporting the whole PDF can
# change font rendering everywhere even when the PDF geometry is unchanged.
source_html = (ROOT / spec["sourcePreviewHtml"]).read_text()
image_b64 = re.search(r"data:image/jpeg;base64,([A-Za-z0-9+/=]+)", source_html).group(1)
original_preview = base64.b64decode(image_b64)
overlay = fitz.open()
overlay_page = overlay.new_page(width=original[0].rect.width, height=original[0].rect.height)
overlay_page.insert_font(fontname="copy-edit", fontfile=str(font_path))
for x, y, text, size, color in preview_insertions:
    overlay_page.insert_text((x, y), text, fontname="copy-edit", fontsize=size, color=color)

namespace = "http://www.w3.org/2000/svg"
ET.register_namespace("", namespace)
ET.register_namespace("xlink", "http://www.w3.org/1999/xlink")
svg = ET.fromstring(overlay_page.get_svg_image(text_as_path=True))
svg.set("width", "1270")
svg.set("height", "1797")
svg.set("viewBox", "0 0 1270 1797")
sx, sy = 1270 / original[0].rect.width, 1797 / original[0].rect.height
paths = ET.Element(f"{{{namespace}}}g", {"transform": f"scale({sx} {sy})"})
for child in list(svg):
    if child.tag != f"{{{namespace}}}defs":
        svg.remove(child)
        paths.append(child)
masks = ET.SubElement(svg, f"{{{namespace}}}g", {"transform": f"scale({sx} {sy})"})
for rect, color in preview_masks:
    fill = "#" + "".join(f"{round(channel * 255):02x}" for channel in color)
    ET.SubElement(masks, f"{{{namespace}}}rect", {
        "x": str(rect.x0), "y": str(rect.y0), "width": str(rect.width), "height": str(rect.height), "fill": fill,
    })
svg.append(paths)
overlay_bytes = ET.tostring(svg, encoding="utf-8")
(output / "copy-overlay.svg").write_bytes(overlay_bytes)
(output / "original-preview.jpg").write_bytes(original_preview)

if "--publish" in sys.argv:
    pdf_bytes = pdf_path.read_bytes()
    (ROOT / "netlify/functions/_assets/sample-write-up.pdf").write_bytes(pdf_bytes)
    (ROOT / "public/images/v9/sample/write-up-page-one.jpg").write_bytes(original_preview)
    (ROOT / "public/images/v9/sample/write-up-page-one.svg").unlink(missing_ok=True)
    (ROOT / "src/data/v9/sample-report-overlay.svg").write_bytes(overlay_bytes)
    digest = lambda data: hashlib.sha256(data).hexdigest()
    manifest = {
        "copySpecSha256": digest(SPEC.read_bytes()),
        "sourcePdfSha256": digest((ROOT / spec["sourcePdf"]).read_bytes()),
        "pdfSha256": digest(pdf_bytes),
        "originalPreviewSha256": digest(original_preview),
        "overlaySha256": digest(overlay_bytes),
        "previewEditedAreas": [[r.x0 * sx, r.y0 * sy, r.x1 * sx, r.y1 * sy] for r in allowed.get(0, [])],
        "pages": len(edited),
        "visualCheck": "No changes outside approved text areas; untouched pages identical",
    }
    (ROOT / "src/data/v9/sample-report-assets.json").write_text(json.dumps(manifest, indent=2) + "\n")

print(f"Replaced approved copy in {len(allowed)} page(s); no visual changes outside the text areas.")
print("Published PDF and preview." if "--publish" in sys.argv else "Draft only. Add --publish after review.")
