# 자기소개 사이트

🔗 **https://ndoyoung1204.duckdns.org**

Google Cloud VM 위에서 Docker로 실행되는 정적 자기소개 페이지입니다.
Caddy가 HTTPS 인증서(Let's Encrypt)를 자동으로 발급·갱신하고, Nginx가 페이지를 제공합니다.

```
브라우저 ──https──▶ Caddy (80/443, 자동 HTTPS) ──▶ Nginx (site/ 파일 제공)
                    └──────────── Docker Compose ───────────┘
                                 Google Cloud VM (e2-micro, Ubuntu)
```

## 폴더 구조
```
.
├── site/                # 웹페이지 — 내용 수정은 여기서
│   ├── index.html
│   └── style.css
├── Dockerfile           # Nginx 이미지에 site/ 를 담음
├── nginx.conf           # Nginx 설정
├── Caddyfile            # 도메인 · HTTPS · www 리다이렉트
├── docker-compose.yml   # web(Nginx) + caddy 두 컨테이너
└── .env.example         # 서버에서 .env 로 복사해 DOMAIN 지정
```

---

## 내용 수정 & 다시 배포
1. PC에서 `site/index.html` 수정 (더블클릭하면 브라우저로 미리보기)
2. 커밋 후 GitHub에 push
3. 서버(GCP SSH 창)에서:
   ```bash
   cd ~/intro && git pull && docker compose up -d --build
   ```

## 유용한 명령어 (서버)
```bash
docker compose ps             # 컨테이너 상태
docker compose logs -f caddy  # Caddy / 인증서 로그
docker compose logs -f web    # Nginx 로그
docker compose restart        # 재시작
docker compose down           # 중지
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
docker compose up -d --build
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
| `permission denied ... docker.sock` | `usermod` 후 SSH 창을 다시 열었는지 (`groups`에 `docker` 확인) |
