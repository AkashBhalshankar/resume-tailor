"""Checks what an applicant tracking system actually sees: the text extracted from the finished PDF."""
import re

import pymupdf as fitz

from .tailor import _has_term

HEADINGS = ("summary", "skills", "experience", "projects", "education", "certifications", "leadership")


def scan_pdf(pdf: bytes, resume: dict, keywords: list[dict]) -> dict:
    doc = fitz.open(stream=pdf, filetype="pdf")
    pages = [p.get_text("text", sort=True) for p in doc]
    text = "\n".join(pages)
    low = text.lower()
    contact = resume.get("contact") or {}
    checks = []

    def add(id_, label, ok, detail):
        checks.append({"id": id_, "label": label, "status": "pass" if ok else "fail", "detail": detail})

    add("text", "Text is selectable", len(text.strip()) > 200, "The PDF has real text, not images." if len(text.strip()) > 200 else "Almost no text could be read from the PDF.")
    name = (resume.get("name") or "").strip()
    first_lines = " ".join(text.strip().splitlines()[:3]).lower()
    add("name", "Name reads first", bool(name) and name.lower() in first_lines, "Your name is the first thing a parser sees." if name and name.lower() in first_lines else "Name was not found at the top of the PDF text.")
    email, phone = (contact.get("email") or "").lower(), re.sub(r"\D", "", contact.get("phone") or "")
    add("email", "Email readable", bool(email) and email in low, "Email found in the PDF text." if email and email in low else "Email was not found in the PDF text.")
    add("phone", "Phone readable", len(phone) >= 10 and phone[-10:] in re.sub(r"\D", "", text), "Phone found in the PDF text." if len(phone) >= 10 and phone[-10:] in re.sub(r"\D", "", text) else "Phone was not found in the PDF text.")
    found = [h for h in HEADINGS if re.search(rf"(?im)^\s*{h}\s*$", text)]
    add("headings", "Standard section headings", len(found) >= 3, f"Parser can see: {', '.join(found)}." if found else "No standard headings were detected.")

    seen = [{"term": k["term"], "tier": k.get("tier", "must"), "found": _has_term(low, k["term"])} for k in keywords]
    must = [k for k in seen if k["tier"] == "must"]
    return {
        "pages": len(pages),
        "words": len(text.split()),
        "checks": checks,
        "keywords_found": sum(k["found"] for k in seen),
        "keywords_total": len(seen),
        "must_missing": [k["term"] for k in must if not k["found"]],
        "passed": all(c["status"] == "pass" for c in checks),
    }
