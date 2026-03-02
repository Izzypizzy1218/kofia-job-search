"use client";

import { useEffect, useState, useMemo, useRef } from "react";

interface Job {
  id: number;
  company: string;
  title: string;
  link: string;
  deadline: string;
  reg_date: string;
}

interface ApiResponse {
  data: Job[];
  count: number;
  page: number;
  total_pages: number;
}

// ─── D-Day 계산 ────────────────────────────────────────────────
function calcDday(deadline: string): { label: string; urgent: boolean } | null {
  if (!deadline) return null;
  const parts = deadline.split(".");
  if (parts.length < 3) return null;
  const [y, m, d] = parts.map(Number);
  if (!y || !m || !d) return null;

  const target = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);

  const diff = Math.ceil(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diff < 0) return { label: "마감", urgent: false };
  if (diff === 0) return { label: "D-Day", urgent: true };
  return { label: `D-${diff}`, urgent: diff <= 3 };
}

// ─── 배지 색상 ─────────────────────────────────────────────────
const BADGE_COLORS = [
  "bg-blue-100 text-blue-800 border-blue-200",
  "bg-emerald-100 text-emerald-800 border-emerald-200",
  "bg-violet-100 text-violet-800 border-violet-200",
  "bg-amber-100 text-amber-800 border-amber-200",
  "bg-rose-100 text-rose-800 border-rose-200",
  "bg-indigo-100 text-indigo-800 border-indigo-200",
  "bg-teal-100 text-teal-800 border-teal-200",
  "bg-orange-100 text-orange-800 border-orange-200",
  "bg-cyan-100 text-cyan-800 border-cyan-200",
  "bg-pink-100 text-pink-800 border-pink-200",
];

function getBadgeColor(company: string): string {
  let hash = 0;
  for (let i = 0; i < company.length; i++) {
    hash = company.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BADGE_COLORS[Math.abs(hash) % BADGE_COLORS.length];
}

// ─── 페이지네이션 버튼 목록 계산 ──────────────────────────────
function getPageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages: (number | "...")[] = [];
  pages.push(1);

  if (current > 3) pages.push("...");

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);

  if (current < total - 2) pages.push("...");

  pages.push(total);
  return pages;
}

// ─── 공고 카드 ─────────────────────────────────────────────────
function JobCard({ job }: { job: Job }) {
  const dday = calcDday(job.deadline);
  const badgeColor = getBadgeColor(job.company);
  const isExpired = dday?.label === "마감";

  return (
    <div className={`flex flex-col gap-3 rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md ${isExpired ? "opacity-50" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <span className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${badgeColor}`}>
          {job.company}
        </span>
        {dday && (
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            dday.urgent && !isExpired ? "bg-red-50 text-red-600"
            : isExpired ? "bg-gray-100 text-gray-400"
            : "bg-gray-100 text-gray-500"
          }`}>
            {dday.label}
          </span>
        )}
      </div>

      <a
        href={job.link}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm font-medium leading-snug text-gray-800 hover:text-blue-600 hover:underline"
      >
        {job.title}
      </a>

      <div className="flex items-center gap-1">
        <svg className={`h-3.5 w-3.5 ${dday?.urgent && !isExpired ? "text-red-400" : "text-gray-300"}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <p className={`text-xs ${dday?.urgent && !isExpired ? "font-semibold text-red-500" : "text-gray-400"}`}>
          {job.deadline ? `마감 ${job.deadline}` : job.reg_date ? `등록 ${job.reg_date}` : "날짜 미상"}
        </p>
      </div>
    </div>
  );
}

// ─── 페이지네이션 컴포넌트 ─────────────────────────────────────
function Pagination({
  current,
  total,
  onChange,
}: {
  current: number;
  total: number;
  onChange: (p: number) => void;
}) {
  const pages = getPageNumbers(current, total);

  return (
    <div className="flex items-center justify-center gap-1">
      {/* 처음 */}
      <button
        onClick={() => onChange(1)}
        disabled={current === 1}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-sm text-gray-500 hover:bg-white disabled:opacity-30"
        title="처음"
      >
        «
      </button>
      {/* 이전 */}
      <button
        onClick={() => onChange(current - 1)}
        disabled={current === 1}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-sm text-gray-500 hover:bg-white disabled:opacity-30"
        title="이전"
      >
        ‹
      </button>

      {pages.map((p, i) =>
        p === "..." ? (
          <span key={`dot-${i}`} className="flex h-8 w-8 items-center justify-center text-sm text-gray-400">
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onChange(p)}
            className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-medium transition-colors ${
              p === current
                ? "bg-blue-600 text-white shadow-sm"
                : "text-gray-600 hover:bg-white"
            }`}
          >
            {p}
          </button>
        )
      )}

      {/* 다음 */}
      <button
        onClick={() => onChange(current + 1)}
        disabled={current === total}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-sm text-gray-500 hover:bg-white disabled:opacity-30"
        title="다음"
      >
        ›
      </button>
      {/* 마지막 */}
      <button
        onClick={() => onChange(total)}
        disabled={current === total}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-sm text-gray-500 hover:bg-white disabled:opacity-30"
        title="마지막"
      >
        »
      </button>
    </div>
  );
}

// ─── 메인 페이지 ───────────────────────────────────────────────
export default function Home() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"deadline" | "reg_date">("deadline");
  const [displayPage, setDisplayPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  const [lastUpdated, setLastUpdated] = useState("");

  const abortRef = useRef<AbortController | null>(null);

  const fetchJobs = () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    fetch("http://localhost:8000/api/all-active-jobs", { signal: controller.signal })
      .then((res) => { if (!res.ok) throw new Error(`서버 오류: ${res.status}`); return res.json(); })
      .then((json) => {
        setJobs(json.data ?? []);
        setLastUpdated(new Date().toLocaleTimeString("ko-KR"));
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (e instanceof Error && e.name === "AbortError") return;
        setError(e instanceof Error ? e.message : "알 수 없는 오류");
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { setDisplayPage(1); }, [sort, query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const parseDate = (s: string) => {
      const parts = s.split(".");
      if (parts.length < 3) return null;
      const [y, m, d] = parts.map(Number);
      return y && m && d ? new Date(y, m - 1, d) : null;
    };

    const result = jobs.filter((j) => {
      const dday = calcDday(j.deadline);
      if (dday?.label === "마감") return false;

      if (!j.deadline && j.reg_date) {
        const reg = parseDate(j.reg_date);
        if (reg) {
          const diffDays = Math.ceil((today.getTime() - reg.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays > 90) return false;
        }
      }

      if (q) return j.company.toLowerCase().includes(q);
      return true;
    });

    result.sort((a, b) => {
      if (sort === "deadline") {
        const da = parseDate(a.deadline);
        const db = parseDate(b.deadline);
        if (da && db) return da.getTime() - db.getTime();
        if (da) return -1;
        if (db) return 1;
        return 0;
      } else {
        const da = parseDate(a.reg_date);
        const db = parseDate(b.reg_date);
        if (da && db) return db.getTime() - da.getTime();
        return 0;
      }
    });

    return result;
  }, [jobs, query, sort]);

  const displayTotalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);

  const paginated = useMemo(() => {
    const start = (displayPage - 1) * ITEMS_PER_PAGE;
    return filtered.slice(start, start + ITEMS_PER_PAGE);
  }, [filtered, displayPage, ITEMS_PER_PAGE]);

  const companies = useMemo(
    () => [...new Set(jobs.map((j) => j.company))].sort(),
    [jobs]
  );

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 px-4 py-10">
      <div className="mx-auto max-w-4xl">

        {/* 헤더 */}
        <div className="mb-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">금융투자협회 채용공고</h1>
              <p className="text-xs text-gray-500">
                kofia.or.kr 실시간 크롤링
                {lastUpdated && ` · ${lastUpdated} 갱신`}
              </p>
            </div>
          </div>

          {!loading && !error && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-600 px-3 py-1 text-xs font-medium text-white">
                활성 공고 {filtered.length.toLocaleString()}건
              </span>
              <span className="rounded-full bg-gray-200 px-3 py-1 text-xs font-medium text-gray-600">
                {displayPage} / {displayTotalPages} 페이지
              </span>
            </div>
          )}
        </div>

        {/* 정렬 */}
        <div className="mb-3 flex gap-2">
          {(["deadline", "reg_date"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                sort === s
                  ? "bg-blue-600 text-white shadow-sm"
                  : "border border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
              }`}
            >
              {s === "deadline" ? "마감일순" : "등록일순"}
            </button>
          ))}
        </div>

        {/* 검색 + 새로고침 */}
        <div className="mb-6 flex gap-2">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="이 페이지 내 회사명 필터 (예: 하나증권)"
              className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-9 pr-10 text-sm shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              list="company-list"
            />
            {query && (
              <button onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                ✕
              </button>
            )}
            <datalist id="company-list">
              {companies.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <button
            onClick={() => fetchJobs()}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
          >
            <svg className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {loading ? "로딩" : "새로고침"}
          </button>
        </div>


        {/* 로딩 */}
        {loading && (
          <div className="flex flex-col items-center justify-center gap-3 py-24">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
            <p className="text-sm text-gray-500">크롤링 중...</p>
          </div>
        )}

        {/* 에러 */}
        {error && !loading && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
            <p className="font-medium text-red-700">연결 실패</p>
            <p className="mt-1 text-sm text-red-500">{error}</p>
            <p className="mt-2 rounded bg-red-100 px-3 py-2 font-mono text-xs text-red-400">
              cd kofia-jobs &amp;&amp; python -m uvicorn main:app --port 8000
            </p>
          </div>
        )}

        {/* 상단 페이지네이션 */}
        {!loading && !error && displayTotalPages > 1 && (
          <div className="mb-5">
            <Pagination
              current={displayPage}
              total={displayTotalPages}
              onChange={(p) => { window.scrollTo({ top: 0, behavior: "smooth" }); setDisplayPage(p); }}
            />
          </div>
        )}

        {/* 결과 없음 */}
        {!loading && !error && filtered.length === 0 && (
          <div className="py-20 text-center text-sm text-gray-400">
            {query ? `"${query}"에 해당하는 공고가 없습니다.` : "공고 데이터가 없습니다."}
          </div>
        )}

        {/* 공고 목록 */}
        {!loading && !error && paginated.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginated.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}

        {/* 하단 페이지네이션 */}
        {!loading && !error && displayTotalPages > 1 && (
          <div className="mt-8">
            <Pagination
              current={displayPage}
              total={displayTotalPages}
              onChange={(p) => { window.scrollTo({ top: 0, behavior: "smooth" }); setDisplayPage(p); }}
            />
          </div>
        )}

        <p className="mt-8 text-center text-xs text-gray-400">
          데이터 출처:{" "}
          <a href="https://www.kofia.or.kr/brd/m_96/list.do" target="_blank"
            rel="noopener noreferrer" className="hover:underline">
            금융투자협회 채용게시판
          </a>
        </p>
      </div>
    </main>
  );
}
