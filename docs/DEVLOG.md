# 개발 기록 (DEVLOG)

자기소개 사이트를 만들어 Google Cloud에 배포하기까지의 과정을 단계별로 정리한 기록입니다.
무엇을 했는지뿐 아니라 **왜 그렇게 했는지**, 그리고 **어떤 문제를 겪고 어떻게 해결했는지**를 남깁니다.

- 사이트: https://ndoyoung1204.duckdns.org
- API: https://ndoyoung1204.duckdns.org/api/profile
- 작성일: 2026-11-30

---

## 최종 구성 한눈에 보기

```
[개발 PC] ──git push──▶ [GitHub]
                           │
                           ▼  GitHub Actions (main에 push될 때마다 자동 실행)
                     frontend / backend 이미지 빌드 (약 2분)
                           │
                           ▼
                  [ghcr.io] GitHub Container Registry
                           │  docker compose pull
                           ▼
[Google Cloud VM: e2-micro, Ubuntu 24.04, 스왑 2GB]
 └─ Docker Compose
    ├─ intro-caddy    (caddy:2-alpine)   : 80/443 공개, HTTPS 자동 발급·갱신, 요청 분배
    ├─ intro-frontend (Nginx)            : index.html, style.css, app.js 제공
    └─ intro-backend  (Spring Boot 3.5)  : GET /api/profile, /api/health
```

요청 흐름:

```
브라우저 ─https─▶ Caddy ─┬─ /api/*  ─▶ backend:8080  (profile.json → JSON 응답)
                        └─ 그 외    ─▶ frontend:80   (정적 파일)
```

| 영역 | 사용 기술 |
|---|---|
| 서버 | Google Cloud Compute Engine (e2-micro, us 리전 무료 등급) |
| 컨테이너 | Docker, Docker Compose |
| 웹서버 / 프록시 | Caddy 2 (HTTPS, 리버스 프록시), Nginx 1.27 (정적 파일) |
| 백엔드 | Java 17, Spring Boot 3.5.16, Gradle 8.14.8 (Wrapper) |
| 프론트엔드 | HTML, CSS, JavaScript (빌드 도구 없음) |
| CI | GitHub Actions → GitHub Container Registry (ghcr.io) |
| 도메인 | DuckDNS (무료 서브도메인), Let's Encrypt 인증서 |

---

## 1단계 — 정적 페이지 + Docker (커밋 `778fd9a`, `f72a555`)

### 한 일
- `index.html`, `style.css`로 자기소개 페이지 틀을 만듦 (모바일·다크 모드 대응)
- `nginx:alpine` 이미지에 페이지를 담는 `Dockerfile` 작성
- `docker-compose.yml`로 서버의 80번 포트를 컨테이너에 연결
- `.gitattributes`로 줄바꿈을 LF로 고정

### 이유
- **Docker를 쓴 이유**: 서버에 Nginx를 직접 설치·설정하는 대신, 설정을 파일로 남겨 `docker compose up` 한 줄로 똑같은 환경을 재현하기 위해.
  Docker 자체가 외부 접속을 가능하게 하는 것은 아니고, 외부 접속은 **공인 IP + 방화벽 + 웹서버**가 담당한다.
- **LF 고정**: Windows PC에서 작성한 파일이 Linux 서버에서 실행되므로, CRLF 줄바꿈으로 인한 스크립트 오류를 막기 위해.

---

## 2단계 — Google Cloud 서버 구축

### 한 일
1. Compute Engine VM 생성: e2-micro, Ubuntu 24.04, "HTTP/HTTPS 트래픽 허용" 체크
2. 외부 IP를 **고정 IP로 승격** (재부팅해도 주소 유지)
3. 브라우저 SSH로 접속해 Docker 설치
   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER   # sudo 없이 docker 사용
   ```
4. `docker run --rm hello-world`, `groups`로 설치·권한 확인
5. GitHub에서 저장소를 `git clone` 받아 실행 → `http://외부IP`로 외부 접속 성공

### 확인 방법
- 서버 안: `curl -s localhost | head -5` → HTML이 나오면 컨테이너는 정상
- 서버 안에서는 되는데 외부에서 안 되면 → GCP 방화벽 문제

---

## 3단계 — 도메인 + HTTPS (커밋 `e7ce4b2`, `a8a10be`)

### 한 일
- DuckDNS에서 `ndoyoung1204.duckdns.org` 생성, current ip에 VM 외부 IP 입력
- Nginx 앞에 **Caddy**를 추가하고 `Caddyfile` 작성
  - 도메인으로 접속하면 Let's Encrypt 인증서를 자동 발급·갱신
  - `http://` → `https://`, `www.` → www 없는 주소로 리다이렉트
- 도메인은 코드에 박지 않고 서버의 `.env` 파일(`DOMAIN=...`)로 분리 (`.env`는 Git 제외)
- 인증서는 `caddy_data` 볼륨에 저장해 컨테이너를 다시 만들어도 유지

### 이유
- **Caddy를 고른 이유**: Nginx + certbot은 인증서 발급·갱신 설정을 직접 해야 하지만, Caddy는 도메인만 적으면 자동으로 처리한다.
- **Caddy와 Nginx를 둘 다 둔 이유**: Caddy는 "정문(HTTPS·분배)", Nginx는 "창고(파일 제공)" 역할. 뒤쪽 서버를 다른 것으로 바꿔도 HTTPS 설정은 그대로 둘 수 있다.

### 검증
- `https://` 200 OK, `http://` → 308 리다이렉트, `www.` → 301 리다이렉트
- 인증서 발급자: Let's Encrypt

---

## 4단계 — 프론트엔드 / 백엔드 이미지 분리 (커밋 `b34a224`)

### 한 일
- 폴더를 `frontend/`와 `backend/`로 나누고 **각각 Dockerfile을 가진 별도 이미지**로 구성
- **backend** (Java 17 + Spring Boot 3.5)
  - `ProfileController`: `GET /api/profile`, `GET /api/health`
  - `Profile` record: 이름·소개·링크·기술·경력·프로젝트 데이터 구조
  - `profile.json`: 실제 자기소개 내용 (서버 시작 시 한 번 읽어 둠)
  - 2단계 빌드: JDK 이미지에서 jar 빌드 → JRE 이미지에 jar만 담아 실행 (이미지 경량화)
  - e2-micro에 맞춰 JVM 메모리 제한: `-Xmx256m -XX:+UseSerialGC -XX:TieredStopAtLevel=1`
- **frontend**
  - `index.html`은 빈 틀만 두고, `app.js`가 `/api/profile`을 호출해 화면을 채움
  - 텍스트는 모두 `textContent`로 넣어 HTML 삽입(XSS)을 방지
- **Caddyfile**: `/api/*`는 `backend:8080`, 나머지는 `frontend:80`으로 분배
- backend는 `ports:`를 열지 않음 → 외부에서 `서버IP:8080`으로 직접 접근 불가, 반드시 Caddy를 거침

### 이유
- 프론트와 백엔드를 이미지로 나누면 한쪽만 수정·재배포할 수 있고, 여러 사람이 나눠 작업하기 쉽다.
- 컨테이너끼리는 Docker 내부 네트워크에서 **서비스 이름**(`backend`, `frontend`)으로 통신한다.
- 서버에서는 `bootRun`이 필요 없다. Docker가 `java -jar app.jar`로 실행하고 재부팅 시 자동 재시작한다.
  `bootRun`은 PC에서 개발할 때 빠르게 확인하는 용도.

---

## 5단계 — Maven → Gradle (커밋 `8070bb3`)

### 한 일
- `pom.xml` 제거, `build.gradle` / `settings.gradle` 작성 (Groovy DSL)
- **Gradle Wrapper**(`gradlew`, `gradlew.bat`, `gradle/wrapper/`)를 저장소에 포함 — 버전 8.14.8
- `gradlew`에 실행 권한(`100755`)을 Git에 기록, `*.bat`은 CRLF·`*.jar`는 바이너리로 지정
- `bootJar` 결과물 이름을 `app.jar`로 고정, plain jar는 생성하지 않음

### 이유
- Wrapper를 포함하면 누구든 Gradle을 설치하지 않고 같은 버전으로 빌드할 수 있다.

### PC에서 백엔드만 실행
```powershell
cd backend
.\gradlew.bat bootRun     # → http://localhost:8080/api/profile
```

---

## 6단계 — 빌드를 GitHub Actions로 이전 (커밋 `7569eb1`, `72d2095`)

### 겪은 문제
서버에서 `docker compose up -d --build` 실행 시
`./gradlew dependencies` 단계가 **20분(1,240초) 넘게** 끝나지 않음.

### 원인 분석
- `free -h` 결과 메모리 964MiB 중 여유 113MiB, **스왑 0B**
- Gradle(JVM)이 메모리 부족으로 거의 멈춘 상태
- 스왑 2GB를 추가한 뒤에도 e2-micro의 약한 CPU 때문에 여전히 20분 이상 소요

### 해결
**빌드는 GitHub Actions에서, 서버는 완성된 이미지만 받아서 실행**하도록 구조를 바꿈.

- `.github/workflows/docker-images.yml`
  - `main`에 push되면 frontend·backend를 matrix로 병렬 빌드
  - `ghcr.io/doyoung1204/intro-frontend`, `intro-backend`에 `latest`와 커밋 SHA 태그로 업로드
  - GitHub Actions 캐시(`type=gha`)로 바뀐 부분만 다시 빌드
- `docker-compose.yml`에 `image: ghcr.io/...` 지정 (`build:`도 남겨 PC에서 직접 빌드 가능)
- 결과: 빌드 **20분+ → 약 2분**, 서버 반영은 `pull` 1분 이내
- 스왑 2GB는 실행 시 메모리 여유를 위해 유지

### 두 번째 문제 — 배포 직후 502 오류
- 새 frontend/backend 컨테이너는 떴지만, 사이트 전체가 `502 Bad Gateway`
- 원인: Caddy 컨테이너는 다시 만들어지지 않아 **2시간 전 Caddyfile**(이미 없어진 `web` 컨테이너로 전달)을 그대로 사용 중
- 해결: `docker compose up -d --force-recreate caddy` → 새 Caddyfile 적용
  (인증서는 `caddy_data` 볼륨에 있어 재발급 없음)
- README 문제 해결 표에 기록

### 최종 검증 (외부에서 확인)
| 경로 | 결과 | 담당 |
|---|---|---|
| `/` | 200 `text/html` | frontend |
| `/app.js` | 200 `application/javascript` | frontend |
| `/api/health` | 200 `ok` | backend |
| `/api/profile` | 200 `application/json` | backend |

---

## 배운 점 정리

1. **외부 접속의 조건**은 공인 IP + 방화벽 개방 + 요청을 받는 웹서버. Docker는 그 웹서버를 편하게 띄우는 도구.
2. **리버스 프록시**(Caddy)를 앞에 두면 HTTPS·주소 분배를 한곳에서 관리하고, 뒤쪽 서비스는 외부에 노출하지 않아도 된다.
3. **이미지를 서비스별로 나누면** 독립적으로 빌드·배포할 수 있다.
4. **작은 서버에서는 빌드하지 않는다.** 빌드는 CI(GitHub Actions)에서, 서버는 실행만.
5. 메모리 문제는 `free -h`로 먼저 확인. 스왑은 작은 서버의 안전장치.
6. 설정 파일을 bind mount한 컨테이너는 파일이 바뀌어도 **다시 만들어야** 새 설정을 읽는 경우가 있다.

---

## 배포 절차 (현재 기준)

```bash
# 1) PC: 수정 → 커밋 → push
# 2) GitHub Actions 탭에서 ✅ 확인 (약 2분)
# 3) 서버(GCP SSH):
cd ~/intro && git pull && docker compose pull && docker compose up -d --remove-orphans
# Caddyfile을 바꿨다면 추가로:
docker compose up -d --force-recreate caddy
```

## 다음 할 일
- [ ] `profile.json`에 실제 자기소개 내용 채우기
- [ ] 배포 자동화(CD): Actions가 빌드 후 서버에 SSH 접속해 `pull`·`up`까지 실행
- [ ] (선택) 방명록 등 DB가 필요한 기능 추가
- [ ] (선택) 유료 도메인 연결 — `.env`의 `DOMAIN`과 DNS만 변경하면 됨
