"""Run from backend/:  python -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.schemas import Suggestion, Target  # noqa: E402
from app.services.tailor import _check_suggestion, _coverage_score, _has_term  # noqa: E402
from app.services.tailor import render_text_to_pdf  # noqa: E402


def sug(text, kind="add", keywords=()):
    return Suggestion(kind=kind, target=Target(section="experience"), text=text, keywords=list(keywords))


class KeywordTests(unittest.TestCase):
    def test_alias_match(self):
        self.assertTrue(_has_term("built large language models", "LLM"))
        self.assertTrue(_has_term("retrieval-augmented generation", "RAG"))

    def test_word_boundary(self):
        self.assertFalse(_has_term("programming", "ml"))
        self.assertFalse(_has_term("docker", "go"))

    def test_score_weights(self):
        kws = [{"tier": "must", "matched": True}, {"tier": "nice", "matched": False}]
        self.assertEqual(_coverage_score(kws), 67)
        self.assertEqual(_coverage_score([]), 0)


class SuggestionGuardTests(unittest.TestCase):
    def test_rejects_long_weak_and_duplicate(self):
        self.assertFalse(_check_suggestion(sug("word " * 40), "", []))
        self.assertFalse(_check_suggestion(sug("Worked on APIs"), "", []))
        self.assertFalse(_check_suggestion(sug("Built APIs"), "", ["built apis"]))

    def test_unverified_when_tool_absent(self):
        s = sug("Deployed services on Kubernetes", keywords=["Kubernetes"])
        self.assertTrue(_check_suggestion(s, "python fastapi", []))
        self.assertFalse(s.verified)

    def test_verified_when_tool_present_and_metric_flag(self):
        s = sug("Cut latency by [X]% using FastAPI", keywords=["FastAPI"])
        self.assertTrue(_check_suggestion(s, "python fastapi", []))
        self.assertTrue(s.verified)
        self.assertTrue(s.needs_metric)


class FetchGuardTests(unittest.TestCase):
    def test_blocks_private_and_non_http(self):
        from fastapi import HTTPException
        from app.services.jd_fetch import _require_public
        for url in ("http://127.0.0.1/x", "http://localhost/x", "http://192.168.1.1/", "http://169.254.169.254/", "file:///etc/passwd", "ftp://example.com"):
            with self.assertRaises(HTTPException, msg=url):
                _require_public(url)


class JdParsingTests(unittest.TestCase):
    def test_company_role_fallback(self):
        from app.services.tailor import guess_company_role
        self.assertEqual(guess_company_role("Job Title: ML Engineer\nCompany: Zeta Labs\nPune"), {"company": "Zeta Labs", "role": "ML Engineer"})
        got = guess_company_role("Senior AI Engineer\nAbout Acme Robotics\nWe build things.")
        self.assertEqual(got, {"company": "Acme Robotics", "role": "Senior AI Engineer"})

    def test_vocab_keywords_added_once(self):
        from app.services.tailor import merge_vocab_keywords
        out = merge_vocab_keywords("Docker, docker and Python. Large language models too.", [{"term": "LLM", "tier": "must"}])
        terms = {k["term"]: k["tier"] for k in out}
        self.assertEqual(terms["docker"], "must")
        self.assertEqual(terms["python"], "nice")
        self.assertNotIn("large language model", terms)


class AtsScanTests(unittest.TestCase):
    def test_pdf_scan_reads_contact_and_keywords(self):
        from app.services import ats_scan, pdf_builder
        resume = {"name": "Asha Rao", "title": "AI Engineer", "contact": {"email": "asha@example.com", "phone": "+91 98765 43210", "location": "", "links": []},
                  "summary": "Builds RAG systems in Python.", "education": [{"school": "VIT", "degree": "B.Tech", "location": "", "dates": "2018 - 2022"}],
                  "experience": [{"company": "Acme", "role": "AI Engineer", "location": "", "dates": "Jan 2023 - Present", "bullets": ["Built RAG pipelines with Python and FAISS for search"]}],
                  "projects": [], "skills": [{"category": "AI", "items": ["Python", "RAG"]}], "certifications": [], "leadership": []}
        pdf, _, _ = pdf_builder.build_pdf(resume)
        out = ats_scan.scan_pdf(pdf, resume, [{"term": "Python", "tier": "must"}, {"term": "Kubernetes", "tier": "must"}])
        self.assertTrue(out["passed"], out["checks"])
        self.assertEqual(out["must_missing"], ["Kubernetes"])
        self.assertEqual(out["keywords_found"], 1)


class ScoutDedupeTests(unittest.TestCase):
    def test_removed_job_not_returned_under_other_url_forms(self):
        from app.routes import scout
        job = {"id": "job-1", "company": "Fynd", "title": "SDE", "location": "Bengaluru",
               "url": "https://fynd.keka.com/careers/jobdetails/145996?source=x"}
        removed = scout.removal_keys({**job, "url": scout.canonicalize_url(job["url"])})
        variant = {**job, "id": "job-2", "url": "https://fynd.keka.com/careers/applyjob/145996"}
        self.assertTrue(scout.is_removed(variant, removed))
        self.assertFalse(scout.is_removed({**variant, "url": "https://fynd.keka.com/careers/jobdetails/1"}, removed - {"id:fynd|sde|bengaluru"}))

    def test_legacy_raw_url_entry_still_blocks(self):
        from app.routes import scout
        legacy = {"https://jobs.lever.co/acme/abc/apply?utm_source=x"}
        legacy |= {scout.canonicalize_url(u) for u in legacy} | {scout.job_key(u) for u in legacy}
        self.assertTrue(scout.is_removed({"id": "z", "url": "https://jobs.lever.co/acme/abc"}, legacy))


class ScoutTitleTests(unittest.TestCase):
    def test_title_gate(self):
        from app.routes.scout import title_allowed
        for t in ('Senior AI Engineer', 'Software Engineer 3', 'Engineering Manager, AI', 'Site Reliability Engineer', 'Staff Engineer'):
            self.assertFalse(title_allowed(t), t)
        for t in ('AI Engineer', 'Junior ML Engineer', 'Software Engineer, Core Technology', 'Generative AI Engineer'):
            self.assertTrue(title_allowed(t), t)


class ScoutFreshTests(unittest.TestCase):
    def test_is_new_handles_naive_dates(self):
        from datetime import datetime, timedelta, timezone
        from app.routes.scout import _is_new
        now = datetime.now(timezone.utc)
        self.assertTrue(_is_new({"first_seen": now.isoformat()}))
        self.assertTrue(_is_new({"first_seen": now.strftime("%Y-%m-%d")}))
        self.assertFalse(_is_new({"first_seen": (now - timedelta(days=9)).strftime("%Y-%m-%d")}))
        self.assertFalse(_is_new({"first_seen": ""}))

    def test_smartrecruiters_job_key_ignores_slug(self):
        from app.routes.scout import job_key
        self.assertEqual(job_key("https://jobs.smartrecruiters.com/Acme/744000-ai-engineer"), job_key("https://jobs.smartrecruiters.com/Acme/744000"))


class DiscoveryTests(unittest.TestCase):
    def test_slug_variants(self):
        from app.services.company_names import slug_variants
        self.assertEqual(slug_variants("Mad Street Den"), ["madstreetden", "mad-street-den", "mad"])
        self.assertEqual(slug_variants("Cult.fit"), ["cultfit", "cult-fit", "cult"])

    def test_slug_from_url(self):
        from app.services.boards import slug_from_url
        self.assertEqual(slug_from_url("https://jobs.smartrecruiters.com/BoschGroup/744"), ("smartrecruiters", "BoschGroup"))
        self.assertEqual(slug_from_url("https://jobs.lever.co/Cred/abc"), ("lever", "cred"))


class PdfTests(unittest.TestCase):
    def test_long_note_paginates(self):
        pdf = render_text_to_pdf("Hello world.\n\n" + ("long line " * 2000))
        self.assertTrue(pdf.startswith(b"%PDF"))


if __name__ == "__main__":
    unittest.main()


class DocxAndLayoutTests(unittest.TestCase):
    R = {"name": "A B", "summary": "hello", "skills": [{"category": "L", "items": ["py"]}],
         "experience": [{"company": "X", "role": "Dev", "dates": "2020", "bullets": ["did a thing"]}],
         "education": [{"school": "U", "degree": "BS", "dates": "2019"}], "hidden": ["education"], "order": ["experience"]}

    def test_docx_respects_hidden_and_order(self):
        import io
        import docx
        from app.services.docx_builder import build_docx
        texts = [p.text for p in docx.Document(io.BytesIO(build_docx(self.R))).paragraphs]
        self.assertNotIn("EDUCATION", texts)
        self.assertLess(texts.index("EXPERIENCE"), texts.index("SUMMARY"))

    def test_pdf_respects_density_cap(self):
        from app.services import pdf_builder
        _, _, size = pdf_builder.build_pdf({**self.R, "density": "tiny"})
        self.assertLessEqual(size, 9.0)
