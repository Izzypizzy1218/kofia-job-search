import io
import sys
import re
import time as time_module
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor

import requests
from bs4 import BeautifulSoup
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_URL = "https://www.kofia.or.kr"
LIST_URL = "https://www.kofia.or.kr/brd/m_96/list.do"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Referer": BASE_URL,
    "Accept-Language": "ko-KR,ko;q=0.9",
}


def get_td2_title_and_link(cell) -> tuple:
    a_tag = cell.find("a", href=True)
    href = a_tag["href"] if a_tag else ""
    if a_tag:
        a_tag.decompose()
    raw_title = cell.get_text(" ", strip=True)
    return raw_title, href


def extract_clean_title(raw_title: str) -> str:
    return re.sub(r"\[[^\]]+\]\s*", "", raw_title).strip()


def extract_deadline(title: str) -> str:
    year = datetime.now().year

    m = re.search(r"[~～](\d{1,2})[/\.](\d{1,2})(?!\d)", title)
    if m:
        month, day = int(m.group(1)), int(m.group(2))
        return f"{year}.{month:02d}.{day:02d}"

    m = re.search(r"[~～](\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})", title)
    if m:
        y, month, day = m.group(1), int(m.group(2)), int(m.group(3))
        return f"{y}.{month:02d}.{day:02d}"

    m = re.search(r"마감[일\s:：]*(\d{1,2})[/\.](\d{1,2})", title)
    if m:
        month, day = int(m.group(1)), int(m.group(2))
        return f"{year}.{month:02d}.{day:02d}"

    return ""


def normalize_date(raw: str) -> str:
    parts = re.split(r"[.\-/]", raw.strip())
    if len(parts) == 3:
        try:
            return f"{parts[0]}.{int(parts[1]):02d}.{int(parts[2]):02d}"
        except ValueError:
            pass
    return raw


def build_link(href: str) -> str:
    if href.startswith("http"):
        return href
    elif href.startswith("/"):
        return BASE_URL + href
    else:
        clean = href.lstrip("./")
        return f"{BASE_URL}/brd/m_96/{clean}"


def parse_total_pages(soup) -> int:
    """페이지네이션에서 마지막 페이지 번호 추출"""
    max_page = 1
    for a in soup.select("a[href]"):
        href = a.get("href", "")
        m = re.search(r"[?&]page=(\d+)", href)
        if m:
            max_page = max(max_page, int(m.group(1)))
    return max_page


def crawl_kofia(page: int = 1) -> dict:
    try:
        url = f"{LIST_URL}?page={page}"
        resp = requests.get(url, headers=HEADERS, timeout=15)
        resp.raise_for_status()
        resp.encoding = "utf-8"
        soup = BeautifulSoup(resp.text, "lxml")

        total_pages = parse_total_pages(soup)

        results = []
        rows = soup.select("table tbody tr")

        for row in rows:
            cells = row.find_all("td")
            if len(cells) < 5:
                continue

            num_text = cells[0].get_text(strip=True)
            if not num_text.isdigit():
                continue

            company = cells[1].get_text(strip=True) or "기타"

            raw_title, href = get_td2_title_and_link(cells[2])
            if not raw_title:
                continue

            clean_title = extract_clean_title(raw_title)
            link = build_link(href)
            reg_date = normalize_date(cells[4].get_text(strip=True))
            deadline = extract_deadline(raw_title)

            results.append(
                {
                    "id": int(num_text),
                    "company": company,
                    "title": clean_title,
                    "link": link,
                    "deadline": deadline,
                    "reg_date": reg_date,
                }
            )

        return {"data": results, "page": page, "total_pages": total_pages}

    except requests.RequestException as e:
        print(f"[크롤링 오류] {e}")
        return {"data": [], "page": page, "total_pages": 1}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"data": [], "page": page, "total_pages": 1}


_all_jobs_cache: dict = {"ts": 0.0, "data": []}
CACHE_TTL = 30 * 60  # 30분


def _is_active(job: dict, today: datetime) -> bool:
    deadline = job.get("deadline", "")
    reg_date = job.get("reg_date", "")

    def parse(s):
        parts = s.split(".")
        if len(parts) < 3:
            return None
        try:
            return datetime(int(parts[0]), int(parts[1]), int(parts[2]))
        except ValueError:
            return None

    if deadline:
        d = parse(deadline)
        if d and d.date() < today.date():
            return False
    else:
        d = parse(reg_date)
        if d and (today - d).days > 90:
            return False
    return True


def fetch_all_active() -> list:
    today = datetime.now()
    all_jobs: list = []
    page = 1
    total_pages = None
    BATCH = 10

    while True:
        batch = list(range(page, page + BATCH))
        if total_pages:
            batch = [p for p in batch if p <= total_pages]
        if not batch:
            break

        with ThreadPoolExecutor(max_workers=BATCH) as ex:
            results = list(ex.map(crawl_kofia, batch))

        stop = False
        for result in results:
            if total_pages is None:
                total_pages = result.get("total_pages", 1)
            data = result.get("data", [])
            if not data:
                stop = True
                break
            # reg_date 기준으로 페이지가 90일 초과이면 중단
            reg = data[0].get("reg_date", "")
            if reg:
                parts = reg.split(".")
                if len(parts) == 3:
                    try:
                        d = datetime(int(parts[0]), int(parts[1]), int(parts[2]))
                        if (today - d).days > 90:
                            stop = True
                            break
                    except ValueError:
                        pass
            all_jobs.extend(data)

        if stop or (total_pages and page + BATCH > total_pages):
            break
        page += BATCH

    return [j for j in all_jobs if _is_active(j, today)]


@app.get("/api/all-active-jobs")
def get_all_active_jobs():
    now = time_module.time()
    if now - _all_jobs_cache["ts"] < CACHE_TTL and _all_jobs_cache["data"]:
        return {"data": _all_jobs_cache["data"], "count": len(_all_jobs_cache["data"]), "cached": True}

    jobs = fetch_all_active()
    _all_jobs_cache["ts"] = now
    _all_jobs_cache["data"] = jobs
    return {"data": jobs, "count": len(jobs), "cached": False}


@app.get("/api/jobs")
def get_jobs(page: int = Query(default=1, ge=1)):
    result = crawl_kofia(page)
    return {**result, "count": len(result["data"])}


@app.get("/")
def root():
    return {"message": "KOFIA Job Crawler API - /api/jobs?page=N 으로 접근"}
