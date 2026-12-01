"""Ficha técnica en PDF con reportlab: mismo diseño que tenía la versión .NET (QuestPDF)."""

from __future__ import annotations

import io
from datetime import timedelta, timezone
from decimal import Decimal

from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen import canvas as pdf_canvas
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from xml.sax.saxutils import escape

from ..application.queries import Datasheet

ACCENT = colors.HexColor("#1E3A8A")
INK = colors.HexColor("#111827")
MUTED = colors.HexColor("#6B7280")
LINE = colors.HexColor("#E5E7EB")
SURFACE = colors.HexColor("#F8F9FA")
NOT_PROVIDED = "—"
BOLIVIA = timezone(timedelta(hours=-4))
MARGIN = 36

STATUS_LABELS = {"available": "Disponible", "reserved": "Reservada", "sold": "Vendida", "delivered": "Entregada"}


def _style(name: str, **kwargs: object) -> ParagraphStyle:
    base: dict[str, object] = {"fontName": "Helvetica", "fontSize": 10, "leading": 13, "textColor": INK}
    base.update(kwargs)
    return ParagraphStyle(name, **base)  # type: ignore[arg-type]


STYLES = {
    "kicker": _style("kicker", fontName="Helvetica-Bold", fontSize=9, textColor=colors.white),
    "title": _style("title", fontName="Helvetica-Bold", fontSize=20, leading=24, textColor=colors.white),
    "subtitle": _style("subtitle", textColor=colors.white),
    "price_label": _style("price_label", fontSize=9, textColor=colors.white, alignment=TA_RIGHT),
    "price": _style("price", fontName="Helvetica-Bold", fontSize=16, leading=20, textColor=colors.white, alignment=TA_RIGHT),
    "section": _style("section", fontName="Helvetica-Bold", fontSize=9, textColor=ACCENT),
    "label": _style("label", textColor=MUTED),
    "body": _style("body"),
    "value": _style("value", fontName="Helvetica-Bold"),
    "note": _style("note", fontName="Helvetica-Oblique", textColor=MUTED),
    "footer": _style("footer", fontSize=8, leading=10, textColor=MUTED),
}


def money(amount: Decimal) -> str:
    """Formato de Bolivia: "Bs 52.900,00"."""
    text = f"{Decimal(amount):,.2f}"
    return "Bs " + text.replace(",", "_").replace(".", ",").replace("_", ".")


def measure(value: Decimal | int | None, unit: str) -> str:
    if value is None:
        return NOT_PROVIDED
    if isinstance(value, int):
        return f"{value:,}".replace(",", ".") + f" {unit}"
    number = Decimal(value).quantize(Decimal("0.1"))
    text = f"{number:f}"
    if text.endswith(".0"):
        text = text[:-2]
    return text.replace(".", ",") + f" {unit}"


class _NumberedCanvas(pdf_canvas.Canvas):
    """Canvas en dos pasadas para escribir "Página X de Y" en el pie."""

    def __init__(self, *args: object, footer_text: str = "", **kwargs: object) -> None:
        super().__init__(*args, **kwargs)  # type: ignore[arg-type]
        self._saved_pages: list[dict[str, object]] = []
        self._footer_text = footer_text

    def showPage(self) -> None:  # noqa: N802 - nombre de reportlab
        self._saved_pages.append(dict(self.__dict__))
        self._startPage()

    def save(self) -> None:
        total = len(self._saved_pages)
        for state in self._saved_pages:
            self.__dict__.update(state)
            self._draw_footer(total)
            super().showPage()
        super().save()

    def _draw_footer(self, total: int) -> None:
        width, _ = A4
        self.setStrokeColor(LINE)
        self.setLineWidth(0.5)
        self.line(MARGIN, 40, width - MARGIN, 40)
        self.setFont("Helvetica", 8)
        self.setFillColor(MUTED)
        self.drawString(MARGIN, 28, self._footer_text)
        self.drawRightString(width - MARGIN, 28, f"Página {self._pageNumber} de {total}")


class ReportLabDatasheetRenderer:
    def render(self, datasheet: Datasheet) -> bytes:
        buffer = io.BytesIO()
        document = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=MARGIN,
            rightMargin=MARGIN,
            topMargin=MARGIN,
            bottomMargin=MARGIN + 24,
            title=f"Ficha técnica · {datasheet.title}",
            author="MotoFlow",
            subject="Ficha técnica de la motocicleta",
        )
        generated = datasheet.generated_at.astimezone(BOLIVIA).strftime("%d/%m/%Y %H:%M")
        footer = f"Generada el {generated} (hora de Bolivia). Precios en bolivianos, referenciales y sujetos a cambio sin previo aviso."
        story = [self._header(datasheet, document.width), Spacer(1, 18), *self._content(datasheet, document.width)]
        document.build(story, canvasmaker=lambda *args, **kwargs: _NumberedCanvas(*args, footer_text=footer, **kwargs))
        return buffer.getvalue()

    def _header(self, datasheet: Datasheet, width: float) -> Table:
        subtitle = " · ".join(part for part in (datasheet.category, f"{datasheet.engine_cc} cc") if part and part.strip())
        left = [
            Paragraph("MOTOFLOW · FICHA TÉCNICA", STYLES["kicker"]),
            Spacer(1, 6),
            Paragraph(escape(datasheet.title), STYLES["title"]),
            Paragraph(escape(subtitle), STYLES["subtitle"]),
        ]
        right = [
            Paragraph("Precio base" if datasheet.unit_id is None else "Precio", STYLES["price_label"]),
            Paragraph(money(datasheet.price), STYLES["price"]),
        ]
        table = Table([[left, right]], colWidths=[width - 150, 150])
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), ACCENT),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 18),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 18),
                    ("TOPPADDING", (0, 0), (-1, -1), 18),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 18),
                ]
            )
        )
        return table

    def _content(self, datasheet: Datasheet, width: float) -> list[object]:
        specs = datasheet.specs
        story: list[object] = []
        if datasheet.unit_id is not None:
            status = STATUS_LABELS.get(datasheet.status or "", datasheet.status) if datasheet.status else NOT_PROVIDED
            story += self._section(
                "Unidad",
                [
                    ("VIN", datasheet.vin or NOT_PROVIDED),
                    ("Color", datasheet.color or NOT_PROVIDED),
                    ("Año", str(datasheet.year) if datasheet.year is not None else NOT_PROVIDED),
                    ("Estado", status or NOT_PROVIDED),
                ],
                width,
            )
        story += self._section(
            "Motor y transmisión",
            [
                ("Motor", specs.engine_type or NOT_PROVIDED),
                ("Cilindrada", f"{datasheet.engine_cc} cc"),
                ("Potencia", measure(specs.power_hp, "HP")),
                ("Torque", measure(specs.torque_nm, "Nm")),
                ("Transmisión", specs.transmission or NOT_PROVIDED),
                ("Alimentación", specs.fuel_system or NOT_PROVIDED),
                ("Refrigeración", specs.cooling or NOT_PROVIDED),
                ("Arranque", specs.start_system or NOT_PROVIDED),
            ],
            width,
        )
        story += self._section(
            "Chasis",
            [
                ("Freno delantero", specs.front_brake or NOT_PROVIDED),
                ("Freno trasero", specs.rear_brake or NOT_PROVIDED),
                ("Neumáticos", specs.tires or NOT_PROVIDED),
            ],
            width,
        )
        story += self._section(
            "Dimensiones y capacidades",
            [
                ("Tanque de combustible", measure(specs.fuel_capacity_liters, "L")),
                ("Peso", measure(specs.weight_kg, "kg")),
                ("Altura del asiento", measure(specs.seat_height_mm, "mm")),
                ("Velocidad máxima", measure(specs.top_speed_kmh, "km/h")),
            ],
            width,
        )
        if specs.highlights:
            story += self._highlights(specs.highlights, width)
        if specs.has_no_data():
            note = Table(
                [[Paragraph("Esta versión todavía no tiene la ficha técnica completa. Consulta los detalles con tu asesor.", STYLES["note"])]],
                colWidths=[width],
            )
            note.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), SURFACE), ("LEFTPADDING", (0, 0), (-1, -1), 10)]))
            story.append(note)
        return story

    def _section_title(self, title: str, width: float) -> Table:
        heading = Table([[Paragraph(title.upper(), STYLES["section"])]], colWidths=[width])
        heading.setStyle(
            TableStyle(
                [
                    ("LINEBELOW", (0, 0), (-1, -1), 1.5, ACCENT),
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        return heading

    def _section(self, title: str, rows: list[tuple[str, str]], width: float) -> list[object]:
        data = [[Paragraph(escape(label), STYLES["label"]), Paragraph(escape(value), STYLES["value"])] for label, value in rows]
        table = Table(data, colWidths=[width * 2 / 5, width * 3 / 5])
        table.setStyle(
            TableStyle(
                [
                    ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE),
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        return [self._section_title(title, width), table, Spacer(1, 16)]

    def _highlights(self, highlights: str, width: float) -> list[object]:
        lines = [line.strip().lstrip("-• ").strip() for line in highlights.split("\n") if line.strip()]
        data = [[Paragraph("•", STYLES["section"]), Paragraph(escape(line), STYLES["body"])] for line in lines]
        table = Table(data, colWidths=[12, width - 12])
        table.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 5)]))
        return [self._section_title("Equipamiento destacado", width), table, Spacer(1, 16)]
