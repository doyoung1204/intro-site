# 자기소개 사이트 (Nginx + Docker)

```
.
├── site/              # 실제 웹페이지 (여기 내용을 수정)
│   ├── index.html
│   └── style.css
├── nginx.conf
├── Dockerfile
└── docker-compose.yml
```

## 1. 내용 수정
`site/index.html`에서 이름, 소개글, 경력, 프로젝트, 링크를 내 정보로 바꿉니다.
사진을 넣으려면 `site/` 폴더에 이미지를 넣고 `<img src="me.jpg">`처럼 쓰면 됩니다.
로컬에서는 `index.html`을 더블클릭해 브라우저로 미리 볼 수 있습니다.

## 2. Google Cloud에서 서버(VM) 만들기
1. https://console.cloud.google.com 접속 → 프로젝트 생성 → 결제 계정 연결
2. **Compute Engine → VM 인스턴스 → 인스턴스 만들기**
   - 리전: `us-west1` / `us-central1` / `us-east1` 중 하나 (무료 등급 대상)
   - 머신 유형: **e2-micro**
   - 부팅 디스크: **Ubuntu 24.04 LTS**, 표준 영구 디스크 30GB 이하
   - 방화벽: **"HTTP 트래픽 허용"** 체크 (HTTPS 쓸 거면 "HTTPS 트래픽 허용"도)
3. 생성 후 목록의 **외부 IP**가 접속 주소
4. (권장) **VPC 네트워크 → IP 주소**에서 외부 IP를 "고정 주소로 승격" → 재부팅해도 IP 유지

> 서울 리전(asia-northeast3)은 무료가 아닙니다. 요금은 '결제' 메뉴에서 꼭 확인하세요.

## 3. 서버에 Docker 설치
VM 목록에서 **SSH** 버튼을 누르면 브라우저에서 바로 터미널이 열립니다.
```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
exit   # 다시 접속해야 그룹 적용됨
```

## 4. 파일 올리기
**방법 A — GitHub (추천)**: 이 폴더를 GitHub 저장소에 올린 뒤, 서버에서
```bash
git clone https://github.com/내아이디/저장소.git intro
```

**방법 B — 브라우저 SSH 창**: 오른쪽 위 ⚙ / "파일 업로드" 버튼으로 파일을 하나씩 올린 뒤
```bash
mkdir -p ~/intro/site
mv ~/index.html ~/style.css ~/intro/site/
mv ~/Dockerfile ~/nginx.conf ~/docker-compose.yml ~/intro/
```

**방법 C — gcloud CLI** (PC에 설치되어 있다면, 이 폴더에서):
```powershell
gcloud compute scp --recurse site nginx.conf Dockerfile docker-compose.yml 인스턴스이름:~/intro/ --zone=존이름
```

## 5. 실행
```bash
cd ~/intro
docker compose up -d --build
```
브라우저에서 `http://서버IP` 접속 → 완료!

## 내용 수정 후 다시 배포
파일을 다시 올리고:
```bash
docker compose up -d --build
```

## 유용한 명령어
```bash
docker compose ps        # 상태 확인
docker compose logs -f   # 로그 보기
docker compose down      # 중지
```

## 도메인 + HTTPS 적용 (Caddy)
1. GCP **VPC 네트워크 → IP 주소**에서 외부 IP를 고정 주소로 승격
2. 도메인 DNS에 레코드 추가
   - `A` 레코드: `@` → 서버 고정 IP
   - `A` 레코드: `www` → 서버 고정 IP (또는 `CNAME` `www` → 도메인)
3. GCP 방화벽에서 **"HTTPS 트래픽 허용"** 체크 (443 포트)
4. 서버에서:
   ```bash
   cd ~/intro && git pull
   cp .env.example .env && nano .env   # DOMAIN=내도메인 으로 수정
   docker compose up -d --build
   docker compose logs -f caddy        # "certificate obtained successfully" 확인 후 Ctrl+C
   ```
5. `https://내도메인` 접속
