"""Fetch a job posting from a pasted link and return its description as plain text."""
import ipaddress
import json
import re
import socket
from urllib.parse import urljoin, urlsplit

import httpx
from bs4 import BeautifulSoup
from fastapi import HTTPException

MAX_HOPS = 4
MIN_CHARS = 200
LIMIT = 8000
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Accept-Language": "en-IN,en;q=0.9"}


def _require_public(url: str) -> None:
    """Refuse non-http links and any host that resolves to a private or local address (SSRF guard)."""
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise HTTPException(400, "Enter a full link starting with http:// or https://.")
    try:
        infos = socket.getaddrinfo(parts.hostname, None)
    except socket.gaierror:
        raise HTTPException(400, "Could not find that website.")
    for info in infos:
        if not ipaddress.ip_address(info[4][0]).is_global:
            raise HTTPException(400, "That link is not allowed.")


def _get(client: httpx.Client, url: str) -> httpx.Response:
    for _ in range(MAX_HOPS + 1):
        _require_public(url)
        res = client.get(url)
        if res.is_redirect and res.headers.get("location"):
            url = urljoin(url, res.headers["location"])
            continue
        return res
    raise HTTPException(400, "Too many redirects.")


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _html_text(html: str) -> str:
    return _clean(BeautifulSoup(html or "", "html.parser").get_text(separator=" "))


def _api_posting(client: httpx.Client, url: str) -> dict | None:
    """Greenhouse and Lever have public JSON APIs that are more reliable than scraping the page."""
    parts = urlsplit(url)
    segs = [s for s in parts.path.split("/") if s]
    host = (parts.hostname or "").lower()
    if host == "boards.greenhouse.io" and "jobs" in segs and segs.index("jobs") + 1 < len(segs) and segs.index("jobs") > 0:
        co, job = segs[segs.index("jobs") - 1], segs[segs.index("jobs") + 1]
        res = client.get(f"https://boards-api.greenhouse.io/v1/boards/{co}/jobs/{job}")
        if res.status_code == 200:
            d = res.json()
            return {"role": d.get("title", ""), "company": co.replace("-", " ").title(), "text": _html_text(d.get("content", ""))}
        if res.status_code == 404:
            raise HTTPException(422, "That job is closed or the link is wrong.")
    if host == "jobs.lever.co" and segs:
        co, job = segs[0], segs[1] if len(segs) > 1 else ""
        res = client.get(f"https://api.lever.co/v0/postings/{co}/{job}", params={"mode": "json"})
        if res.status_code == 200:
            d = res.json()
            lists = " ".join(f"{x.get('text', '')} {_html_text(x.get('content', ''))}" for x in d.get("lists", []))
            text = _clean(" ".join([d.get("descriptionPlain", ""), lists, d.get("additionalPlain", "")]))
            return {"role": d.get("text", ""), "company": co.replace("-", " ").title(), "text": text}
        if res.status_code == 404:
            raise HTTPException(422, "That job is closed or the link is wrong.")
    if host == "jobs.ashbyhq.com" and len(segs) >= 2:
        co, job = segs[0], segs[1]
        res = client.get(f"https://api.ashbyhq.com/posting-api/job-board/{co}")
        if res.status_code == 200:
            for d in res.json().get("jobs", []):
                if d.get("id") == job or (d.get("jobUrl") or "").rstrip("/").endswith(job):
                    return {"role": d.get("title", ""), "company": co.replace("-", " ").title(),
                            "text": _clean(d.get("descriptionPlain") or _html_text(d.get("descriptionHtml", "")))}
            raise HTTPException(422, "That job is closed or the link is wrong.")
    if host == "jobs.smartrecruiters.com" and len(segs) >= 2:
        co, pid = segs[0], re.match(r"\d+", segs[1])
        if pid:
            res = client.get(f"https://api.smartrecruiters.com/v1/companies/{co}/postings/{pid.group(0)}")
            if res.status_code == 200:
                d = res.json()
                sections = (d.get("jobAd") or {}).get("sections", {})
                return {"role": d.get("name", ""), "company": (d.get("company") or {}).get("name", co),
                        "text": _clean(" ".join(_html_text(x.get("text", "")) for x in sections.values()))}
            if res.status_code in (404, 410):
                raise HTTPException(422, "That job is closed or the link is wrong.")
    if host == "apply.workable.com" and len(segs) >= 3 and segs[1] == "j":
        co, code = segs[0], segs[2]
        res = client.get(f"https://apply.workable.com/api/v1/widget/accounts/{co}", params={"details": "true"})
        if res.status_code == 200:
            for d in res.json().get("jobs", []):
                if str(d.get("shortcode", "")).lower() == code.lower():
                    return {"role": d.get("title", ""), "company": res.json().get("name") or co.replace("-", " ").title(),
                            "text": _html_text(d.get("description", ""))}
            raise HTTPException(422, "That job is closed or the link is wrong.")
    return None


def _json_ld_posting(soup: BeautifulSoup) -> dict | None:
    for tag in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(tag.get_text())
        except json.JSONDecodeError:
            continue
        for item in data if isinstance(data, list) else [data]:
            if isinstance(item, dict) and item.get("@type") == "JobPosting":
                org = item.get("hiringOrganization")
                return {"role": str(item.get("title", "")), "company": str(org.get("name", "") if isinstance(org, dict) else org or ""),
                        "text": _html_text(item.get("description", ""))}
    return None


def fetch_job(url: str) -> dict:
    url = url.strip()
    _require_public(url)
    try:
        with httpx.Client(headers=HEADERS, timeout=10.0, follow_redirects=False) as client:
            found = _api_posting(client, url)
            if not found:
                res = _get(client, url)
                if res.status_code >= 400:
                    raise HTTPException(422, f"The site returned an error ({res.status_code}). Paste the description instead.")
                soup = BeautifulSoup(res.text, "html.parser")
                found = _json_ld_posting(soup)
                if not found or len(found["text"]) < MIN_CHARS:
                    for tag in soup(["script", "style", "nav", "header", "footer", "noscript", "svg"]):
                        tag.decompose()
                    title = _clean(soup.find("h1").get_text()) if soup.find("h1") else _clean(soup.title.get_text() if soup.title else "")
                    found = {"role": (found or {}).get("role") or title, "company": (found or {}).get("company", ""),
                             "text": _clean((soup.find("main") or soup.body or soup).get_text(separator=" "))}
    except httpx.HTTPError:
        raise HTTPException(422, "Could not open that link. Paste the description instead.")
    if len(found["text"]) < MIN_CHARS:
        raise HTTPException(422, "Could not read the job details (the page may need a login or JavaScript). Paste the description instead.")
    company = found["company"].strip()
    host = (urlsplit(url).hostname or "").lower()
    if not company and host.endswith(".keka.com"):
        company = host.split(".")[0].title()
    return {"jd": found["text"][:LIMIT], "company": company, "role": found["role"].strip()}
