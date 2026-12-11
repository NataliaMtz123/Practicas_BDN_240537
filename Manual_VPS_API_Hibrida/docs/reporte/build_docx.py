#!/usr/bin/env python3
"""Build an editable DOCX from the report HTML using only Python's stdlib.

Text, headings and tables remain editable in Word. SVG figures from the report
are embedded as scalable Office images.
"""
from html.parser import HTMLParser
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
from xml.sax.saxutils import escape
import re

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "reporte" / "Reporte_Unidad3_Equipo.html"
TARGET = ROOT / "Reporte_Unidad3_Equipo.docx"


class ReportParser(HTMLParser):
    BLOCK_TAGS = {"h1": "Title", "h2": "Heading1", "h3": "Heading2", "p": "Normal", "li": "ListParagraph", "figcaption": "Caption"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks = []
        self.section_pending_break = False
        self.active_block = None
        self.active_text = []
        self.table_rows = None
        self.current_row = None
        self.current_cell = None
        self.skip_depth = 0
        self.images = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in {"head", "style", "script"}:
            self.skip_depth += 1
            return
        if self.skip_depth:
            return
        if tag == "section":
            self.section_pending_break = bool(self.blocks)
        if tag == "table":
            self.table_rows = []
            return
        if tag == "tr" and self.table_rows is not None:
            self.current_row = []
            return
        if tag in {"td", "th"} and self.current_row is not None:
            self.current_cell = []
            return
        if tag in self.BLOCK_TAGS:
            self.active_block = self.BLOCK_TAGS[tag]
            self.active_text = []
            return
        if tag == "img":
            alt = attrs.get("alt", "Ilustración del reporte")
            source = (SOURCE.parent / attrs.get("src", "")).resolve()
            self.images.append((source, alt))
            self.blocks.append(("Image", len(self.images) - 1))
        elif tag == "br":
            self._append("\n")

    def handle_endtag(self, tag):
        if tag in {"head", "style", "script"}:
            self.skip_depth = max(0, self.skip_depth - 1)
            return
        if self.skip_depth:
            return
        if tag in {"td", "th"} and self.current_cell is not None:
            self.current_row.append("".join(self.current_cell).strip())
            self.current_cell = None
            return
        if tag == "tr" and self.current_row is not None and self.table_rows is not None:
            self.table_rows.append(self.current_row)
            self.current_row = None
            return
        if tag == "table" and self.table_rows is not None:
            if self.table_rows:
                self.blocks.append(("Table", self.table_rows))
            self.table_rows = None
            return
        if self.active_block and tag in {"h1", "h2", "h3", "p", "li", "figcaption"}:
            text = re.sub(r"\s+", " ", "".join(self.active_text)).strip()
            if text:
                style, payload = self.active_block, text
                if style == "ListParagraph":
                    payload = "•  " + payload
                self.blocks.append((style, payload, self.section_pending_break))
                self.section_pending_break = False
            self.active_block = None
            self.active_text = []

    def handle_data(self, data):
        if self.skip_depth:
            return
        self._append(data)

    def _append(self, data):
        if self.current_cell is not None:
            self.current_cell.append(data)
        elif self.active_block:
            self.active_text.append(data)


def paragraph(text, style="Normal", page_break=False):
    ppr = f'<w:pPr><w:pStyle w:val="{style}"/>{"<w:pageBreakBefore/>" if page_break else ""}</w:pPr>'
    lines = text.split("\n")
    runs = []
    for index, line in enumerate(lines):
        if index:
            runs.append("<w:r><w:br/></w:r>")
        if line:
            runs.append(f'<w:r><w:t xml:space="preserve">{escape(line)}</w:t></w:r>')
    return f"<w:p>{ppr}{''.join(runs)}</w:p>"


def table(rows):
    width = max(1, max(len(row) for row in rows))
    cols = "".join('<w:gridCol w:w="1800"/>' for _ in range(width))
    out = ['<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/></w:tblPr>', f"<w:tblGrid>{cols}</w:tblGrid>"]
    for row in rows:
        out.append("<w:tr>")
        for cell in row:
            out.append('<w:tc><w:tcPr><w:tcW w:w="1800" w:type="dxa"/></w:tcPr>')
            out.append(paragraph(cell, "TableText"))
            out.append("</w:tc>")
        for _ in range(width - len(row)):
            out.append('<w:tc><w:tcPr><w:tcW w:w="1800" w:type="dxa"/></w:tcPr><w:p/></w:tc>')
        out.append("</w:tr>")
    out.append("</w:tbl>")
    return "".join(out)


def image_paragraph(image_id, alt, image_path, page_break=False):
    svg = image_path.read_text(encoding="utf-8")
    match = re.search(r'<svg\b[^>]*\bwidth="([0-9.]+)"[^>]*\bheight="([0-9.]+)"', svg)
    if not match:
        match = re.search(r'<svg\b[^>]*\bheight="([0-9.]+)"[^>]*\bwidth="([0-9.]+)"', svg)
        ratio = float(match.group(1)) / float(match.group(2)) if match else 0.5
    else:
        ratio = float(match.group(2)) / float(match.group(1))
    cx = 6_400_800
    cy = int(cx * ratio)
    return f'''<w:p><w:pPr>{"<w:pageBreakBefore/>" if page_break else ""}<w:jc w:val="center"/></w:pPr><w:r><w:drawing>
<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="{cx}" cy="{cy}"/><wp:docPr id="{image_id}" name="Figura {image_id}" descr="{escape(alt)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="{image_id}" name="Figura {image_id}" descr="{escape(alt)}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId{image_id + 1}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>
</wp:inline></w:drawing></w:r></w:p>'''


styles = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="320"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:color w:val="12483D"/><w:sz w:val="44"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:color w:val="12483D"/><w:sz w:val="34"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:color w:val="177361"/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="Caption"/><w:basedOn w:val="Normal"/><w:rPr><w:i/><w:color w:val="43645F"/><w:sz w:val="18"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="TableText"><w:name w:val="Table Text"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="18"/></w:rPr></w:style>
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBDCD8"/><w:left w:val="single" w:sz="4" w:color="CBDCD8"/><w:bottom w:val="single" w:sz="4" w:color="CBDCD8"/><w:right w:val="single" w:sz="4" w:color="CBDCD8"/><w:insideH w:val="single" w:sz="4" w:color="CBDCD8"/><w:insideV w:val="single" w:sz="4" w:color="CBDCD8"/></w:tblBorders></w:tblPr></w:style>
</w:styles>'''


def main():
    parser = ReportParser()
    parser.feed(SOURCE.read_text(encoding="utf-8"))
    body = []
    for item in parser.blocks:
        kind, payload = item[0], item[1]
        page_break = item[2] if len(item) > 2 else False
        if kind == "Table":
            body.append(table(payload))
        elif kind == "Image":
            source, alt = parser.images[payload]
            body.append(image_paragraph(payload + 1, alt, source, page_break))
        else:
            body.append(paragraph(payload, kind, page_break))
    document = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>{''.join(body)}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="960" w:right="1080" w:bottom="960" w:left="1080"/></w:sectPr></w:body></w:document>'''
    content_types = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="svg" ContentType="image/svg+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'''
    rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'''
    relationships = ['<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>']
    for index, (image_path, _alt) in enumerate(parser.images, start=1):
        if not image_path.is_file():
            raise FileNotFoundError(f"No se encuentra la figura del reporte: {image_path}")
        relationships.append(f'<Relationship Id="rId{index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/figure-{index}.svg"/>')
    doc_rels = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">{''.join(relationships)}</Relationships>'''
    with ZipFile(TARGET, "w", ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", content_types)
        archive.writestr("_rels/.rels", rels)
        archive.writestr("word/document.xml", document)
        archive.writestr("word/styles.xml", styles)
        archive.writestr("word/_rels/document.xml.rels", doc_rels)
        for index, (image_path, _alt) in enumerate(parser.images, start=1):
            archive.write(image_path, f"word/media/figure-{index}.svg")
    print(f"DOCX editable generado: {TARGET.name}; bloques={len(parser.blocks)}; tablas={sum(1 for b in parser.blocks if b[0] == 'Table')}; figuras={len(parser.images)}")


if __name__ == "__main__":
    main()
