"""PDF generation with ReportLab. None of these documents is an official government certificate."""
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

GOLD = colors.HexColor("#B8860B")
NAVY = colors.HexColor("#0B0F19")
GREY = colors.HexColor("#475569")
DISCLAIMER = ("Company Registration Portal is a private company-registration service provider. It is not a government body. "
              "This document is not an official certificate and does not confirm approval by the "
              "Department of Registrar of Companies (DRC) or e-ROC.")

_styles = getSampleStyleSheet()
H1 = ParagraphStyle("H1", parent=_styles["Title"], fontSize=20, textColor=NAVY, alignment=0, spaceAfter=4)
H2 = ParagraphStyle("H2", parent=_styles["Heading2"], fontSize=12, textColor=GOLD, spaceBefore=10, spaceAfter=4)
BODY = ParagraphStyle("Body", parent=_styles["BodyText"], fontSize=9.5, leading=13)
SMALL = ParagraphStyle("Small", parent=BODY, fontSize=7.5, textColor=GREY, leading=10)


def P(text, style=BODY):
    return Paragraph(escape(str(text if text is not None else "-")), style)


def money(value, currency="LKR"):
    return f"{currency} {float(value or 0):,.2f}"


def _table(rows, widths=None, header=True):
    data = [[P(c) if not hasattr(c, "wrap") else c for c in r] for r in rows]
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    style = [("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#CBD5E1")),
             ("VALIGN", (0, 0), (-1, -1), "TOP"),
             ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4)]
    if header:
        style += [("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E2E8F0"))]
    t.setStyle(TableStyle(style))
    return t


def _kv(pairs):
    t = Table([[P(k), P(v)] for k, v in pairs], colWidths=[50 * mm, 120 * mm])
    t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#CBD5E1")),
                           ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
                           ("VALIGN", (0, 0), (-1, -1), "TOP")]))
    return t


def _footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(GREY)
    canvas.drawString(20 * mm, 12 * mm, "Company Registration Portal")
    canvas.drawRightString(190 * mm, 12 * mm, f"Page {doc.page}")
    canvas.restoreState()


def _build(title, story_items):
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm,
                            topMargin=18 * mm, bottomMargin=20 * mm, title=title, author="Company Registration Portal")
    story = [P("Company Registration Portal", ParagraphStyle("Brand", parent=H1, fontSize=11, textColor=GOLD)),
             P(title, H1), Spacer(1, 4)] + story_items + [Spacer(1, 12), P(DISCLAIMER, SMALL)]
    doc.build(story, onFirstPage=_footer, onLaterPages=_footer)
    return buf.getvalue()


def _fmt(dt):
    return dt.strftime("%Y-%m-%d %H:%M UTC") if dt else "-"


def _company_block(app):
    c = app.company
    addr = ", ".join(x for x in [c.address_line1, c.address_line2, c.city, c.district, c.postal_code] if x) or "-"
    return [_kv([("Reference", app.reference_no), ("Status", app.status),
                 ("Applicant", app.customer.full_name),
                 ("Company type", c.company_type), ("Preferred name", c.proposed_name_1),
                 ("Alternative names", ", ".join(n for n in [c.proposed_name_2, c.proposed_name_3] if n) or "-"),
                 ("Business activity", c.business_activity),
                 ("Stated capital", money(c.authorized_capital) if c.authorized_capital is not None else "-"),
                 ("Registered office", addr)])]


def _people(app):
    c, out = app.company, []
    out += [P("Directors", H2), _table([["Name", "NIC / Passport", "Nationality"]] +
            [[d.full_name, d.nic_passport, d.nationality] for d in c.directors] or [["-", "-", "-"]])]
    out += [P("Stakeholders", H2), _table([["Name", "NIC / Passport", "Shares", "Type"]] +
            [[s.full_name, s.nic_passport, s.shares_count, s.share_type] for s in c.shareholders] or [["-"] * 4])]
    out += [P("Company Secretary", H2), _table([["Name", "NIC / Passport", "Email"]] +
            [[s.full_name, s.nic_passport, s.email] for s in c.secretaries] or [["-"] * 3])]
    out += [P("Beneficial Owners", H2), _table([["Name", "NIC / Passport", "Ownership %", "Control", "Province / District / DS Office"]] +
            [[b.full_name, b.nic_passport, f"{float(b.ownership_percent):.2f}", b.control_type,
              ", ".join(x for x in [b.province, b.district, b.ds_office] if x) or "-"]
             for b in c.beneficial_owners] or [["-"] * 5])]
    return out


def application_summary_pdf(app):
    return _build("Application Summary", _company_block(app) + _people(app))


def checklist_pdf(app, required_types):
    current = {}
    for d in app.current_documents:
        current.setdefault(d.doc_type, []).append(d)
    rows = [["Required document", "Provided", "Review status"]]
    for t in required_types:
        docs = current.get(t, [])
        rows.append([t, "Yes" if docs else "Missing", ", ".join(d.status for d in docs) or "-"])
    others = [d for t, ds in current.items() if t not in required_types for d in ds]
    items = [_kv([("Reference", app.reference_no), ("Company", app.display_name)]), Spacer(1, 6),
             _table(rows, [80 * mm, 30 * mm, 60 * mm])]
    if others:
        items += [P("Additional documents", H2),
                  _table([["Type", "File", "Status"]] + [[d.doc_type, d.original_filename, d.status] for d in others])]
    items.append(P("Final document requirements are confirmed by Company Registration Portal staff against current DRC / e-ROC guidance.", SMALL))
    return _build("Document Checklist", items)
