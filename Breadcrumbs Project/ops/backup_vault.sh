#!/usr/bin/env bash
# ==============================================================================
# Breadcrumbs Enterprise: Automated Encrypted Factory Vault & Ledger Backup
# ==============================================================================
# Performs atomic, zero-downtime hot backups of:
#   1. Off-chain Factory Private Vault (SQLite online backup API or pg_dump)
#   2. On-chain Persistent Consortium Block & World-State Store (ledger.db)
# Generates SHA-256 integrity manifests, encrypts archives with AES-256-CBC
# (PBKDF2-HMAC-SHA256, 210,000 iterations), enforces 30-day daily + 12-month
# monthly retention, and optionally pushes to offsite S3-compatible storage.
#
# Modes:
#   ./ops/backup_vault.sh                             # Run one backup now
#   ./ops/backup_vault.sh --daemon                    # Continuous sidecar loop
#   ./ops/backup_vault.sh --verify <archive.tar.gz.enc> # Verify encrypted archive
# ==============================================================================
set -euo pipefail

VAULT_DB_PATH="${VAULT_DB_PATH:-/var/lib/breadcrumbs/vault/breadcrumbs.db}"
LEDGER_DB_PATH="${LEDGER_DB_PATH:-/var/lib/breadcrumbs/ledger/ledger.db}"
DATABASE_URL="${BREADCRUMBS_DATABASE_URL:-}"
BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/breadcrumbs}"
DAILY_RETENTION="${BACKUP_DAILY_RETENTION:-30}"
MONTHLY_RETENTION="${BACKUP_MONTHLY_RETENTION:-12}"
INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"
OFFSITE_S3_URI="${BACKUP_OFFSITE_S3_URI:-}"
SITE_ID="${SITE_IDENTIFIER:-ug-depz-gunze-01}"

log() {
  printf '[%s] [vault-backup:%s] %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "${SITE_ID}" "$*"
}

require_passphrase() {
  if [[ -z "${BACKUP_PASSPHRASE:-}" ]]; then
    log "ERROR: BACKUP_PASSPHRASE environment variable must be set and non-empty." >&2
    exit 1
  fi
}

sqlite_hot_backup() {
  local src_path="$1"
  local dst_path="$2"
  python3 - "${src_path}" "${dst_path}" <<'PY'
import sqlite3
import sys

src_file, dst_file = sys.argv[1], sys.argv[2]
src = sqlite3.connect(f"file:{src_file}?mode=ro", uri=True, timeout=30.0)
dst = sqlite3.connect(dst_file)
with dst:
    src.backup(dst, pages=256, sleep=0.05)
dst.close()
src.close()
PY
}

verify_archive() {
  local archive_path="$1"
  require_passphrase
  if [[ ! -f "${archive_path}" ]]; then
    log "ERROR: Archive not found: ${archive_path}" >&2
    exit 1
  fi

  local workdir
  workdir="$(mktemp -d)"
  trap 'rm -rf "${workdir:-}"' EXIT

  log "Decrypting and verifying archive ${archive_path} ..."
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 210000 \
    -pass env:BACKUP_PASSPHRASE \
    -in "${archive_path}" | tar -xzf - -C "${workdir}"

  (cd "${workdir}" && sha256sum -c SHA256SUMS >/dev/null)
  log "SHA-256 manifest check passed."

  python3 - "${workdir}" <<'PY'
import os
import sqlite3
import sys

workdir = sys.argv[1]
checked = 0
for fname in ("vault.sqlite3", "ledger.sqlite3"):
    fpath = os.path.join(workdir, fname)
    if os.path.isfile(fpath):
        conn = sqlite3.connect(fpath)
        res = conn.execute("PRAGMA integrity_check;").fetchone()[0]
        conn.close()
        if res != "ok":
            raise SystemExit(f"SQLite integrity check failed for {fname}: {res}")
        checked += 1
print(f"[ok] Verified SQLite PRAGMA integrity_check on {checked} database snapshot(s).")
PY
  rm -rf "${workdir}"
  trap - EXIT
  log "Backup verification succeeded for ${archive_path}."
}

run_single_backup() {
  require_passphrase
  mkdir -p "${BACKUP_ROOT}/daily" "${BACKUP_ROOT}/monthly"

  local ts day_of_month archive_base stage_dir out_daily
  ts="$(date -u '+%Y%m%dT%H%M%SZ')"
  day_of_month="$(date -u '+%d')"
  archive_base="breadcrumbs-${SITE_ID}-${ts}.tar.gz.enc"
  out_daily="${BACKUP_ROOT}/daily/${archive_base}"
  stage_dir="$(mktemp -d)"

  local captured=0

  # 1. Snapshot Off-Chain Factory Private Vault (PostgreSQL or SQLite)
  if [[ "${DATABASE_URL}" == postgresql* ]]; then
    if command -v pg_dump >/dev/null 2>&1; then
      local pg_clean_url="${DATABASE_URL/+psycopg/}"
      pg_clean_url="${pg_clean_url/+asyncpg/}"
      pg_dump --format=custom --file="${stage_dir}/vault.pgdump" "${pg_clean_url}"
      captured=$((captured + 1))
      log "Captured PostgreSQL vault dump."
    else
      log "ERROR: PostgreSQL DATABASE_URL configured but pg_dump is not installed." >&2
      rm -rf "${stage_dir}"
      exit 1
    fi
  elif [[ -f "${VAULT_DB_PATH}" ]]; then
    sqlite_hot_backup "${VAULT_DB_PATH}" "${stage_dir}/vault.sqlite3"
    captured=$((captured + 1))
    log "Captured online SQLite snapshot of Factory Vault (${VAULT_DB_PATH})."
  else
    log "WARN: Vault DB file not yet present at ${VAULT_DB_PATH}; skipping vault file."
  fi

  # 2. Snapshot On-Chain Persistent Block & World-State Store
  if [[ -f "${LEDGER_DB_PATH}" ]]; then
    sqlite_hot_backup "${LEDGER_DB_PATH}" "${stage_dir}/ledger.sqlite3"
    captured=$((captured + 1))
    log "Captured online SQLite snapshot of Persistent Ledger (${LEDGER_DB_PATH})."
  else
    log "WARN: Ledger DB file not yet present at ${LEDGER_DB_PATH}; skipping ledger file."
  fi

  if [[ "${captured}" -eq 0 ]]; then
    log "WARN: Neither vault nor ledger DB exists yet (service may still be seeding). Skipping cycle."
    rm -rf "${stage_dir}"
    return 0
  fi

  # 3. Write metadata & SHA-256 manifest
  cat > "${stage_dir}/backup_manifest.json" <<EOF
{
  "site_identifier": "${SITE_ID}",
  "timestamp_utc": "${ts}",
  "encryption": "AES-256-CBC-PBKDF2-SHA256-210000",
  "captured_stores": ${captured}
}
EOF

  (
    cd "${stage_dir}"
    sha256sum ./* > SHA256SUMS
  )

  # 4. Compress & encrypt with AES-256-CBC PBKDF2
  tar -czf - -C "${stage_dir}" . | openssl enc -aes-256-cbc -pbkdf2 -iter 210000 -salt \
    -pass env:BACKUP_PASSPHRASE \
    -out "${out_daily}"
  chmod 600 "${out_daily}"
  sha256sum "${out_daily}" > "${out_daily}.sha256"
  rm -rf "${stage_dir}"

  log "Encrypted archive written: ${out_daily} ($(wc -c < "${out_daily}" | tr -d ' ') bytes)"

  # 5. Promote to monthly archive on the 1st of the month (or if monthly folder is empty)
  if [[ "${day_of_month}" == "01" ]] || [[ -z "$(ls -A "${BACKUP_ROOT}/monthly" 2>/dev/null)" ]]; then
    cp -p "${out_daily}" "${BACKUP_ROOT}/monthly/${archive_base}"
    cp -p "${out_daily}.sha256" "${BACKUP_ROOT}/monthly/${archive_base}.sha256"
    log "Promoted snapshot to monthly seal archive (${BACKUP_ROOT}/monthly/${archive_base})."
  fi

  # 6. Prune expired local daily & monthly archives (keep newest N archives)
  python3 - "${BACKUP_ROOT}/daily" "${DAILY_RETENTION}" "${BACKUP_ROOT}/monthly" "${MONTHLY_RETENTION}" <<'PY'
import glob
import os
import sys

def prune(folder: str, keep: int) -> None:
    archives = sorted(glob.glob(os.path.join(folder, "*.tar.gz.enc")))
    if keep > 0 and len(archives) > keep:
        for old in archives[:-keep]:
            for path in (old, old + ".sha256"):
                if os.path.exists(path):
                    os.remove(path)

prune(sys.argv[1], int(sys.argv[2]))
prune(sys.argv[3], int(sys.argv[4]))
PY

  # 7. Optional offsite encrypted upload (S3 / MinIO / Sovereign Cloud Object Storage)
  if [[ -n "${OFFSITE_S3_URI}" ]]; then
    if command -v aws >/dev/null 2>&1; then
      aws s3 cp "${out_daily}" "${OFFSITE_S3_URI%/}/daily/${archive_base}" --only-show-errors
      aws s3 cp "${out_daily}.sha256" "${OFFSITE_S3_URI%/}/daily/${archive_base}.sha256" --only-show-errors
      log "Uploaded encrypted archive to ${OFFSITE_S3_URI%/}/daily/${archive_base}"
    elif command -v rclone >/dev/null 2>&1; then
      rclone copy "${out_daily}" "${OFFSITE_S3_URI%/}/daily/"
      rclone copy "${out_daily}.sha256" "${OFFSITE_S3_URI%/}/daily/"
      log "Synced encrypted archive via rclone to ${OFFSITE_S3_URI%/}/daily/"
    else
      log "WARN: BACKUP_OFFSITE_S3_URI set (${OFFSITE_S3_URI}), but neither aws nor rclone CLI found."
    fi
  fi
}

case "${1:-}" in
  --verify)
    verify_archive "${2:-}"
    ;;
  --daemon)
    log "Starting automated backup daemon (interval=${INTERVAL_SECONDS}s, daily_keep=${DAILY_RETENTION}, monthly_keep=${MONTHLY_RETENTION})"
    trap 'log "Received shutdown signal; exiting."; exit 0' SIGTERM SIGINT
    # Allow initial ledger seed ceremony to finish before first snapshot
    sleep 15 &
    wait $! || true
    while true; do
      run_single_backup || log "WARN: Backup cycle encountered an error; will retry next interval."
      sleep "${INTERVAL_SECONDS}" &
      wait $! || true
    done
    ;;
  *)
    run_single_backup
    ;;
esac
