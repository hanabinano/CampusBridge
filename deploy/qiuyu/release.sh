#!/usr/bin/env bash
# Installed by the host administrator, never overwritten by a workflow.
# Stdin only: branch tip and three public GHCR image digests.
set -euo pipefail
umask 077
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin

fail() { echo "$1" >&2; exit 1; }
[[ $# == 0 && $EUID == 0 ]] || fail 'This is a no-argument host command.'
cd /opt/campusbridge-qiuyu
IFS= read -r -t 30 revision
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || fail 'Invalid revision'
components=(core-service frontend agent-service)
keys=(CORE_SERVICE_IMAGE FRONTEND_IMAGE AGENT_SERVICE_IMAGE)
images=()
for component in "${components[@]}"; do
    IFS= read -r -t 30 digest
    [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || fail 'Invalid image digest'
    images+=("ghcr.io/hanabinano/campusbridge-qiuyu-$component@$digest")
done
exec 9>state/release.lock
flock -w 30 9 || fail 'A release is already in progress.'
staging=$(mktemp -d "$PWD/state/.release.XXXXXXXX")
current="$PWD/state/current.env"
next="$staging/images.env"
marker=/var/www/campusbridge-qiuyu/.online
changed=false
was_online=false
[[ ! -f "$marker" ]] || was_online=true

compose() {
    local env_file="$1"
    shift
    docker compose --project-name campusbridge-qiuyu --project-directory "$PWD" \
        -f compose.yaml --env-file .env --env-file "$env_file" "$@"
}

apply_release() {
    compose "$1" up -d --no-build --pull never --wait --wait-timeout 240
}

check_services() {
    curl --fail --silent --show-error --max-time 12 http://127.0.0.1:18231/assistant |
        grep 'id="app"' >/dev/null &&
    curl --fail --silent --show-error --max-time 12 'http://127.0.0.1:18230/api/v1/content?size=1' |
        jq -e '.code == "SUCCESS"' >/dev/null &&
    curl --fail --silent --show-error --max-time 12 http://127.0.0.1:18232/api/agent/v1/health |
        jq -e '.code == "SUCCESS" and (.data | .status == "UP" and .postgres and .pgvector and .businessService)' >/dev/null
}

check_gateway() {
    local url=https://campusbridge.qiuyu.online
    local -a opts=(--fail --silent --show-error --max-time 15 --retry 2 --retry-delay 2 "$@")
    curl "${opts[@]}" "$url/assistant" | grep 'id="app"' >/dev/null &&
    curl "${opts[@]}" "$url/api/v1/content?size=1" | jq -e '.code == "SUCCESS"' >/dev/null &&
    curl "${opts[@]}" "$url/api/agent/v1/health" |
        jq -e '.data | .status == "UP" and .postgres and .pgvector and .businessService' >/dev/null
}

cleanup() {
    local status=$?
    trap - EXIT INT TERM HUP
    set +e
    if [[ "$changed" == true ]]; then
        status=1
        echo 'Deployment failed. Restoring the previous application images.' >&2
        if [[ "$was_online" == false ]]; then rm -f -- "$marker"; fi
        if [[ -s "$current" ]]; then
            if apply_release "$current" && check_services; then
                echo 'Previous services healthy. Database snapshots retained.'
            else
                echo 'Rollback needs operator attention. Data was not reset.' >&2
            fi
        else
            echo 'No previous release. The first deployment is still offline.' >&2
        fi
    fi
    if [[ -n "${backup:-}" && "$backup" == "$PWD"/backups/.pending.* ]]; then rm -rf -- "$backup"; fi
    rm -rf -- "$staging"
    exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

# Read only the public fork. No GitHub credentials are sent to the host.
tip=$(timeout 30 env GIT_TERMINAL_PROMPT=0 GIT_CONFIG_GLOBAL=/dev/null git -c credential.helper= \
    ls-remote --exit-code https://github.com/hanabinano/CampusBridge.git refs/heads/feat/web-agent)
[[ "${tip%%[[:space:]]*}" == "$revision" ]] || fail 'Only the current release branch tip is allowed'
export DOCKER_CONFIG="$staging/docker"
mkdir -m 700 "$DOCKER_CONFIG"
printf 'RELEASE_SHA=%s\n' "$revision" >"$next"
for i in "${!images[@]}"; do
    image=${images[i]}
    docker pull --quiet "$image" >/dev/null
    source_repo=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.source"}}' "$image")
    built_from=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
    [[ "$source_repo" == https://github.com/hanabinano/CampusBridge && "$built_from" == "$revision" ]] ||
        fail 'Repository or revision label mismatch'
    printf '%s=%s\n' "${keys[i]}" "$image" >>"$next"
done
compose "$next" config --quiet
if [[ -s "$current" ]]; then
    echo 'Backing up the two isolated databases before migration.'
    backup=$(mktemp -d "$PWD/backups/.pending.XXXXXXXX")
    # The database credentials are expanded only by the shell inside MySQL.
    compose "$current" exec -T mysql sh -e <<'MYSQL_DUMP' | gzip -c > "$backup/mysql.sql.gz"
MYSQL_PWD="$MYSQL_PASSWORD" mysqldump -u "$MYSQL_USER" --no-tablespaces \
    --single-transaction --skip-lock-tables --skip-masking-policies --set-gtid-purged=OFF "$MYSQL_DATABASE"
MYSQL_DUMP
    gzip -t "$backup/mysql.sql.gz"
    gzip -cd "$backup/mysql.sql.gz" | grep -F -- '-- Dump completed' >/dev/null
    compose "$current" exec -T agent-postgres pg_dump -U campusbridge -Fc campusbridge_agent </dev/null > "$backup/agent.dump"
    compose "$current" exec -T agent-postgres pg_restore --list < "$backup/agent.dump" > /dev/null
    cp "$current" "$backup/images.env"
    mv -T "$backup" "backups/$(date -u +%Y%m%dT%H%M%S%NZ)-${revision:0:12}"
fi

echo "Starting checked images for $revision"
changed=true
apply_release "$next"
check_services
if [[ "$was_online" == false ]]; then
    # A fresh installation starts empty. Importing fixtures is a separate operator action.
    install -m 0644 /dev/null "$marker"
fi
check_gateway --resolve campusbridge.qiuyu.online:443:127.0.0.1
check_gateway
if [[ -s "$current" ]]; then cp "$current" state/previous.env; fi
mv -f "$next" "$current"
changed=false
# Only prune completed snapshots for this Compose project.
mapfile -t snapshots < <(find backups -mindepth 1 -maxdepth 1 -type d -name '20*T*Z-*' -print | sort -r)
for old in "${snapshots[@]:5}"; do
    [[ "$old" =~ ^backups/[0-9]{8}T[0-9]{6}([0-9]{9})?Z-[0-9a-f]{12}$ ]] && rm -rf -- "$old"
done
echo "Deployed and verified $revision"
