"""Poll public ATS job-board APIs directly: no search engine, whole company boards at once."""
import html
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional

import httpx
from bs4 import BeautifulSoup

SEED_COMPANIES: Dict[str, List[str]] = {
    "greenhouse": [
        "databricks", "stripe", "airbnb", "cloudflare", "datadog", "elastic", "mongodb", "twilio", "okta",
        "coinbase", "gitlab", "samsara", "toast", "phonepe", "groww", "postman", "browserstack", "freshworks",
        "sprinklr", "druva", "icertis", "uniphore", "observeai", "nutanix", "thoughtspot", "zeta", "rubrik",
        "pinecone", "anthropic", "scaleai", "glean", "harness", "contentsquare", "carta", "intercom",
        "razorpaysoftwareprivatelimited", "highradius", "amagi", "innovaccer", "cars24", "swiggy", "zomato",
    ],
    "lever": [
        "cred", "meesho", "paytm", "jar", "slice", "zeta", "tekion", "mindtickle", "whatfix", "hevodata",
        "100ms", "onit", "trackmind", "lingarogroup", "palantir", "netflix", "spotify", "zepto", "dream11",
        "rapido", "upgrad", "lenskart", "mpl", "plivo", "clevertap", "gupshup", "yellowai", "haptik",
    ],
    "ashby": [
        "openai", "notion", "ramp", "linear", "perplexity", "cohere", "mistral", "deepgram", "sarvam",
        "krutrim", "turgon-ai", "decagon", "harvey", "writer", "runway", "replit", "supabase", "vercel",
        "retool", "elevenlabs", "synthesia", "snowflake", "zapier", "airtable", "lovable",
    ],
    "workable": [
        "digitals", "luxasia", "turing", "toptal", "ugam", "mobiquity", "tatvic", "e2e-networks",
    ],
}

TITLE_RE = re.compile(
    r"\b(ai|ml|llm|nlp|genai|gen ai|generative|machine learning|deep learning|data scien\w*|computer vision|"
    r"python|software|backend|back end|full[- ]?stack|research engineer|applied scientist|mlops|prompt|"
    r"developer|sde|engineer)\b", re.I)
INDIA_RE = re.compile(
    r"\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|gurugram|gurgaon|noida|delhi|chennai|kolkata|"
    r"ahmedabad|jaipur|kochi|chandigarh|indore|coimbatore|thiruvananthapuram|mysuru|mysore|mohali)\b", re.I)


def load_companies(path: Path) -> Dict[str, List[str]]:
    data: Dict[str, List[str]] = {k: list(v) for k, v in SEED_COMPANIES.items()}
    try:
        saved = json.loads(path.read_text(encoding="utf-8"))
        for ats, slugs in saved.items():
            if isinstance(slugs, list):
                data.setdefault(ats, [])
                data[ats] = list(dict.fromkeys(data[ats] + [s for s in slugs if isinstance(s, str)]))
    except (OSError, json.JSONDecodeError):
        pass
    return data


def save_companies(path: Path, data: Dict[str, List[str]]) -> None:
    try:
        path.write_text(json.dumps(data, indent=2, sort_keys=True), encoding="utf-8")
    except OSError as exc:
        print(f"[AIDLC BOARDS: SAVE FAILED] {exc}")


def slug_from_url(url: str) -> Optional[tuple]:
    m = re.match(r"https?://(boards\.greenhouse\.io|jobs\.lever\.co|jobs\.ashbyhq\.com|apply\.workable\.com|jobs\.smartrecruiters\.com)/([^/?#]+)", url)
    if not m:
        return None
    ats = {"boards.greenhouse.io": "greenhouse", "jobs.lever.co": "lever",
           "jobs.ashbyhq.com": "ashby", "apply.workable.com": "workable", "jobs.smartrecruiters.com": "smartrecruiters"}[m.group(1)]
    return ats, (m.group(2) if ats == "smartrecruiters" else m.group(2).lower())


def _text(markup: str) -> str:
    return BeautifulSoup(html.unescape(markup or ""), "html.parser").get_text(separator=" ")


def _relevant(title: str, location: str) -> bool:
    return bool(TITLE_RE.search(title) and INDIA_RE.search(location or ""))


def _greenhouse(slug: str, client: httpx.Client) -> List[Dict]:
    r = client.get(f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs", params={"content": "true"}, timeout=10.0)
    if r.status_code != 200:
        return []
    out = []
    for j in r.json().get("jobs", []):
        loc = (j.get("location") or {}).get("name", "")
        if _relevant(j.get("title", ""), loc):
            out.append({"title": j["title"], "text": f"{loc} " + _text(j.get("content", "")),
                        "url": f"https://boards.greenhouse.io/{slug}/jobs/{j['id']}", "ats": "Greenhouse",
                        "company": slug, "published_at": j.get("updated_at", "")})
    return out


def _lever(slug: str, client: httpx.Client) -> List[Dict]:
    r = client.get(f"https://api.lever.co/v0/postings/{slug}", params={"mode": "json"}, timeout=10.0)
    if r.status_code != 200 or not isinstance(r.json(), list):
        return []
    out = []
    for j in r.json():
        loc = (j.get("categories") or {}).get("location", "") or ""
        if _relevant(j.get("text", ""), loc):
            lists = " ".join(f"{x.get('text', '')} {_text(x.get('content', ''))}" for x in j.get("lists", []))
            created = j.get("createdAt")
            when = datetime.fromtimestamp(created / 1000, timezone.utc).isoformat() if created else ""
            out.append({"title": j["text"], "text": f"{loc} {j.get('descriptionPlain', '')} {lists} {j.get('additionalPlain', '')}",
                        "url": f"https://jobs.lever.co/{slug}/{j['id']}", "ats": "Lever",
                        "company": slug, "published_at": when})
    return out


def _ashby(slug: str, client: httpx.Client) -> List[Dict]:
    r = client.get(f"https://api.ashbyhq.com/posting-api/job-board/{slug}", timeout=10.0)
    if r.status_code != 200:
        return []
    out = []
    for j in r.json().get("jobs", []):
        loc = j.get("location", "") or ""
        locs = " ".join([loc] + [s.get("location", "") for s in j.get("secondaryLocations", [])])
        if _relevant(j.get("title", ""), locs) and not j.get("isRemote"):
            job_id = (j.get("jobUrl") or "").rstrip("/").split("/")[-1]
            out.append({"title": j["title"], "text": f"{locs} {j.get('descriptionPlain', '')}",
                        "url": f"https://jobs.ashbyhq.com/{slug}/{job_id}", "ats": "Ashby",
                        "company": slug, "published_at": j.get("publishedAt", "")})
    return out


def _workable(slug: str, client: httpx.Client) -> List[Dict]:
    r = client.get(f"https://apply.workable.com/api/v1/widget/accounts/{slug}", params={"details": "true"}, timeout=10.0)
    if r.status_code != 200:
        return []
    out = []
    for j in r.json().get("jobs", []):
        loc = " ".join(str(j.get(k, "")) for k in ("city", "state", "country"))
        if _relevant(j.get("title", ""), loc):
            out.append({"title": j["title"], "text": f"{loc} " + _text(j.get("description", "")),
                        "url": f"https://apply.workable.com/{slug}/j/{j.get('shortcode', '')}", "ats": "Workable",
                        "company": slug, "published_at": j.get("published_on", "")})
    return out


FETCHERS = {"greenhouse": _greenhouse, "lever": _lever, "ashby": _ashby, "workable": _workable}


def poll_boards(companies: Dict[str, List[str]], client: httpx.Client, workers: int = 12) -> List[Dict]:
    """Return raw India+tech-title postings from every company board, fetched in parallel."""
    tasks = [(ats, slug) for ats, slugs in companies.items() if ats in FETCHERS for slug in slugs]

    def one(task):
        ats, slug = task
        try:
            return FETCHERS[ats](slug, client)
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            print(f"[AIDLC BOARDS: {ats}/{slug} FAILED] {exc}")
            return []

    with ThreadPoolExecutor(max_workers=workers) as pool:
        results = list(pool.map(one, tasks))
    return [job for batch in results for job in batch]


KNOWN_URLS: set = set()  # postings already saved: skip their detail fetch


SENIOR_LEVELS = {"director", "executive", "mid_senior_level"}


def smartrecruiters(slug: str, client: httpx.Client, max_age_days: int = 30, detail_cap: int = 40) -> List[Dict]:
    """SmartRecruiters public API: filter by India server-side, skip senior levels, keep only recent postings."""
    from datetime import timedelta
    cutoff = datetime.now(timezone.utc) - timedelta(days=max_age_days)
    listed, offset = [], 0
    while offset < 300:
        r = client.get(f"https://api.smartrecruiters.com/v1/companies/{slug}/postings",
                       params={"country": "in", "limit": 100, "offset": offset}, timeout=10.0)
        if r.status_code != 200:
            break
        batch = r.json().get("content", [])
        listed += batch
        if len(batch) < 100:
            break
        offset += 100
    wanted = []
    for p in listed:
        loc = (p.get("location") or {}).get("fullLocation", "")
        level = (p.get("experienceLevel") or {}).get("id", "")
        if not (_relevant(p.get("name", ""), loc) and level not in SENIOR_LEVELS and not (p.get("location") or {}).get("remote")):
            continue
        released = p.get("releasedDate", "")
        try:
            if datetime.fromisoformat(released.replace("Z", "+00:00")) < cutoff:
                continue
        except ValueError:
            pass
        url = f"https://jobs.smartrecruiters.com/{slug}/{p['id']}"
        if url in KNOWN_URLS or len(wanted) >= detail_cap:
            continue
        wanted.append((p, loc, released, url))

    def detail(item):
        p, loc, released, url = item
        d = client.get(p["ref"], timeout=8.0)
        if d.status_code != 200:
            return None
        sections = (d.json().get("jobAd") or {}).get("sections", {})
        text = " ".join(_text(s.get("text", "")) for s in sections.values())
        return {"title": p["name"], "text": f"{loc} {text}", "url": url, "ats": "SmartRecruiters",
                "company": (p.get("company") or {}).get("name") or slug, "published_at": released}

    with ThreadPoolExecutor(max_workers=6) as pool:
        out = [j for j in pool.map(detail, wanted) if j]
    return out


FETCHERS["smartrecruiters"] = smartrecruiters
SEED_COMPANIES["smartrecruiters"] = ["BoschGroup", "Eurofins", "Experian", "Cars24", "Freshworks", "ServiceNow", "Sutherland"]


def discover(names: List[str], client: httpx.Client, existing: Dict[str, List[str]], workers: int = 16) -> Dict[str, List[str]]:
    """Probe every name against every ATS; keep a board only when it has India tech postings now."""
    from app.services.company_names import slug_variants
    known = {(a, s.lower()) for a, v in existing.items() for s in v}
    tasks = []
    for name in names:
        for slug in slug_variants(name):
            for ats in FETCHERS:
                if (ats, slug.lower()) not in known:
                    tasks.append((ats, slug if ats == "smartrecruiters" else slug.lower()))

    def probe(task):
        ats, slug = task
        try:
            kwargs = {"detail_cap": 3} if ats == "smartrecruiters" else {}
            return (ats, slug) if FETCHERS[ats](slug, client, **kwargs) else None
        except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
            return None

    found: Dict[str, List[str]] = {}
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for hit in pool.map(probe, tasks):
            if hit:
                found.setdefault(hit[0], []).append(hit[1])
    return found
