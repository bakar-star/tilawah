#!/usr/bin/env bash
# Safely push the local Tilawah repository to GitHub without storing credentials in .git/config.
#
# Usage:
#   export GITHUB_TOKEN="ghp_... or github_pat_..."
#   export GITHUB_REPO="your-username/tilawah"   # or https://github.com/your-username/tilawah.git
#   export GITHUB_PRIVATE="true"                 # optional: "true" (default) or "false" when creating a new repo
#   bash scripts/push-to-github.sh

set -euo pipefail

if [[ -z "${GITHUB_TOKEN:-}" ]]; then
  echo "Error: GITHUB_TOKEN is not set." >&2
  echo "Create a Personal Access Token with repository write access and export GITHUB_TOKEN." >&2
  exit 1
fi

if [[ -z "${GITHUB_REPO:-}" ]]; then
  echo "Error: GITHUB_REPO is not set (expected 'owner/repo' or a https://github.com/owner/repo.git URL)." >&2
  exit 1
fi

# Normalize owner/repo from either "owner/repo" or "https://github.com/owner/repo(.git)"
SLUG="${GITHUB_REPO#https://github.com/}"
SLUG="${SLUG#http://github.com/}"
SLUG="${SLUG#git@github.com:}"
SLUG="${SLUG%.git}"
SLUG="${SLUG#/}"
SLUG="${SLUG%/}"

if [[ ! "$SLUG" =~ ^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$ ]]; then
  echo "Error: Could not parse owner/repo from GITHUB_REPO='$GITHUB_REPO'." >&2
  exit 1
fi

OWNER="${SLUG%%/*}"
REPO_NAME="${SLUG##*/}"
REMOTE_URL="https://github.com/${SLUG}.git"
IS_PRIVATE="${GITHUB_PRIVATE:-true}"
if [[ "$IS_PRIVATE" != "false" ]]; then
  IS_PRIVATE="true"
fi

# Verify token & check whether the repository already exists
STATUS=$(curl -sS -o /tmp/gh_repo_check.json -w "%{http_code}" \
  -H "Authorization: Bearer ${GITHUB_TOKEN}" \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  "https://api.github.com/repos/${SLUG}")

if [[ "$STATUS" == "404" ]]; then
  echo "Repository ${SLUG} not found — attempting to create it (private=${IS_PRIVATE})..."
  AUTH_LOGIN=$(curl -sS \
    -H "Authorization: Bearer ${GITHUB_TOKEN}" \
    -H "Accept: application/vnd.github+json" \
    "https://api.github.com/user" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.login||'');")

  if [[ "${AUTH_LOGIN,,}" == "${OWNER,,}" ]]; then
    CREATE_URL="https://api.github.com/user/repos"
  else
    CREATE_URL="https://api.github.com/orgs/${OWNER}/repos"
  fi

  PAYLOAD=$(node -e "console.log(JSON.stringify({name: process.argv[1], description: 'Tilawah (تلاوة) — Offline-first Quran reading, memorization & Salah recitation companion', private: process.argv[2] === 'true'}))" "$REPO_NAME" "$IS_PRIVATE")
  CREATE_STATUS=$(curl -sS -o /tmp/gh_repo_create.json -w "%{http_code}" \
    -X POST \
    -H "Authorization: Bearer ${GITHUB_TOKEN}" \
    -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" \
    -d "$PAYLOAD" \
    "$CREATE_URL")

  if [[ "$CREATE_STATUS" != "201" ]]; then
    echo "Error: Failed to create ${SLUG} (HTTP ${CREATE_STATUS})." >&2
    node -e "try{const d=JSON.parse(require('fs').readFileSync('/tmp/gh_repo_create.json','utf8')); console.error(d.message||'');}catch{}" >&2
    rm -f /tmp/gh_repo_check.json /tmp/gh_repo_create.json
    exit 1
  fi
  echo "Created https://github.com/${SLUG}"
elif [[ "$STATUS" != "200" ]]; then
  echo "Error: GitHub API returned HTTP ${STATUS} when checking ${SLUG}." >&2
  node -e "try{const d=JSON.parse(require('fs').readFileSync('/tmp/gh_repo_check.json','utf8')); console.error(d.message||'');}catch{}" >&2
  rm -f /tmp/gh_repo_check.json
  exit 1
fi
rm -f /tmp/gh_repo_check.json /tmp/gh_repo_create.json

# Configure clean remote URL (no embedded token)
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REMOTE_URL"
else
  git remote add origin "$REMOTE_URL"
fi

# Use a temporary GIT_ASKPASS helper so GITHUB_TOKEN is never written to .git/config
ASKPASS_SCRIPT="$(mktemp)"
trap 'rm -f "$ASKPASS_SCRIPT"' EXIT
cat > "$ASKPASS_SCRIPT" <<'EOF'
#!/usr/bin/env sh
case "$1" in
  *Username*) printf '%s\n' "x-access-token" ;;
  *) printf '%s\n' "$GITHUB_TOKEN" ;;
esac
EOF
chmod 700 "$ASKPASS_SCRIPT"

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
echo "Pushing branch '${BRANCH}' to ${REMOTE_URL}..."
GIT_TERMINAL_PROMPT=0 GIT_ASKPASS="$ASKPASS_SCRIPT" git push -u origin "${BRANCH}"
echo "Done: https://github.com/${SLUG}"
