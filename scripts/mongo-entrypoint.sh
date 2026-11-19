#!/usr/bin/env bash
set -eu

key="${MONGO_REPLICA_KEY:-}"
if [ "${#key}" -lt 64 ] || [ "${#key}" -gt 1024 ]; then
  echo 'MONGO_REPLICA_KEY deve ter entre 64 e 1024 caracteres base64.' >&2
  exit 1
fi
case "$key" in
  *[!A-Za-z0-9+/=]*)
    echo 'MONGO_REPLICA_KEY deve conter apenas caracteres base64.' >&2
    exit 1
    ;;
esac

umask 077
printf '%s' "$key" > /run/mongo-key/keyfile
chown mongodb:mongodb /run/mongo-key/keyfile
chmod 400 /run/mongo-key/keyfile
unset key MONGO_REPLICA_KEY

exec /usr/local/bin/docker-entrypoint.sh "$@"
