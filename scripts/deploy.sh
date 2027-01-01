#!/usr/bin/env bash
# rabbit → GCP Cloud Run 배포 (docs/tasks §6 / README §9). 재실행 안전(idempotent).
# 운영 서비스는 1대뿐이다 (2026-07-25, jay). rabbit-test / MENU_SHOW_ALL 분기는 삭제 —
# 두 서비스를 나란히 유지할 이유가 없고, 메뉴 노출은 이제 ALLOW_* + 오너 로그인으로 정해진다.
# 사용법:
#   1) scripts/deploy.env.example → scripts/deploy.env 복사 후 PROJECT_ID 등 입력
#   2) ./scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f scripts/deploy.env ] || {
  echo "❌ scripts/deploy.env 가 없습니다. scripts/deploy.env.example 을 복사해 작성하세요."
  exit 1
}
# 원더랜드의 산 모델(jp.bin, scripts/town-jp.mjs)과 로봇(kip.bin, scripts/town-kip.mjs)은 라이선스 때문에 git 에 없다. 없이 배포하면 마을이 예전 모습으로 돌아가니 멈춘다.
for town in jp kip; do
  if [ ! -s "public/live/town/$town.bin" ] && [ "${TOWN_WITHOUT_JP:-}" != "1" ]; then
    echo "❌ public/live/town/$town.bin 이 없습니다. 이 파일이 있는 체크아웃에서 복사하거나 scripts/town-$town.mjs 로 만드세요."
    echo "   그래도 배포하려면 TOWN_WITHOUT_JP=1 ./scripts/deploy.sh (원더랜드가 예전 모델로 그려집니다)."
    exit 1
  fi
done
source scripts/deploy.env # PROJECT_ID / REGION / SERVICE
source .env         # AUTH_SECRET, AUTH_GOOGLE_*, AI_*, MARKET_API_KEY, ALLOWED_EMAILS …

: "${PROJECT_ID:?deploy.env에 PROJECT_ID가 필요합니다}"
REGION=${REGION:-asia-northeast3}
SERVICE=${SERVICE:-rabbit} # 유일한 운영 서비스

# 예전 `deploy.sh prod|test` 습관으로 인자를 넘겨도 조용히 무시하지 않고 알려준다.
if [ $# -gt 0 ]; then
  echo "ℹ️  인자 '$1' 무시 — 운영 서비스 1대 체제라 대상 선택이 없습니다."
fi
echo "▶ 배포 대상: $SERVICE ($REGION)"

# 모든 gcloud 호출에 --project 를 명시한다. `gcloud config set project` 로 전역 상태를
# 바꾸면, 다른 저장소(verex 등)의 배포가 동시에 돌 때 서로의 활성 프로젝트를 덮어쓴다.
# 2026-07-25 실제로 이 사고가 났다: verex 배포가 활성 프로젝트를 verex-499205 로 바꿔서
# 마지막 AUTH_URL 갱신이 "Service [rabbit] could not be found" 로 실패 → 운영에 AUTH_URL
# 없는 리비전이 떴다. 전역 config 는 건드리지 않는다.
echo "▶ gcloud API 설정 ($PROJECT_ID)"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com secretmanager.googleapis.com \
  cloudscheduler.googleapis.com --project "$PROJECT_ID"

# Cloud Run 리비전의 실행 계정 — 시크릿 읽기 권한 부여 대상.
# 2026-11-01 (jay, "go"): 기본 컴퓨트 계정(프로젝트 전체 roles/editor)에서 전용 계정 rabbit-run 으로
# 옮겼다. 이 계정은 자기 시크릿 읽기 + Cloud SQL client 만 갖는다(최소 권한). 공개 페이지에 버그가
# 있어 누가 메타데이터 서버 토큰을 얻어도 프로젝트 전체가 아니라 이 둘에만 닿는다.
# 계정 생성·권한 부여는 scripts/apply-least-privilege.sh (한 번, jay 가 실행).
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')
RUN_SA="${RUN_SA:-rabbit-run@${PROJECT_ID}.iam.gserviceaccount.com}"

# 시크릿 upsert — 값이 바뀌었을 때만 새 버전 추가, 없으면 생성.
# 예전엔 배포마다 무조건 새 버전을 추가했다. Secret Manager 는 **활성 버전 하나하나**에
# 월 $0.06 을 받고, 비활성(disabled) 버전도 똑같이 받는다 — 2026-10-09 에 12개 시크릿이
# 버전 864개(~$52/월, 하루 ~₩2.2K)로 불어나 청구서에서 Cloud Run 보다 큰 줄이 돼 있었다.
# 그날 latest 만 남기고 destroy 했다고 적었지만 실제로는 남아 있었다(2026-11-01 확인: 846개, 10월 ₩68K) —
# 정리는 scripts/prune-secret-versions.sh --apply. 같은 값이면 버전을 만들지 않는다 (jay).
upsert_secret() {
  local name=$1 value=$2
  if [ -z "$value" ]; then
    echo "  - $name: 값 없음 → 건너뜀"
    return
  fi
  if gcloud secrets describe "$name" --project "$PROJECT_ID" >/dev/null 2>&1; then
    if [ "$(gcloud secrets versions access latest --secret "$name" --project "$PROJECT_ID" 2>/dev/null)" = "$value" ]; then
      echo "  - $name: 변경 없음"
      return
    fi
    printf '%s' "$value" | gcloud secrets versions add "$name" --project "$PROJECT_ID" --data-file=- >/dev/null
  else
    printf '%s' "$value" | gcloud secrets create "$name" --project "$PROJECT_ID" --replication-policy=automatic --data-file=- >/dev/null
  fi
  # Cloud Run 서비스 계정에 이 시크릿의 읽기 권한 부여 (재실행 안전)
  gcloud secrets add-iam-policy-binding "$name" --project "$PROJECT_ID" \
    --member="serviceAccount:$RUN_SA" \
    --role=roles/secretmanager.secretAccessor >/dev/null
  echo "  - $name: OK (+accessor)"
}

echo "▶ Secret Manager 갱신"
upsert_secret rabbit-auth-secret   "${AUTH_SECRET:-}"
upsert_secret rabbit-google-id     "${AUTH_GOOGLE_ID:-}"
upsert_secret rabbit-google-secret "${AUTH_GOOGLE_SECRET:-}"
upsert_secret rabbit-ai-key        "${AI_API_KEY:-}"
upsert_secret rabbit-market-key    "${MARKET_API_KEY:-}"
# 라이브 콘솔 (jay, 2026-09-04): 클라우드 전용 값은 CLOUD_ 접두어로 로컬 값과 분리.
# DATABASE_URL 은 CLOUD_DATABASE_URL 이 있으면 그것을 올린다 — 로컬 .env 의
# localhost URL 이 운영 시크릿을 덮어쓰는 사고를 막는다.
upsert_secret rabbit-database-url  "${CLOUD_DATABASE_URL:-${DATABASE_URL:-}}"
upsert_secret rabbit-agent-key     "${CLOUD_AGENT_PRIVATE_KEY:-}"
upsert_secret rabbit-sepolia-rpc   "${CLOUD_AGENT_RPC_URL:-}"
# Jay Chat 전용 키(rabbit-jay-chat-key)는 폐지 (jay, 2026-08-12) — 오너 전용 챗 삭제로
# AI_API_KEY(rabbit-ai-key, 값은 DashScope 키)가 Jay Chat 의 유일한 키가 됐다.
upsert_secret rabbit-telegram-bot-token "${TELEGRAM_BOT_TOKEN:-}"
# 결제 데모용 서버 전용 키 (PoCs /poc/ap2, /poc/toss) — 없으면 결제 버튼만 실패한다.
upsert_secret rabbit-stripe-secret "${STRIPE_SECRET_KEY:-}"
upsert_secret rabbit-toss-secret   "${TOSS_SECRET_KEY:-}"
# Claude (T1, jay 2026-10-28). **CLOUD_ 접두어만** 올린다 — 로컬 .env 의
# ANTHROPIC_API_KEY 는 노트북용 rabbit-local 키(30일 만료)라서, 그게 운영 시크릿을
# 덮으면 운영이 jay 의 노트북 키로 조용히 돌다가 만료일에 죽는다.
upsert_secret rabbit-anthropic-key "${CLOUD_ANTHROPIC_API_KEY:-}"
# 아고라의 키 (jay, 2026-12-01 Faye 때 만들고 Agent Office 를 거쳐 2026-12-30 부터 아고라의 Claude 에이전트와 앨리스가 쓴다). Jay Chat 과 따로 된 키 —
# 역시 **CLOUD_ 접두어만**. 로컬 .env 의 FAYE_ANTHROPIC_API_KEY 는 노트북용(rabbit-faye-local)이라 운영에 올리지 않는다.
# 없으면 사이트의 ANTHROPIC_API_KEY 로 말한다. 테이블은 엔진이 처음 쓸 때 스스로 만든다(lib/office/engine.ts).
upsert_secret rabbit-faye-key "${CLOUD_FAYE_ANTHROPIC_API_KEY:-}"
# OpenAI 에이전트의 키 (jay, 2026-12-30: "key named \"cloud\" is used for the cloud"). 역시 **CLOUD_ 접두어만**. 없으면 그 에이전트는 전에 한 말만 들려준다.
upsert_secret rabbit-openai-key "${CLOUD_OPENAI_API_KEY:-}"
# Discord 봇 (T4, jay 2026-10-30). 토큰만 시크릿 — 공개 키와 애플리케이션 id 는 아래 PUBLIC_ENV.
upsert_secret rabbit-discord-bot-token "${DISCORD_BOT_TOKEN:-}"

# Jay Chat 한도 점검 프로브의 공유 비밀 (jay, 2026-10-09). .env 에 두지 않고 처음 한 번만
# 여기서 만든다 — 값은 Cloud Run(env)과 Cloud Scheduler(헤더) 사이에서만 오가고 사람은 몰라도
# 된다. upsert_secret 처럼 매번 새 버전을 만들지 않는 이유: 돌릴 필요가 없는 값이다.
if ! gcloud secrets describe rabbit-health-secret --project "$PROJECT_ID" >/dev/null 2>&1; then
  openssl rand -hex 24 | tr -d '\n' | gcloud secrets create rabbit-health-secret --project "$PROJECT_ID" \
    --replication-policy=automatic --data-file=- >/dev/null
fi
gcloud secrets add-iam-policy-binding rabbit-health-secret --project "$PROJECT_ID" \
  --member="serviceAccount:$RUN_SA" --role=roles/secretmanager.secretAccessor >/dev/null
echo "  - rabbit-health-secret: OK (+accessor)"

echo "▶ Cloud Run 배포"
# 시크릿 목록 — DATABASE_URL은 설정됐을 때만 추가 (Task 1 DB)
SECRETS="AUTH_SECRET=rabbit-auth-secret:latest,AUTH_GOOGLE_ID=rabbit-google-id:latest,AUTH_GOOGLE_SECRET=rabbit-google-secret:latest,AI_API_KEY=rabbit-ai-key:latest,MARKET_API_KEY=rabbit-market-key:latest"
[ -n "${CLOUD_DATABASE_URL:-${DATABASE_URL:-}}" ] && SECRETS="$SECRETS,DATABASE_URL=rabbit-database-url:latest"
[ -n "${CLOUD_AGENT_PRIVATE_KEY:-}" ] && SECRETS="$SECRETS,AGENT_PRIVATE_KEY=rabbit-agent-key:latest"
# ANVIL_RPC_URL is "the chain this deployment talks to", which is no longer the
# same thing as "our Sepolia RPC" — since 2026-09-14 that is the Jayverse devnet
# (313370). They shared one secret, so repointing the chain would silently have
# repointed Sepolia too. Separate secrets, separate meanings.
# Set CHAIN=sepolia in scripts/deploy.env to fall back to the Sepolia RPC.
if [ -n "${CLOUD_AGENT_RPC_URL:-}" ]; then
  if [ "${CHAIN:-devnet}" = "sepolia" ]; then
    SECRETS="$SECRETS,ANVIL_RPC_URL=rabbit-sepolia-rpc:latest"
  else
    SECRETS="$SECRETS,ANVIL_RPC_URL=rabbit-devnet-rpc:latest"
  fi
fi
[ -n "${TELEGRAM_BOT_TOKEN:-}" ] && SECRETS="$SECRETS,TELEGRAM_BOT_TOKEN=rabbit-telegram-bot-token:latest"
[ -n "${STRIPE_SECRET_KEY:-}" ] && SECRETS="$SECRETS,STRIPE_SECRET_KEY=rabbit-stripe-secret:latest"
[ -n "${TOSS_SECRET_KEY:-}" ] && SECRETS="$SECRETS,TOSS_SECRET_KEY=rabbit-toss-secret:latest"
SECRETS="$SECRETS,HEALTH_CHECK_SECRET=rabbit-health-secret:latest"
[ -n "${CLOUD_ANTHROPIC_API_KEY:-}" ] && SECRETS="$SECRETS,ANTHROPIC_API_KEY=rabbit-anthropic-key:latest"
[ -n "${CLOUD_FAYE_ANTHROPIC_API_KEY:-}" ] && SECRETS="$SECRETS,FAYE_ANTHROPIC_API_KEY=rabbit-faye-key:latest"
[ -n "${CLOUD_OPENAI_API_KEY:-}" ] && SECRETS="$SECRETS,AGORA_OPENAI_API_KEY=rabbit-openai-key:latest"
[ -n "${DISCORD_BOT_TOKEN:-}" ] && SECRETS="$SECRETS,DISCORD_BOT_TOKEN=rabbit-discord-bot-token:latest"

# 공개 클라이언트 키는 시크릿이 아니라 평범한 env 로 넘긴다 — 어차피 브라우저로 전달되는 값이다.
# NEXT_PUBLIC_* 를 쓰지 않는 이유: 그 접두어는 빌드 시점에 코드에 박히는데, Cloud Run 은 소스에서
# 빌드하고 .env 을 이미지에 넣지 않으므로 운영에서 빈 값으로 굳는다. 서버가 런타임에 읽어
# 클라이언트 컴포넌트에 prop 으로 내려보낸다 (2026-08-05).
PUBLIC_ENV=""
# 라이브 콘솔이 붙을 verex API (공개 URL, 비밀 아님) — 설정 시 콘솔이 cloud 에서 열린다.
[ -n "${CLOUD_VEREX_API_URL:-}" ] && PUBLIC_ENV="${PUBLIC_ENV},VEREX_API_URL=${CLOUD_VEREX_API_URL}"
[ -n "${NEXT_PUBLIC_TOSS_CLIENT_KEY:-}" ] && PUBLIC_ENV="${PUBLIC_ENV},TOSS_CLIENT_KEY=${NEXT_PUBLIC_TOSS_CLIENT_KEY}"
[ -n "${NEXT_PUBLIC_THIRDWEB_CLIENT_ID:-}" ] && PUBLIC_ENV="${PUBLIC_ENV},THIRDWEB_CLIENT_ID=${NEXT_PUBLIC_THIRDWEB_CLIENT_ID}"
# Discord 상호작용 서명 검증용 공개 키와 애플리케이션 id (공개 값, T4).
[ -n "${DISCORD_PUBLIC_KEY:-}" ] && PUBLIC_ENV="${PUBLIC_ENV},DISCORD_PUBLIC_KEY=${DISCORD_PUBLIC_KEY}"
[ -n "${DISCORD_APPLICATION_ID:-}" ] && PUBLIC_ENV="${PUBLIC_ENV},DISCORD_APPLICATION_ID=${DISCORD_APPLICATION_ID}"

# LLM 제공자 — 키는 시크릿, **엔드포인트와 모델은 비밀이 아니라 평범한 env** 다
# (2026-08-28). 이 둘을 빠뜨리면 배포는 성공하는데 운영이 조용히 깨진다:
# `upsert_secret rabbit-ai-key` 가 로컬 .env 의 키를 그대로 올리므로, 로컬을
# OpenAI 로 바꾼 상태에서 배포하면 **운영은 OpenAI 키로 DashScope 를 부르게 되고**
# Jay Chat 이 401 로 죽는다. 셋은 언제나 함께 움직여야 한다.
# 비워 두면 코드 기본값(DashScope + qwen-flash)이라 예전과 같다.
AI_ENV=",AI_API_ENDPOINT=${AI_API_ENDPOINT:-},AI_API_MODEL=${AI_API_MODEL:-}"
# 제공자 스위치 (T1). 운영이 Claude 로 가는 건 **운영용 키가 있을 때만**이다 —
# 로컬 .env 에 AI_PROVIDER=anthropic 을 켜 둔 채 배포해도, CLOUD_ANTHROPIC_API_KEY 가
# 없으면 운영은 OpenAI 로 남는다. 되돌리기: .env 에서 AI_PROVIDER 를 지우고 재배포.
CLOUD_AI_PROVIDER=openai
if [ "${AI_PROVIDER:-}" = "anthropic" ] && [ -n "${CLOUD_ANTHROPIC_API_KEY:-}" ]; then CLOUD_AI_PROVIDER=anthropic; fi
AI_ENV="${AI_ENV},AI_PROVIDER=${CLOUD_AI_PROVIDER},AI_MODEL=${AI_MODEL:-}"
echo "▶ LLM 제공자: ${CLOUD_AI_PROVIDER}${AI_MODEL:+ ($AI_MODEL)}"

# jayi — Jay Chat 의 "자동"이 jay 의 Mac 에 있는 오픈 모델을 먼저 쓴다 (2026-12-19, alice plan-rabbit-cloud-chat-via-local-llm
# S3/S5). 2027-01-01 부터 아고라의 Qwen 도 이 길로 답한다. **deploy.env 에 CLOUD_OPEN_MODEL_REMOTE=1 이 있을 때만** 켠다. 시크릿 둘은 jay 가 손으로 만든다(S2):
#   rabbit-ts-authkey  재사용·임시(ephemeral)·사전 승인, tag:rabbit-prod 태그의 Tailscale 인증 키
#   rabbit-jayi-key    Mac 의 ~/.config/jayi/remote-key 와 같은 값
# 이 스크립트는 두 값을 읽지도 쓰지도 않는다 — 있는지와 읽기 권한만 본다. Mac 의 tailnet 주소(CLOUD_OPEN_MODEL_ENDPOINT)는
# git 밖의 deploy.env 에만 둔다. CLOUD_ 접두어인 까닭: 아래에서 .env 를 다시 읽을 때 로컬 값(127.0.0.1:4300)이 덮지 않게.
# 끄기: deploy.env 에서 지우고 다시 배포하거나, 급하면 `gcloud run services update … --update-env-vars OPEN_MODEL_REMOTE=0`.
JAYI_ENV=""
if [ "${CLOUD_OPEN_MODEL_REMOTE:-0}" = "1" ]; then
  : "${CLOUD_OPEN_MODEL_ENDPOINT:?deploy.env 에 CLOUD_OPEN_MODEL_ENDPOINT 가 필요합니다 — http://<Mac 의 tailnet 주소>:4301/v1}"
  for s in rabbit-ts-authkey rabbit-jayi-key; do
    gcloud secrets describe "$s" --project "$PROJECT_ID" >/dev/null 2>&1 || { echo "❌ 시크릿 $s 가 없습니다 (plan S2)"; exit 1; }
    gcloud secrets add-iam-policy-binding "$s" --project "$PROJECT_ID" \
      --member="serviceAccount:$RUN_SA" --role=roles/secretmanager.secretAccessor >/dev/null
  done
  SECRETS="$SECRETS,TS_AUTHKEY=rabbit-ts-authkey:latest,JAYI_REMOTE_KEY=rabbit-jayi-key:latest"
  JAYI_ENV=",OPEN_MODEL_REMOTE=1,OPEN_MODEL_ENDPOINT=${CLOUD_OPEN_MODEL_ENDPOINT},OPEN_MODEL_NAME=${CLOUD_OPEN_MODEL_NAME:-qwen4:35b-a3b-nvfp4},OPEN_MODEL_PROXY=http://localhost:1055"
  JAYI_ENV="${JAYI_ENV},JAYI_FOR=${JAYI_FOR:-signed-in},JAYI_QUEUE=${JAYI_QUEUE:-},JAYI_FIRST_TOKEN_MS=${JAYI_FIRST_TOKEN_MS:-},JAYI_DAY_PER_USER=${JAYI_DAY_PER_USER:-},JAYI_DAY_TOTAL=${JAYI_DAY_TOTAL:-}"
  echo "▶ jayi: 켬 (Tailscale → Mac, 쓸 수 있는 사람: ${JAYI_FOR:-signed-in})"
fi

# 트래픽 없이 시험 배포 (S5): deploy.env 나 명령 앞에 DEPLOY_NO_TRAFFIC_TAG=jayi 를 주면 새 리비전은 손님을 받지 않고
# https://<태그>---<서비스 주소> 로만 열린다. 그 리비전이 완전해야 하므로 AUTH_URL 을 처음부터 넣고, 아래의
# 서비스 갱신(리비전을 또 만든다)과 스케줄러 갱신은 건너뛴다. 트래픽 옮기기는 jay 가: `gcloud run services update-traffic`.
NO_TRAFFIC_ARGS=()
URL="${PROD_URL:-https://${SERVICE}-${PROJECT_NUMBER}.${REGION}.run.app}"
if [ -n "${DEPLOY_NO_TRAFFIC_TAG:-}" ]; then
  NO_TRAFFIC_ARGS=(--no-traffic --tag "$DEPLOY_NO_TRAFFIC_TAG")
  JAYI_ENV="${JAYI_ENV},AUTH_URL=${URL}"
  echo "▶ 트래픽 없는 시험 배포: 태그 $DEPLOY_NO_TRAFFIC_TAG"
fi

# Prisma 엔진 강제 (jay, 2026-09-04, 라이브 콘솔). buildpack 런 이미지는 openssl 3 인데
# Prisma 가 감지에 실패해 1.1.x 엔진을 고르고 libssl.so.1.1 이 없어 죽는다. binaryTargets
# 로 3.0.x 엔진은 이미 번들되므로, 런타임이 그걸 직접 쓰도록 경로를 못박는다.
PRISMA_ENV=""
if [ -n "${CLOUD_DATABASE_URL:-${DATABASE_URL:-}}" ]; then
  PRISMA_ENV=",PRISMA_QUERY_ENGINE_LIBRARY=/app/node_modules/.pnpm/@prisma+client@5.22.0_prisma@5.22.0/node_modules/.prisma/client/libquery_engine-debian-openssl-3.0.x.so.node"
fi

# 메뉴 표시 플래그(ALLOW_*)를 .env 에서 읽어 Cloud Run env 로 전달한다.
# 클라우드는 기본 "숨김"이라 전달하지 않으면 모든 메뉴가 사라진다. 나중에 추가한 ALLOW_* 도 자동 포함.
MENU_ENV=""
for v in $(compgen -v | grep '^ALLOW_' || true); do
  MENU_ENV="${MENU_ENV},${v}=${!v}"
done

# 앱이 자체 Google 로그인 + 이메일 allowlist로 접근을 제어하므로 공개로 배포한다.
# (README §9의 IAP 방식을 쓰려면 --no-allow-unauthenticated + IAP 활성화로 변경)
# HL_ACCOUNT_ADDRESS(공개 주소, 비밀 아님)는 env로 — 퍼프 포지션 표시(Task 3, 선택)
# --max-instances 1: 데모 사이트라 인스턴스 1개(동시 80요청)면 충분하고, Jay Chat 의
# 인메모리 시간당 토큰 예산이 인스턴스 수만큼 배수로 늘어나는 구멍도 막는다 (jay, 2026-08-12).
gcloud run deploy "$SERVICE" \
  --source . \
  --project "$PROJECT_ID" \
  --region "$REGION" \
  --allow-unauthenticated \
  --service-account "$RUN_SA" \
  --max-instances 1 \
  ${NO_TRAFFIC_ARGS[@]+"${NO_TRAFFIC_ARGS[@]}"} \
  --set-env-vars "APP_MODE=cloud,SESSION_MAX_AGE=${SESSION_MAX_AGE:-3600},ALLOWED_EMAILS=${ALLOWED_EMAILS:-},HL_ACCOUNT_ADDRESS=${HL_ACCOUNT_ADDRESS:-},TELEGRAM_CHAT_ID=${TELEGRAM_CHAT_ID:-},JAY_CHAT_HOURLY_TOKEN_BUDGET=${JAY_CHAT_HOURLY_TOKEN_BUDGET:-},JAY_CHAT_MAX_IN_FLIGHT=${JAY_CHAT_MAX_IN_FLIGHT:-},JAY_CHAT_LEASE_TIMEOUT_MS=${JAY_CHAT_LEASE_TIMEOUT_MS:-},TRUSTED_PROXY_HOPS=${TRUSTED_PROXY_HOPS:-},JAY_CHAT_CAP_WEEK=${JAY_CHAT_CAP_WEEK:-},JAY_CHAT_CAP_DAY=${JAY_CHAT_CAP_DAY:-},JAY_CHAT_CAP_HOUR=${JAY_CHAT_CAP_HOUR:-},JAY_CHAT_CAP_VISITOR_DAY=${JAY_CHAT_CAP_VISITOR_DAY:-},JAY_CHAT_CAP_RESERVED_DAY=${JAY_CHAT_CAP_RESERVED_DAY:-},JAY_CHAT_CHEAP_MODEL=${JAY_CHAT_CHEAP_MODEL:-},JAY_CHAT_DENY_PREFIXES=${JAY_CHAT_DENY_PREFIXES:-}${AI_ENV}${PRISMA_ENV}${MENU_ENV}${PUBLIC_ENV}${JAYI_ENV}" \
  --set-secrets "$SECRETS"

if [ -n "${DEPLOY_NO_TRAFFIC_TAG:-}" ]; then
  TAG_URL=$(gcloud run services describe "$SERVICE" --project "$PROJECT_ID" --region "$REGION" \
    --format="value(status.traffic.filter(\"tag:${DEPLOY_NO_TRAFFIC_TAG}\").extract(\"url\"))" 2>/dev/null | tr -d "[]'")
  echo
  echo "✅ 시험 리비전 배포 완료 (손님 트래픽 없음): ${TAG_URL:-태그 $DEPLOY_NO_TRAFFIC_TAG}"
  echo "   옮기기: gcloud run services update-traffic $SERVICE --project $PROJECT_ID --region $REGION --to-tags $DEPLOY_NO_TRAFFIC_TAG=100"
  exit 0
fi

# Cloud SQL 연결 — deploy.env에 CLOUDSQL_INSTANCE=프로젝트:리전:인스턴스 설정 시
if [ -n "${CLOUDSQL_INSTANCE:-}" ]; then
  echo "▶ Cloud SQL 소켓 연결: $CLOUDSQL_INSTANCE"
  gcloud run services update "$SERVICE" --project "$PROJECT_ID" --region "$REGION" \
    --add-cloudsql-instances "$CLOUDSQL_INSTANCE" >/dev/null
fi

# AUTH_URL은 projectNumber 기반 고정 도메인으로 못 박는다.
# status.url(=…-<hash>-<region>.a.run.app)을 쓰면 로그인 시작 호스트와 콜백 호스트가
# 달라져 Auth.js PKCE 쿠키가 유실된다(InvalidCheck → Configuration 500).
# OAuth 클라이언트의 redirect URI도 반드시 이 도메인으로 등록할 것.
# AUTH_URL: 커스텀 도메인(PROD_URL, 예: https://www.jaylabs.xyz)이 있으면 그것,
# 없으면 run.app 고정 도메인.
echo "▶ AUTH_URL=$URL 적용 (고정 도메인)"
gcloud run services update "$SERVICE" --project "$PROJECT_ID" --region "$REGION" --update-env-vars "AUTH_URL=$URL" >/dev/null

# 배포됐는데 AUTH_URL 만 빠진 리비전은 겉보기엔 멀쩡하고 로그인만 깨진다 — 조용히 넘어가면
# 안 되므로 실제로 반영됐는지 되읽어 확인한다 (2026-07-25 사고 재발 방지).
LIVE_AUTH_URL=$(gcloud run services describe "$SERVICE" --project "$PROJECT_ID" --region "$REGION" \
  --format="value(spec.template.spec.containers[0].env.filter(\"name:AUTH_URL\").extract(\"value\"))" 2>/dev/null | tr -d "[]'")
if [ "$LIVE_AUTH_URL" != "$URL" ]; then
  echo "❌ AUTH_URL 반영 실패: 기대 '$URL' / 실제 '$LIVE_AUTH_URL'"
  echo "   이 상태로 두면 Google 로그인이 깨집니다. 수동 복구:"
  echo "   gcloud run services update $SERVICE --project $PROJECT_ID --region $REGION --update-env-vars AUTH_URL=$URL"
  exit 1
fi

# Jay Chat 한도 점검 — 매시간 정각 /api/jay-chat/health 를 부른다 (jay, 2026-10-09).
# 크레딧 소진·스로틀이면 그 라우트가 텔레그램으로 알린다. 있으면 갱신, 없으면 생성.
echo "▶ Cloud Scheduler: rabbit-jay-chat-health (매시간)"
HEALTH_SECRET=$(gcloud secrets versions access latest --secret rabbit-health-secret --project "$PROJECT_ID")
if gcloud scheduler jobs describe rabbit-jay-chat-health --project "$PROJECT_ID" --location "$REGION" >/dev/null 2>&1; then
  gcloud scheduler jobs update http rabbit-jay-chat-health --project "$PROJECT_ID" --location "$REGION" \
    --schedule "0 * * * *" --time-zone "Asia/Seoul" --uri "$URL/api/jay-chat/health" --http-method POST \
    --update-headers "X-Health-Secret=$HEALTH_SECRET" --attempt-deadline 60s >/dev/null
else
  gcloud scheduler jobs create http rabbit-jay-chat-health --project "$PROJECT_ID" --location "$REGION" \
    --schedule "0 * * * *" --time-zone "Asia/Seoul" --uri "$URL/api/jay-chat/health" --http-method POST \
    --headers "X-Health-Secret=$HEALTH_SECRET" --attempt-deadline 60s >/dev/null
fi

echo
echo "✅ 배포 완료: $URL"
echo "⚠️  Google Cloud Console > OAuth 클라이언트의 Authorized redirect URI에 추가하세요:"
echo "    $URL/api/auth/callback/google"
