#!/bin/sh
# Checks the compression headers of a built frontend image.
# Usage: docker/test-image.sh [image]   (default: ghcr.io/dependencytrack/frontend:local)
set -eu

image=${1:-ghcr.io/dependencytrack/frontend:local}
port=${PORT:-18089}
failed=0

container=$(docker run -d --rm -p "127.0.0.1:${port}:8080" "$image")
trap 'docker stop "$container" >/dev/null' EXIT
for _ in $(seq 1 30); do
  curl -fs -o /dev/null "http://127.0.0.1:${port}/" && break
  sleep 1
done

asset=$(curl -fs "http://127.0.0.1:${port}/" | grep -o 'assets/index-[^"]*\.js' | head -n 1)

# expect <path> <header> <pattern>
expect() {
  value=$(curl -fs -o /dev/null -D - -H 'Accept-Encoding: gzip' \
    "http://127.0.0.1:${port}/$1" | tr -d '\r' | grep -i "^$2:" | cut -d' ' -f2- || true)
  if echo "$value" | grep -Eq "$3"; then
    echo "ok   /$1 $2: $value"
  else
    echo "FAIL /$1 $2: '$value', expected /$3/"
    failed=1
  fi
}

expect "$asset" Content-Encoding '^gzip$'
expect index.html Content-Encoding '^gzip$'
expect static/config.json Content-Encoding '^gzip$'

exit $failed
