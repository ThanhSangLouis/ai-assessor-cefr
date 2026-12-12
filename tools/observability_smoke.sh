#!/usr/bin/env bash
# SCRUM-210: proves that the log pipeline of docker-compose.observability.yml works, with the
# same images and the same config files the server runs: Loki starts with
# deploy/observability/loki.yml, Alloy with deploy/observability/alloy.alloy reads a container's
# log through the Docker socket, and a LogQL query on the compose service label finds the line
# the container printed. Run in CI (job `giam-sat`); locally it needs Docker and port 3100 free.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

net=aicefr-logs-smoke
names=(smoke-loki smoke-alloy smoke-writer)
cleanup() {
  docker rm -f "${names[@]}" >/dev/null 2>&1 || true
  docker network rm "$net" >/dev/null 2>&1 || true
}
trap cleanup EXIT
cleanup

# The tags come from the compose file, so this test always checks what is deployed.
image() { sed -n "s#^ *image: \($1:[^ ]*\)#\1#p" docker-compose.observability.yml | head -n 1; }
loki_image="$(image grafana/loki)"
alloy_image="$(image grafana/alloy)"
[[ -n "$loki_image" && -n "$alloy_image" ]] || { echo "no Loki or Alloy image in docker-compose.observability.yml" >&2; exit 1; }
echo "Loki: $loki_image, Alloy: $alloy_image"

docker network create "$net" >/dev/null
docker run -d --name smoke-loki --network "$net" --network-alias loki -p 127.0.0.1:3100:3100 \
  -v "$PWD/deploy/observability/loki.yml:/etc/loki/loki.yml:ro" \
  "$loki_image" -config.file=/etc/loki/loki.yml >/dev/null
docker run -d --name smoke-alloy --network "$net" \
  -v "$PWD/deploy/observability/alloy.alloy:/etc/alloy/config.alloy:ro" \
  -v /var/run/docker.sock:/var/run/docker.sock:ro \
  "$alloy_image" run --storage.path=/var/lib/alloy/data --disable-reporting /etc/alloy/config.alloy >/dev/null

echo "Waiting for Loki to be ready"
for _ in $(seq 60); do
  curl -fsS http://127.0.0.1:3100/ready >/dev/null 2>&1 && break
  sleep 2
done
curl -fsS http://127.0.0.1:3100/ready >/dev/null || { docker logs smoke-loki | tail -30; exit 1; }

# A container labelled like a compose service, printing one line every two seconds.
marker="aicefr-smoke-$(date +%s)-$RANDOM"
docker run -d --name smoke-writer --label com.docker.compose.service=smoke busybox:1.37 \
  sh -c "while true; do echo $marker; sleep 2; done" >/dev/null

# discovery.docker looks for new containers once a minute, so allow a few rounds.
echo "Looking for $marker in Loki under {service=\"smoke\"}"
for _ in $(seq 60); do
  found="$(curl -fsS -G http://127.0.0.1:3100/loki/api/v1/query_range \
    --data-urlencode 'query={service="smoke"}' --data-urlencode 'limit=5' || true)"
  if grep -q "$marker" <<<"$found"; then
    echo "OK: the line written by the container is in Loki, labelled service=smoke"
    exit 0
  fi
  sleep 3
done
echo "The line never reached Loki." >&2
docker logs smoke-alloy 2>&1 | tail -30 >&2
exit 1
