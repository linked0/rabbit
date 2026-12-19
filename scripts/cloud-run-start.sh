#!/bin/sh
# Cloud Run 컨테이너의 시작점 (2026-12-19, alice plan-rabbit-cloud-chat-via-local-llm S3).
#
# OPEN_MODEL_REMOTE=1 이고 TS_AUTHKEY 가 있을 때만 Tailscale 을 사용자 공간 모드로 띄운다 (Cloud Run 에는 TUN 장치가 없다).
# 그러면 이 컨테이너가 tailnet 의 임시(ephemeral) 노드가 되고, 루프백의 HTTP 프록시(localhost:1055)로만 tailnet 에
# 닿는다. 그 프록시는 jayi 로 가는 요청만 쓴다(lib/proxy-fetch.ts) — 사이트의 다른 바깥 요청은 그대로 나간다.
#
# 사이트는 Tailscale 을 기다리지 않는다. 붙지 못하면 jayi 가 꺼진 것으로 보이고, Jay Chat 은 Claude 가 답한다.
# 둘 중 하나라도 없으면 예전과 똑같이 Next 만 뜬다.
set -u
SOCK=/var/run/tailscale/tailscaled.sock
if [ "${OPEN_MODEL_REMOTE:-}" = "1" ] && [ -n "${TS_AUTHKEY:-}" ]; then
  # --state=mem: 디스크에 노드 키를 남기지 않는다. --no-logs-no-support: 로그를 Tailscale 로 올리지 않는다.
  tailscaled --tun=userspace-networking --state=mem: --socket="$SOCK" --no-logs-no-support \
    --outbound-http-proxy-listen=localhost:1055 2>&1 | sed -u 's/^/tailscaled: /' &
  (
    if timeout 30 tailscale --socket="$SOCK" up --auth-key="$TS_AUTHKEY" --hostname="rabbit-prod-${K_REVISION:-local}"; then
      echo "tailscale: up as rabbit-prod-${K_REVISION:-local}"
    else
      echo "tailscale: could not join the tailnet, so jayi stays off and Claude answers"
    fi
  ) &
fi
exec node server.js
