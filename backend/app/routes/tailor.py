from fastapi import APIRouter, File, HTTPException, Response, UploadFile

from app import config, llm
from app.schemas import AnalyzeIn, AtsScanIn, CoverIn, EligibilityIn, FetchJdIn, SummaryIn, ParseJdIn, RenderIn, ShortenIn, RefineIn, RenderTextIn
from app.services import ats_scan, docx_builder, jd_fetch, pdf_builder, pdf_reader, tailor

router = APIRouter(prefix="/api")

@router.post("/parse")
async def parse(file: UploadFile = File(...)):
    if not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(400, "Please upload a PDF file.")
    data = await file.read()
    if len(data) > config.MAX_PDF_MB * 1024 * 1024:
        raise HTTPException(413, f"PDF must be under {config.MAX_PDF_MB} MB.")
    text = pdf_reader.extract_text(data)
    return {"resume": await tailor.structure_resume(text)}


@router.post("/fetch-jd")
def fetch_jd(body: FetchJdIn):
    return jd_fetch.fetch_job(body.url)


@router.post("/parse-jd")
async def parse_jd(body: ParseJdIn):
    return await tailor.parse_jd(body.jd)


@router.post("/ats-scan")
def scan(body: AtsScanIn):
    resume = body.resume.model_dump()
    pdf, _, _ = pdf_builder.build_pdf(resume)
    return ats_scan.scan_pdf(pdf, resume, [k.model_dump() for k in body.keywords])


@router.post("/analyze")
async def analyze(body: AnalyzeIn):
    return await tailor.analyze(body.resume, body.jd)


@router.post("/render")
def render(body: RenderIn):
    pdf, pages, size = pdf_builder.build_pdf(body.resume.model_dump())
    return Response(pdf, media_type="application/pdf",
                    headers={"X-Pages": str(pages), "X-Font-Size": str(size), "Access-Control-Expose-Headers": "X-Pages, X-Font-Size"})


@router.post("/cover-letter")
async def cover_letter(body: CoverIn):
    note = await tailor.cover_note(body.resume, body.jd, body.company, body.role, body.tone, body.highlights, body.format_type)
    return {"note": note}


@router.post("/eligibility")
async def eligibility(body: EligibilityIn):
    return {"requirements": await tailor.eligibility(body.resume, body.jd)}


@router.post("/render-docx")
def render_docx(body: RenderIn):
    data = docx_builder.build_docx(body.resume.model_dump())
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document")


@router.post("/tailor-summary")
async def tailor_summary(body: SummaryIn):
    return {"summary": await tailor.tailor_summary(body.resume, body.jd, body.role)}


@router.post("/shorten")
async def shorten(body: ShortenIn):
    return {"bullets": await tailor.shorten_bullets(body.bullets)}


@router.post("/refine-note")
async def refine_note(body: RefineIn):
    note = await tailor.refine_note(body.note, body.instructions, body.tone)
    return {"note": note}


@router.post("/render-note")
def render_note(body: RenderTextIn):
    pdf = tailor.render_text_to_pdf(body.text)
    return Response(pdf, media_type="application/pdf", headers={"Content-Disposition": "attachment; filename=note.pdf"})


@router.get("/providers/test")
async def providers_test():
    """Open http://localhost:8000/api/providers/test to see which AI providers and models work."""
    return await llm.test_providers()
