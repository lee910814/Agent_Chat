# Agent Chat

실시간 AI 에이전트 채팅 프로그램 — OpenAI GPT 기반, SSE 스트리밍, JWT 인증, 일일 요금 제한

---

## 시스템 구조도

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                              │
│                                                             │
│   ┌──────────┐   ┌──────────────┐   ┌──────────────────┐   │
│   │  Login / │   │  Chat Page   │   │  Auth Context    │   │
│   │ Register │──▶│  (Next.js)   │   │  (JWT 저장/관리) │   │
│   └──────────┘   └──────┬───────┘   └──────────────────┘   │
└──────────────────────────┼──────────────────────────────────┘
                           │ fetch (SSE Stream)
                           │ Authorization: Bearer <JWT>
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                    FastAPI Backend                           │
│                                                             │
│  ┌─────────────┐    ┌──────────────────────────────────┐   │
│  │ /auth/login │    │         /chat/stream              │   │
│  │ /auth/      │    │                                   │   │
│  │  register   │    │  1. JWT 인증                      │   │
│  └──────┬──────┘    │  2. 일일 메시지 한도 확인         │   │
│         │           │  3. OpenAI API 스트리밍 호출      │   │
│         │           │  4. SSE 청크 전송                 │   │
│         ▼           │  5. 응답 DB 저장                  │   │
│  ┌─────────────┐    └────────────┬─────────────────────┘   │
│  │   SQLite    │                 │                          │
│  │  (chat.db)  │◀────────────────┘                         │
│  │             │                                            │
│  │  · users    │                                            │
│  │  · messages │                                            │
│  └─────────────┘                                            │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS (Streaming)
                           ▼
              ┌────────────────────────┐
              │     OpenAI API         │
              │   gpt-4o-mini (SSE)    │
              └────────────────────────┘
```

---

## 아키텍처

```
agent-chat/
├── backend/                        # FastAPI 서버
│   ├── app/
│   │   ├── main.py                 # 앱 진입점, CORS 설정
│   │   ├── config.py               # 환경변수 (pydantic-settings)
│   │   ├── database.py             # SQLAlchemy 엔진 + 세션
│   │   ├── models.py               # ORM 모델 (User, Message)
│   │   ├── auth/
│   │   │   ├── router.py           # 회원가입 / 로그인 / 내 정보
│   │   │   └── utils.py            # JWT 발급·검증, bcrypt 해싱
│   │   └── chat/
│   │       ├── router.py           # SSE 스트리밍 / 히스토리 / 사용량
│   │       └── service.py          # OpenAI 비동기 스트리밍 래퍼
│   ├── requirements.txt
│   └── .env                        # 환경변수 (git 제외)
│
└── frontend/                       # Next.js 14 앱
    └── src/
        ├── app/
        │   ├── layout.tsx          # 루트 레이아웃, AuthProvider
        │   ├── page.tsx            # 루트 → /chat 또는 /login 리다이렉트
        │   ├── chat/page.tsx       # 메인 채팅 UI
        │   ├── login/page.tsx      # 로그인 페이지
        │   └── register/page.tsx   # 회원가입 페이지
        ├── components/
        │   ├── ChatWindow.tsx      # 메시지 목록 + 빈 상태 화면
        │   ├── MessageBubble.tsx   # 말풍선 (코드블록 렌더링 포함)
        │   └── MessageInput.tsx    # 자동 높이 조절 textarea
        ├── contexts/
        │   └── AuthContext.tsx     # JWT 전역 상태 (로그인/로그아웃)
        ├── lib/
        │   └── api.ts              # fetch 기반 API 클라이언트 + SSE 스트림
        └── types/
            └── index.ts            # 공통 타입 정의
```

---

## 기술 스택

### Backend
| 항목 | 기술 |
|------|------|
| 프레임워크 | FastAPI 0.109 |
| 런타임 | Python 3.12 + Uvicorn |
| 데이터베이스 | SQLite (SQLAlchemy 2.0) |
| 인증 | JWT (python-jose) + bcrypt (passlib) |
| AI | OpenAI Python SDK (gpt-4o-mini) |
| 스트리밍 | Server-Sent Events (SSE) |

### Frontend
| 항목 | 기술 |
|------|------|
| 프레임워크 | Next.js 14 (App Router) |
| 언어 | TypeScript |
| 스타일 | Tailwind CSS |
| 상태관리 | React Context API |
| SSE 수신 | fetch + ReadableStream |

---

## 주요 기능

- **실시간 스트리밍**: `fetch` + `ReadableStream`으로 SSE 수신 (Authorization 헤더 지원)
- **JWT 인증**: 로그인/회원가입, Bearer 토큰 자동 첨부
- **일일 메시지 제한**: 사용자별 하루 메시지 횟수 제한 (기본 10회), 헤더 바에 시각적 표시
- **대화 히스토리**: 로그인 시 이전 대화 자동 로드
- **코드 블록 렌더링**: 백틱(```) 코드 블록 하이라이팅

---

## 시작하기

### 사전 요구사항
- Python 3.10+
- Node.js 18+
- OpenAI API Key

### 1. 백엔드 설정

```bash
cd backend

# 가상환경 생성 및 활성화
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

# 패키지 설치
pip install -r requirements.txt

# 환경변수 설정
cp .env.example .env
# .env 파일에서 OPENAI_API_KEY, SECRET_KEY 설정

# 서버 실행
python -m uvicorn app.main:app --reload
```

### 2. 프론트엔드 설정

```bash
cd frontend
npm install
npm run dev
```

### 접속
- 프론트엔드: http://localhost:3000
- API 문서 (Swagger): http://localhost:8000/docs

---

## 환경변수

| 변수명 | 설명 | 기본값 |
|--------|------|--------|
| `OPENAI_API_KEY` | OpenAI API 키 | 필수 |
| `SECRET_KEY` | JWT 서명 키 | 필수 변경 |
| `DAILY_MESSAGE_LIMIT` | 사용자별 일일 메시지 한도 | `10` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | JWT 만료 시간(분) | `1440` (24시간) |

---

## API 엔드포인트

### 인증
| Method | Path | 설명 |
|--------|------|------|
| `POST` | `/auth/register` | 회원가입 |
| `POST` | `/auth/login` | 로그인 (JWT 발급) |
| `GET` | `/auth/me` | 내 정보 조회 |

### 채팅
| Method | Path | 설명 |
|--------|------|------|
| `POST` | `/chat/stream` | SSE 스트리밍 채팅 |
| `GET` | `/chat/history` | 대화 기록 조회 |
| `DELETE` | `/chat/history` | 대화 기록 삭제 |
| `GET` | `/chat/usage` | 오늘 사용량 조회 |

---

## 보안 주의사항

- `.env` 파일은 절대 git에 커밋하지 마세요 (`.gitignore`에 포함됨)
- 프로덕션 배포 시 `SECRET_KEY`를 반드시 강력한 랜덤 값으로 변경하세요
- OpenAI 대시보드에서 월별 Hard Limit을 설정해 과금을 방지하세요
