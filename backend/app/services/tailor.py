import json
import re
from io import BytesIO

from fastapi import HTTPException
from pydantic import ValidationError

from .. import llm
from ..schemas import Analysis, Resume

PARSE_SYSTEM = """You convert raw resume text into JSON. Reply with ONLY a JSON object:
{"name": str,
 "title": str,
 "contact": {"email": str, "phone": str, "location": str, "links": [{"label": str, "url": str}]},
 "summary": str,
 "education": [{"school": str, "degree": str, "location": str, "dates": str}],
 "experience": [{"company": str, "role": str, "location": str, "dates": str, "bullets": [str]}],
 "projects": [{"name": str, "tech": str, "dates": str, "bullets": [str]}],
 "skills": [{"category": str, "items": [str]}],
 "certifications": [str],
 "leadership": [str]}
Rules: keep bullet wording exactly as written; merge lines wrapped by the PDF into one bullet; ignore page numbers;
internships and jobs go in experience; put certifications in certifications, and achievements and leadership in leadership;
use LINKS FOUND IN PDF for contact links (label like LinkedIn or GitHub); use "" for anything missing; never invent facts.
Extract the professional summary/profile if present, else write a tight 3-4 line summary using ONLY facts from the resume.
Never state a number of years of experience unless the resume text states it. Keep it concise, ATS-friendly, no buzzwords fluff."""


ANALYZE_SYSTEM = """You are a meticulous resume coach and ATS expert. Compare the RESUME with the JOB DESCRIPTION.
Reply with ONLY a JSON object:
{"match_score": int 0-100 (honest current alignment),
 "summary": "one short sentence naming the biggest gap",
 "keywords": [{"term": str, "tier": "must"|"nice", "matched": bool}],
 "suggestions": [{"id": "s1", "kind": "add"|"swap"|"skill",
   "target": {"section": "experience"|"projects"|"skills", "index": int, "bullet_index": int|null},
   "text": str, "why": str, "jd_line": str, "keywords": [str], "impact": int 1-8,
   "needs_metric": bool, "verified": bool}]}
Rules:
- Keywords: 10-18 concrete skills, tools or requirements from the JD. matched=true only if the resume already shows it.
- Suggestions: 5-8 suggestions, highest impact first.
- Action Verbs: ALL suggestions MUST start with a strong action verb (e.g., Engineered, Orchestrated, Optimized, Architected, Spearheaded, Developed, Deployed).
- Weak Verb Improvement: Analyze ALL bullet points in experience and projects. If a bullet uses a weak verb (e.g., "worked", "helped", "assisted", "managed") or lacks a strong action verb, suggest a swap to a powerful action verb.
- Metric-Driven: If a suggestion involves performance or results, it MUST include a placeholder metric (e.g., [X]%).
- Swap: Rewrite the existing bullet at bullet_index to fit the JD or improve the verb, using strong verbs and including metrics, without changing facts (verified=true).
- Add: A new bullet appended to that role/project; verified=true only if the resume clearly supports it, else false.
- Never invent employers, titles, numbers or tools. If a metric would help but is unknown, write a placeholder such as [X]% and set needs_metric=true.
- Bullets: Strong action verb first, at most 28 words, no first person.
- jd_line: the short exact JD phrase (max 20 words) that motivated the suggestion, or "Verb Improvement" if the suggestion is to improve the action verb.
- Total impact of all suggestions must not exceed 100 - match_score."""

COVER_SYSTEM = """You write {format_type} from a job candidate to a recruiter or hiring manager.
Write 3 short paragraphs (150 words max in total), separated by blank lines.
Focus on: who I am and why this role, concrete strengths drawn from the resume and highlights, and a polite call to action.
Use ONLY facts in the resume. No placeholders, no clichés, no subject line, plain text only."""


SHORTEN_SYSTEM = """You shorten resume bullets. Rewrite each bullet in at most 24 words.
Rules:
- Start with a strong action verb (e.g., Engineered, Orchestrated, Optimized).
- Keep every fact, number and tool name.
- No first person, no filler words.
- Do not add anything new.
- If a metric exists, preserve it. If it doesn't, add a placeholder [X]% if applicable.
Reply with ONLY JSON: {"bullets": [str]} with exactly the same number of items in the same order."""

# Equivalent spellings: a keyword counts as present if any variant is present.
ALIAS_GROUPS = [
    ["llm", "llms", "large language model", "large language models"],
    ["rag", "retrieval augmented generation", "retrieval-augmented generation"],
    ["nlp", "natural language processing"],
    ["ml", "machine learning"],
    ["genai", "generative ai", "gen ai"],
    ["k8s", "kubernetes"],
    ["js", "javascript"],
    ["ts", "typescript"],
    ["ci/cd", "cicd", "continuous integration"],
    ["aws", "amazon web services"],
    ["gcp", "google cloud", "google cloud platform"],
    ["postgres", "postgresql"],
    ["sklearn", "scikit-learn", "scikit learn"],
]


def _variants(term: str) -> list[str]:
    t = term.strip().lower()
    for group in ALIAS_GROUPS:
        if t in group:
            return group
    return [t]


def _resume_text(r: Resume) -> str:
    parts = [r.summary, r.title]
    for e in r.experience:
        parts += [e.role, *e.bullets]
    for p in r.projects:
        parts += [p.name, p.tech, *p.bullets]
    for g in r.skills:
        parts += [g.category, *g.items]
    for e in r.education:
        parts += [e.degree, e.school]
    parts += r.certifications + r.leadership
    return "\n".join(x for x in parts if x).lower()


def _has_term(text: str, term: str) -> bool:
    return any(re.search(rf"(?<![a-z0-9]){re.escape(v)}(?![a-z0-9])", text) for v in _variants(term))


def _coverage_score(keywords: list) -> int:
    """Repeatable score: must-haves weigh 2, nice-to-haves weigh 1."""
    total = sum(2 if k["tier"] == "must" else 1 for k in keywords)
    if not total:
        return 0
    got = sum(2 if k["tier"] == "must" else 1 for k in keywords if k["matched"])
    return round(100 * got / total)


# Skills an applicant tracking system is likely to filter on. The AI list can miss some, so any of these found in the JD are added.
SKILL_VOCAB = [
    "python", "java", "javascript", "typescript", "c++", "rust", "sql", "nosql", "scala",
    "pytorch", "tensorflow", "keras", "scikit-learn", "pandas", "numpy", "spark", "hadoop", "airflow", "kafka",
    "llm", "rag", "nlp", "computer vision", "deep learning", "machine learning", "generative ai", "prompt engineering",
    "langchain", "langgraph", "llamaindex", "hugging face", "transformers", "fine-tuning", "openai", "azure openai",
    "vector database", "faiss", "pinecone", "chroma", "weaviate", "milvus", "qdrant", "embeddings",
    "fastapi", "flask", "django", "node.js", "react", "next.js", "rest api", "graphql", "microservices",
    "docker", "kubernetes", "terraform", "ci/cd", "git", "linux", "mlops", "llmops",
    "aws", "azure", "gcp", "sagemaker", "databricks", "snowflake", "bigquery",
    "postgresql", "mysql", "mongodb", "redis", "elasticsearch",
    "agentic", "multi-agent", "mcp", "a/b testing",
]


def merge_vocab_keywords(jd: str, ai_keywords: list[dict], cap: int = 24) -> list[dict]:
    """Add vocabulary skills found in the JD that the AI list missed. Repeated mentions count as must-have."""
    low = jd.lower()
    have = {v for k in ai_keywords for v in _variants(k["term"])}
    merged = list(ai_keywords)
    for term in SKILL_VOCAB:
        if len(merged) >= cap:
            break
        variants = _variants(term)
        if have.intersection(variants):
            continue
        hits = sum(len(re.findall(rf"(?<![a-z0-9]){re.escape(v)}(?![a-z0-9])", low)) for v in variants)
        if hits:
            merged.append({"term": term, "tier": "must" if hits >= 2 else "nice", "matched": False})
            have.update(variants)
    return merged


MAX_BULLET_WORDS = 30
WEAK_START = re.compile(r"^(responsible for|worked on|worked with|helped|assisted|involved in|duties included|tasked with|participated in)\b", re.I)
JD_LIMIT = 8000


def _check_suggestion(s, resume_text: str, existing: list[str]) -> bool:
    """Drop bad suggestions; mark ones that rely on tools the resume never mentions as unverified."""
    text = s.text.strip()
    if s.kind != "skill":
        if len(text.split()) > MAX_BULLET_WORDS or WEAK_START.match(text):
            return False
        if text.lower() in {b.strip().lower() for b in existing}:
            return False
    if any(not _has_term(resume_text, k) for k in s.keywords):
        s.verified = False
    s.needs_metric = s.needs_metric or bool(re.search(r"\[[^\]]+\]", text))
    return True


def _indexed_view(r: Resume) -> str:
    lines = []
    for i, e in enumerate(r.experience):
        lines.append(f"experience[{i}] {e.role} @ {e.company} ({e.dates})")
        lines += [f"  bullet[{j}] {b}" for j, b in enumerate(e.bullets)]
    for i, p in enumerate(r.projects):
        lines.append(f"projects[{i}] {p.name} | {p.tech}")
        lines += [f"  bullet[{j}] {b}" for j, b in enumerate(p.bullets)]
    for i, g in enumerate(r.skills):
        lines.append(f"skills[{i}] {g.category}: {', '.join(g.items)}")
    for e in r.education:
        lines.append(f"education: {e.degree}, {e.school}")
    lines += [f"leadership: {a}" for a in r.leadership]
    return "\n".join(lines)


def _validate(model, data: dict):
    try:
        return model.model_validate(data)
    except ValidationError:
        raise HTTPException(502, "The AI returned data in an unexpected shape. Please try again.")


async def structure_resume(text: str) -> dict:
    data = await llm.ask_json(PARSE_SYSTEM, f"RESUME TEXT:\n{text}", max_tokens=4000)
    return _validate(Resume, data).model_dump()


async def analyze(resume: Resume, jd: str) -> dict:
    user = f"RESUME (indexed):\n{_indexed_view(resume)}\n\nJOB DESCRIPTION:\n{jd[:JD_LIMIT]}"
    a = _validate(Analysis, await llm.ask_json(ANALYZE_SYSTEM, user, max_tokens=4000))

    text = _resume_text(resume)
    keywords = merge_vocab_keywords(jd[:JD_LIMIT], [k.model_dump() for k in a.keywords])
    for k in keywords:
        k["matched"] = _has_term(text, k["term"])
    score = _coverage_score(keywords)
    valid = []
    for s in a.suggestions:
        t = s.target
        if not s.text.strip():
            continue
        existing = [b for e in (*resume.experience, *resume.projects) for b in e.bullets]
        if not _check_suggestion(s, text, existing):
            continue
        if t.section == "skills":
            if s.kind != "skill" or not 0 <= t.index < len(resume.skills):
                continue
            t.bullet_index = None
        else:
            seq = getattr(resume, t.section)
            if s.kind == "skill" or not 0 <= t.index < len(seq):
                continue
            bullets = seq[t.index].bullets
            if s.kind == "swap" and t.bullet_index is not None and 0 <= t.bullet_index < len(bullets):
                s.original = bullets[t.bullet_index]
            else:
                s.kind, t.bullet_index = "add", None
        s.impact = max(1, min(8, s.impact))
        s.id = f"s{len(valid) + 1}"
        valid.append(s)

    budget, total = 100 - score, sum(s.impact for s in valid)
    if total > budget:
        for s in valid:
            s.impact = max(1, round(s.impact * budget / total)) if budget > 0 else 0

    return {"match_score": score, "summary": a.summary, "keywords": keywords, "jd_truncated": len(jd) > JD_LIMIT,
            "suggestions": [s.model_dump() for s in valid]}


async def cover_note(resume: Resume, jd: str, company: str, role: str, tone: str, highlights: list[str], format_type: str) -> str:
    user = (f"Tone: {tone}\nCompany: {company or 'unknown'}\nRole: {role or 'unknown'}\n\n"
            f"RESUME:\n{_indexed_view(resume)}\n\nCANDIDATE-APPROVED HIGHLIGHTS:\n" + "\n".join(f"- {h}" for h in highlights)
            + f"\n\nJOB DESCRIPTION:\n{jd[:6000]}")
    prompt = COVER_SYSTEM.format(format_type=format_type)
    return await llm.ask_text(prompt, user)


ELIGIBILITY_SYSTEM = """You screen a resume against the HARD requirements of a job, the ones that cause automatic rejection.
Reply with ONLY a JSON object:
{"requirements": [{"kind": "experience"|"education"|"location"|"notice"|"work_auth"|"certification"|"other",
  "text": "the requirement, quoted or closely paraphrased from the job description, max 15 words",
  "status": "met"|"unmet"|"unknown", "detail": "one short sentence of evidence from the resume, or why it is unknown"}]}
Rules:
- Include only requirements the job states as required, minimum, must or mandatory. Maximum 6. Skip soft skills and nice-to-haves.
- met only when the resume clearly shows it. unmet only when the resume clearly contradicts it. Otherwise unknown.
- For years of experience, add up the dates shown in the resume. Internships count as experience but say so in detail.
- Never invent facts about the candidate. If the job states no hard requirements, return an empty list."""


async def eligibility(resume: Resume, jd: str) -> list[dict]:
    def check(d):
        if not isinstance(d.get("requirements"), list):
            raise ValueError("requirements must be a list")

    user = f"RESUME:\n{_indexed_view(resume)}\n\nJOB DESCRIPTION:\n{jd[:JD_LIMIT]}"
    data = await llm.ask_json(ELIGIBILITY_SYSTEM, user, max_tokens=1200, check=check)
    out = []
    for r in data["requirements"][:6]:
        if not isinstance(r, dict) or not str(r.get("text", "")).strip():
            continue
        status = r.get("status") if r.get("status") in ("met", "unmet", "unknown") else "unknown"
        out.append({"kind": str(r.get("kind", "other")), "text": str(r["text"]).strip(), "status": status, "detail": str(r.get("detail", "")).strip()})
    return out


SUMMARY_SYSTEM = """You write the 2 to 3 line summary at the top of a resume, tailored to one job.
Rules:
- 45 words max, plain text, no first person ("I"), no clichés, no placeholders.
- Open with the role or field the candidate fits, then their strongest matching skills and one concrete proof from the resume.
- Use ONLY facts, skills, tools and numbers present in the resume. Never claim a job-description skill the resume lacks.
- Mirror the job's own wording where the resume honestly supports it."""


async def tailor_summary(resume: Resume, jd: str, role: str) -> str:
    user = f"Target role: {role or 'unknown'}\n\nRESUME:\n{_indexed_view(resume)}\n\nJOB DESCRIPTION:\n{jd[:6000]}"
    return (await llm.ask_text(SUMMARY_SYSTEM, user, max_tokens=300)).strip().strip('"')


async def shorten_bullets(bullets: list[str]) -> list[str]:
    def check(d):
        if not isinstance(d.get("bullets"), list) or len(d["bullets"]) != len(bullets):
            raise ValueError("wrong number of bullets")

    data = await llm.ask_json(SHORTEN_SYSTEM, json.dumps({"bullets": bullets}), max_tokens=2000, check=check)
    return [str(new).strip() or old for new, old in zip(data["bullets"], bullets)]



REFINE_SYSTEM = """You are an expert resume/cover letter editor.
Refine the provided note based on the user's manual instructions, while maintaining the required format and facts.
Reply with ONLY the refined note text."""

async def refine_note(note: str, instructions: str, tone: str) -> str:
    user = f"Tone: {tone}\nInstructions: {instructions}\n\nORIGINAL NOTE:\n{note}"
    return await llm.ask_text(REFINE_SYSTEM, user)

def render_text_to_pdf(text: str) -> bytes:
    """Wrapped, paginated, ATS-safe text PDF (shares the character cleanup used for resumes)."""
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import inch
    from reportlab.platypus import Paragraph, SimpleDocTemplate

    from .pdf_builder import _t

    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=inch, rightMargin=inch, topMargin=inch, bottomMargin=inch)
    style = ParagraphStyle("note", fontName="Helvetica", fontSize=11, leading=15, spaceAfter=10)
    paragraphs = re.split(r"\n\s*\n", text.strip())
    doc.build([Paragraph("<br/>".join(_t(line) for line in p.split("\n")), style) for p in paragraphs])
    return buf.getvalue()

PARSE_JD_SYSTEM = """You are a smart job description parser.
Extract the company name and job role from the provided Job Description text.
Reply with ONLY a compact, valid JSON object: {"company": "...", "role": "..."}
Do not add any whitespace, newlines, or extra text.
If a field cannot be found, use ""."""

_NAME = r"([A-Z][\w&.\-]*(?:[ 	]+[A-Z][\w&.\-]*){0,3})"


def guess_company_role(jd: str) -> dict:
    """No-AI fallback: look for labelled fields and common phrasing."""
    text = jd[:4000]
    lines = [ln.strip(" \t-*#:|") for ln in text.splitlines() if ln.strip()]
    role = company = ""
    labelled = re.search(r"(?im)^\s*(?:job\s*title|role|position|title)\s*[:\-]\s*(.{3,80})$", text)
    if labelled:
        role = labelled.group(1).strip()
    elif lines and len(lines[0]) <= 80 and not lines[0].endswith("."):
        role = lines[0]
    m = (re.search(r"(?im)^\s*company(?:\s*name)?\s*[:\-]\s*(.{2,60})$", text)
         or re.search(rf"\b(?:[Jj]oin|[Aa]bout)\s+{_NAME}", text)
         or re.search(rf"\b{_NAME}\s+is\s+(?:hiring|looking|seeking)", text)
         or re.search(rf"\bat\s+{_NAME}", lines[0] if lines else ""))
    if m:
        company = m.group(1).strip(" .,-")
    return {"company": company, "role": role}


async def parse_jd(jd: str) -> dict:
    guess = guess_company_role(jd)
    try:
        data = await llm.ask_json(PARSE_JD_SYSTEM, f"JOB DESCRIPTION:\n{jd[:6000]}", max_tokens=2000)
    except Exception:
        return guess
    return {"company": str(data.get("company", "")).strip() or guess["company"],
            "role": str(data.get("role", "")).strip() or guess["role"]}
