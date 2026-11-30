# 자기소개 사이트

🔗 **https://ndoyoung1204.duckdns.org**

📒 만든 과정 · 설계 이유 · 문제 해결 기록: [docs/DEVLOG.md](docs/DEVLOG.md)

Google Cloud VM 위에서 Docker로 실행되는 자기소개 페이지입니다.
프론트엔드와 백엔드를 **각각 별도의 Docker 이미지**로 만들고, Caddy가 HTTPS와 요청 분배를 맡습니다.

```
                       ┌─ /api/*  ──▶ backend  (Spring Boot, :8080) ── profile.json
브라우저 ──https──▶ Caddy ┤
       (80/443, 자동 HTTPS) └─ 그 외 ──▶ frontend (Nginx, :80) ── index.html, app.js
                    └──────────────── Docker Compose ────────────────┘
                               Google Cloud VM (e2-micro, Ubuntu)
```
1. 브라우저가 `index.html`을 받음 (frontend)
2. `app.js`가 `/api/profile`을 호출 → Caddy가 backend로 전달
3. backend가 `profile.json` 내용을 JSON으로 응답 → `app.js`가 화면을 그림

## 폴더 구조
```
.
├── frontend/                 # 프론트엔드 이미지 (Nginx)
│   ├── Dockerfile
│   ├── nginx.conf
│   └── public/
│       ├── index.html        # 화면 틀
│       ├── style.css         # 디자인
│       └── app.js            # API 호출 → 화면 채우기
├── backend/                  # 백엔드 이미지 (Java 17 + Spring Boot 3.5)
│   ├── Dockerfile            # Gradle 빌드 → JRE 실행 (2단계 빌드)
│   ├── build.gradle          # 의존성 · 빌드 설정
│   ├── settings.gradle
│   ├── gradlew, gradle/      # Gradle Wrapper (설치 없이 ./gradlew 로 빌드)
│   └── src/main/
│       ├── java/com/ndoyoung/profile/
│       │   ├── ProfileApplication.java
│       │   ├── ProfileController.java   # GET /api/profile, /api/health
│       │   └── Profile.java             # 데이터 구조 (record)
│       └── resources/
│           ├── application.yml
│           └── profile.json             # ★ 자기소개 내용은 여기서 수정
├── Caddyfile                 # 도메인 · HTTPS · /api 분배 · www 리다이렉트
├── docker-compose.yml        # frontend + backend + caddy
└── .env.example              # 서버에서 .env 로 복사해 DOMAIN 지정
```

## API
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/profile` | 이름, 소개, 기술, 경력, 프로젝트 등 전체 프로필 |
| GET | `/api/health` | 서버 상태 확인 (`ok`) |

## 백엔드만 PC에서 실행해 보기 (JDK 17 필요)
```bash
cd backend
./gradlew bootRun        # Windows PowerShell: .\gradlew.bat bootRun
```
→ http://localhost:8080/api/profile

---

## 내용 수정 & 다시 배포
1. PC에서 수정
   - 자기소개 **내용** → `backend/src/main/resources/profile.json`
   - 화면 **모양** → `frontend/public/` (html, css, js)
2. 커밋 후 GitHub에 push
3. **GitHub Actions**가 이미지를 자동 빌드 → `ghcr.io`에 업로드 (저장소의 **Actions** 탭에서 ✅ 확인, 3~5분)
4. 서버(GCP SSH 창)에서 완성된 이미지만 받아서 교체:
   ```bash
   cd ~/intro && git pull && docker compose pull && docker compose up -d --remove-orphans
   ```

> `Caddyfile`을 수정했다면 마지막에 `docker compose up -d --force-recreate caddy` 도 실행하세요.
>
> 서버(e2-micro)에서 직접 `--build` 하면 Gradle 빌드가 20분 넘게 걸리므로, 빌드는 GitHub Actions에서만 합니다.
> 워크플로: `.github/workflows/docker-images.yml`

## 유용한 명령어 (서버)
```bash
docker compose ps                # 컨테이너 상태
docker compose logs -f caddy     # Caddy / 인증서 로그
docker compose logs -f backend   # Spring Boot 로그
docker compose logs -f frontend  # Nginx 로그
free -h                          # 메모리 사용량
docker compose restart           # 재시작
docker compose down              # 중지
docker image prune -f            # 쓰지 않는 옛 이미지 정리 (디스크 확보)
```

---

## 처음부터 구축하는 방법

### 1. Google Cloud VM 만들기
1. https://console.cloud.google.com → 프로젝트 생성 → 결제 계정 연결
2. **Compute Engine → VM 인스턴스 → 인스턴스 만들기**
   - 리전: `us-west1` / `us-central1` / `us-east1` 중 하나 (무료 등급 대상)
   - 머신 유형: **e2-micro**
   - 부팅 디스크: **Ubuntu 24.04 LTS**, 표준 영구 디스크 30GB 이하
   - 방화벽: **"HTTP 트래픽 허용"**, **"HTTPS 트래픽 허용"** 둘 다 체크
3. **VPC 네트워크 → IP 주소**에서 외부 IP를 **고정 IP 주소로 승격**

> 서울 리전(asia-northeast3)은 무료 등급이 아닙니다. 요금은 '결제' 메뉴에서 확인하세요.

### 2. Docker 설치
VM 목록의 **SSH** 버튼 → 브라우저 터미널에서:
```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# SSH 창을 닫았다가 다시 열기
docker run --rm hello-world   # "Hello from Docker!" 나오면 OK
```

### 2-1. 스왑 메모리 추가 (e2-micro 필수)
e2-micro는 메모리가 1GB라 Spring Boot 실행 시 여유가 거의 없습니다. 디스크 2GB를 보조 메모리로 씁니다 (한 번만):
```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h   # Swap: 2.0Gi 확인
```

### 3. 도메인 연결 (DuckDNS, 무료)
1. https://www.duckdns.org 로그인 → 서브도메인 추가 (예: `ndoyoung1204`)
2. **current ip** 칸에 VM의 **외부 IP** 입력 → **update ip**
3. 확인: `nslookup ndoyoung1204.duckdns.org` 결과가 VM 외부 IP와 같으면 OK

> 유료 도메인을 쓸 때는 DNS에 `A` 레코드 `@` 와 `www` 를 VM 외부 IP로 등록합니다.

### 4. 받아서 실행
```bash
git clone https://github.com/doyoung1204/intro-site.git ~/intro
cd ~/intro
echo "DOMAIN=ndoyoung1204.duckdns.org" > .env
docker compose pull
docker compose up -d
docker compose logs -f caddy   # "certificate obtained successfully" 확인 후 Ctrl+C
```
→ `https://도메인` 접속

---

## 문제 해결
| 증상 | 확인할 것 |
|---|---|
| `DOMAIN` 관련 오류로 실행 안 됨 | `~/intro/.env` 파일에 `DOMAIN=...` 이 있는지 |
| 서버 안 `curl localhost`는 되는데 외부 접속 안 됨 | GCP VM의 HTTP/HTTPS 트래픽 허용, VPC 방화벽 규칙 (TCP 80, 443) |
| 인증서 발급 실패 | DuckDNS의 IP가 VM 외부 IP와 같은지, 443 포트가 열려 있는지 |
| 화면에 "프로필을 불러오지 못했습니다" | `docker compose logs backend` 로 백엔드 오류 확인 |
| `docker compose pull` 에서 `denied` / `unauthorized` | GitHub 프로필 → **Packages** → `intro-frontend`, `intro-backend` → Package settings → **Public** 으로 변경 |
| 배포 후 사이트가 `502` 오류 | Caddyfile이 바뀌었는데 Caddy가 옛 설정을 쓰는 중 → `docker compose up -d --force-recreate caddy` |
| 수정했는데 사이트가 그대로 | Actions 탭에서 빌드가 ✅ 끝난 뒤에 `docker compose pull` 했는지 |
| 서버가 느려지거나 `Killed` | 2-1의 스왑 메모리를 추가했는지 (`free -h`) |
| `permission denied ... docker.sock` | `usermod` 후 SSH 창을 다시 열었는지 (`groups`에 `docker` 확인) |
