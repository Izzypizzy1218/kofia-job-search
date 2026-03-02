# 금융투자협회 채용공고 모아보기

[금융투자협회(KOFIA)](https://www.kofia.or.kr/brd/m_96/list.do) 채용게시판을 실시간으로 크롤링해서 보여주는 웹 서비스입니다.

## 미리보기

- 활성 공고만 자동 필터링 (마감된 공고 제외)
- 마감일순 / 등록일순 정렬
- D-Day 배지 (D-3 이하 강조 표시)
- 회사명 검색 필터
- 30분 캐시로 빠른 로딩

## 기술 스택

| 구분 | 기술 |
|------|------|
| 백엔드 | Python, FastAPI, BeautifulSoup4 |
| 프론트엔드 | Next.js 15, TypeScript, Tailwind CSS |
| 크롤링 | requests, lxml, 병렬 처리(ThreadPoolExecutor) |

## 실행 방법

### 사전 준비

```bash
# Python 패키지 설치
cd kofia-jobs
pip install fastapi uvicorn requests beautifulsoup4 lxml

# Node 패키지 설치
cd frontend
npm install
```

### 서버 실행

```bash
# 백엔드 (포트 8000)
cd kofia-jobs
python -m uvicorn main:app --host 0.0.0.0 --port 8000

# 프론트엔드 (포트 3000)
cd kofia-jobs/frontend
npm run dev
```

브라우저에서 `http://localhost:3000` 접속

## 프로젝트 구조

```
kofia-jobs/
├── main.py              # FastAPI 백엔드 (크롤링 + API)
└── frontend/
    └── app/
        ├── page.tsx     # 메인 페이지
        ├── layout.tsx
        └── globals.css
```

## API

| 엔드포인트 | 설명 |
|-----------|------|
| `GET /api/all-active-jobs` | 전체 활성 공고 반환 (30분 캐시) |
| `GET /api/jobs?page=N` | 특정 페이지 크롤링 |

## 데이터 출처

[금융투자협회 채용게시판](https://www.kofia.or.kr/brd/m_96/list.do)
