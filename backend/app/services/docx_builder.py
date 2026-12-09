"""Plain, single-column Word version of the resume. Real headings and bullets, no tables or images, so portals that ask for .docx read it cleanly."""
from io import BytesIO

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt

from .pdf_builder import SECTION_ORDER, ADDITIONAL_TITLE, _clean


def build_docx(r: dict) -> bytes:
    doc = Document()
    for s in doc.sections:
        s.left_margin = s.right_margin = Inches(0.7)
        s.top_margin = s.bottom_margin = Inches(0.6)
    base = doc.styles["Normal"]
    base.font.name = "Times New Roman"
    base.font.size = Pt(10.5)
    base.paragraph_format.space_after = Pt(0)

    def para(text="", bold=False, italic=False, size=None, align=None, after=0):
        p = doc.add_paragraph()
        run = p.add_run(_clean(text))
        run.bold, run.italic = bold, italic
        if size:
            run.font.size = Pt(size)
        if align:
            p.alignment = align
        p.paragraph_format.space_after = Pt(after)
        return p

    def heading(title):
        p = doc.add_paragraph(style="Heading 2")
        run = p.add_run(title.upper())
        run.font.size, run.font.name, run.bold = Pt(11), "Times New Roman", True
        p.paragraph_format.space_before, p.paragraph_format.space_after = Pt(8), Pt(2)

    def bullets(items):
        for b in items or []:
            if _clean(b):
                p = doc.add_paragraph(_clean(b), style="List Bullet")
                p.paragraph_format.space_after = Pt(0)

    def row(left, right="", bold=True, italic=False):
        text = _clean(left) + ("  |  " + _clean(right) if _clean(right) else "")
        if _clean(text):
            para(text, bold=bold, italic=italic)

    center = WD_ALIGN_PARAGRAPH.CENTER
    para(r.get("name") or "Resume", bold=True, size=20, align=center)
    if r.get("title"):
        para(r["title"], align=center)
    c = r.get("contact") or {}
    parts = [c[k] for k in ("location", "phone", "email") if c.get(k)]
    parts += [(l.get("url") or l.get("label")) for l in c.get("links") or [] if (l.get("url") or l.get("label"))]
    if parts:
        para(" | ".join(parts), size=9.5, align=center, after=2)

    def summary():
        t = (r.get("summary") or r.get("profileSummary") or "").strip()
        if t:
            heading("Summary"); para(t)

    def skills():
        rows = [(g.get("category"), ", ".join(g.get("items") or [])) for g in r.get("skills") or [] if g.get("items")]
        if rows:
            heading("Technical Skills")
            for cat, items in rows:
                p = doc.add_paragraph()
                if cat:
                    p.add_run(_clean(cat) + ": ").bold = True
                p.add_run(_clean(items))

    def experience():
        if r.get("experience"):
            heading("Experience")
            for e in r["experience"]:
                row(e.get("role") or e.get("company"), e.get("dates"))
                if e.get("role") and e.get("company"):
                    row(e["company"], e.get("location", ""), bold=False, italic=True)
                bullets(e.get("bullets"))

    def projects():
        if r.get("projects"):
            heading("Projects")
            for p in r["projects"]:
                row(p.get("name") + (f" | {p['tech']}" if p.get("tech") else ""), p.get("dates"))
                bullets(p.get("bullets"))

    def education():
        if r.get("education"):
            heading("Education")
            for e in r["education"]:
                row(e.get("school"), e.get("location", ""))
                row(e.get("degree"), e.get("dates"), bold=False, italic=True)

    def certifications():
        items = [ct if isinstance(ct, str) else (ct.get("title") or ct.get("name") or "") for ct in r.get("certifications") or []]
        if any(_clean(i) for i in items):
            heading("Certifications"); bullets(items)

    def additional():
        items = r.get("leadership") or r.get("additional") or []
        if items:
            heading(ADDITIONAL_TITLE); bullets(items)

    builders = {"summary": summary, "skills": skills, "experience": experience, "projects": projects,
                "education": education, "certifications": certifications, "additional": additional}
    hidden = set(r.get("hidden") or [])
    order = [k for k in (r.get("order") or []) if k in builders]
    order += [k for k in SECTION_ORDER if k not in order]
    for key in order:
        if key not in hidden:
            builders[key]()
    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()
