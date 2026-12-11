#!/usr/bin/env bash
# EvalStudio (AI Agent Evals — Holiday Giftshop) — create a Google Cloud project
# and link billing to it.
#
# Run this FIRST, before ./setup_codelab.sh. It leaves you with:
#   • a project that exists, is billing-linked, and is old enough to serve
#   • that project ID in ~/project_id.txt
#   • that project set as gcloud's active project
#
# Safe to re-run. A second run reuses the project recorded in ~/project_id.txt
# (or an active billed gdp-event-* workshop project) instead of creating another.
#
# It never prompts. Every failure exits non-zero with a fix to try.
[ -n "${BASH_VERSION:-}" ] || exec bash "$0" "$@"
set -euo pipefail

PROJECT_FILE="$HOME/project_id.txt"
PREFIX="eval-studio-"
CREATE_ATTEMPTS=3      # fresh random ID per attempt; IDs are globally unique
READY_TIMEOUT=120      # seconds to wait for a new project to be serveable
READY_INTERVAL=10      # seconds between readiness probes

say()  { printf '\n\033[1m%s\033[0m\n' "$1"; }
tick() { printf '  ✓ %s\n' "$1"; }
info() { printf '  · %s\n' "$1"; }
warn() { printf '  ! %s\n' "$1" >&2; }

die() {
    printf '\n\033[1m✗ %s\033[0m\n\n' "$1" >&2
    shift
    for line in "$@"; do printf '%s\n' "$line" >&2; done
    printf '\n' >&2
    exit 1
}

say "EvalStudio · project + billing"

# ── 0 · gcloud has to be here ────────────────────────────────────────────────
command -v gcloud >/dev/null 2>&1 || die \
    "gcloud not found." \
    "This script is written for Cloud Shell, where gcloud is preinstalled." \
    "On a laptop, install the Google Cloud SDK first:" \
    "  https://cloud.google.com/sdk/docs/install"

if [ -z "$(gcloud auth list --filter=status:ACTIVE --format='value(account)' 2>/dev/null)" ]; then
    die "No active gcloud account." \
        "Authenticate, then re-run this script:" \
        "  gcloud auth login"
fi

# ── 1 · inspect open billing accounts & reuse a ready project ────────────────
# Preference order before creating a brand-new project:
#   1. latest active, billing-linked gdp-event-* project (event-provisioned)
#   2. the project recorded in ~/project_id.txt (from a previous run)
#   3. the active gcloud config project, unless you have a GDP Credit billing
#      account that the old project is not using
BILLING_LIST="$(gcloud billing accounts list \
    --filter="open=true" \
    --format="value(displayName,name)" 2>/dev/null || true)"

# "[2026-12-08] GDP Credit: 1234" — newest first.
GDP_LINE="$(printf '%s\n' "$BILLING_LIST" \
    | grep -iE '^\[[0-9]{4}-[0-9]{2}-[0-9]{2}\][[:space:]]*GDP[[:space:]]+Credit:' \
    | sort -r | head -1 || true)"
GDP_ACCOUNT_ID=""
GDP_ACCOUNT_DISPLAY=""
if [ -n "$GDP_LINE" ]; then
    _gdp_name="${GDP_LINE##*$'\t'}"
    GDP_ACCOUNT_ID="${_gdp_name#billingAccounts/}"
    GDP_ACCOUNT_DISPLAY="${GDP_LINE%%$'\t'*}"
fi

project_billing_id() {
    local pid="$1" ba
    ba="$(gcloud billing projects describe "$pid" \
            --format='value(billingAccountName)' 2>/dev/null || true)"
    printf '%s' "${ba#billingAccounts/}"
}

billing_display_for_id() {
    local target="$1" line name id disp
    [ -n "$target" ] || return 0
    while IFS= read -r line; do
        [ -n "$line" ] || continue
        name="${line##*$'\t'}"
        id="${name#billingAccounts/}"
        disp="${line%%$'\t'*}"
        if [ "$id" = "$target" ]; then
            printf '%s' "$disp"
            return 0
        fi
    done <<< "$BILLING_LIST"
}

is_gdp_billing_id() {
    local target="$1" disp
    [ -n "$target" ] || return 1
    disp="$(billing_display_for_id "$target")"
    printf '%s\n' "$disp" | grep -qiE '^\[[0-9]{4}-[0-9]{2}-[0-9]{2}\][[:space:]]*GDP[[:space:]]+Credit:'
}

report_project_billing() {
    local pid="$1" ba_id ba_disp
    ba_id="$(project_billing_id "$pid")"
    ba_disp="$(billing_display_for_id "$ba_id")"
    if [ -n "$ba_disp" ]; then
        info "billing account: $ba_disp ($ba_id)"
        if printf '%s\n' "$ba_disp" | grep -qi 'free trial'; then
            warn "this project is linked to a Free Trial billing account."
            warn "New Google Cloud Free Trial accounts return HTTP 403 on Vertex AI Gemini until upgraded to a paid billing account (or switched to a workshop GDP Credit)."
        fi
    elif [ -n "$ba_id" ]; then
        info "billing account: $ba_id"
    fi
}

project_is_usable() {
    local pid="$1"
    gcloud projects describe "$pid" --format='value(projectId)' >/dev/null 2>&1 || return 1
    [ "$(gcloud billing projects describe "$pid" \
            --format='value(billingEnabled)' 2>/dev/null || true)" = "True" ] || return 1
    return 0
}

find_gdp_event_project() {
    local pid
    while IFS= read -r pid; do
        [ -n "$pid" ] || continue
        if [ "$(gcloud billing projects describe "$pid" \
                --format='value(billingEnabled)' 2>/dev/null || true)" = "True" ]; then
            printf '%s\n' "$pid"
            return 0
        fi
    done < <(gcloud projects list \
        --filter="projectId:gdp-event-* AND lifecycleState:ACTIVE" \
        --sort-by="~createTime" \
        --format="value(projectId)" 2>/dev/null || true)
    return 1
}

if EVENT_PROJECT="$(find_gdp_event_project)"; then
    printf '%s\n' "$EVENT_PROJECT" > "$PROJECT_FILE"
    gcloud config set project "$EVENT_PROJECT" >/dev/null 2>&1
    tick "using event project $EVENT_PROJECT (active, billing linked)"
    report_project_billing "$EVENT_PROJECT"
    tick "recorded in $PROJECT_FILE and set as the active gcloud project"
    say "Project ready: $EVENT_PROJECT"
    printf '  Next:  ./setup_codelab.sh\n\n'
    exit 0
fi

EXISTING=""
if [ -f "$PROJECT_FILE" ]; then
    EXISTING="$(tr -d '[:space:]' < "$PROJECT_FILE" || true)"
    if [ -n "$EXISTING" ]; then
        info "Found $PROJECT_FILE → $EXISTING"
        if project_is_usable "$EXISTING"; then
            gcloud config set project "$EXISTING" >/dev/null 2>&1
            tick "reusing $EXISTING (exists, billing linked)"
            report_project_billing "$EXISTING"
            if [ -n "$GDP_ACCOUNT_ID" ] && ! is_gdp_billing_id "$(project_billing_id "$EXISTING")"; then
                warn "you also have a GDP Credit billing account: $GDP_ACCOUNT_DISPLAY ($GDP_ACCOUNT_ID)"
                warn "to create a fresh project on your GDP Credit instead, run: rm -f ~/project_id.txt && ./setup_project.sh"
            fi
            say "Project ready: $EXISTING"
            printf '  Next:  ./setup_codelab.sh\n\n'
            exit 0
        fi
        warn "$EXISTING is missing or has no billing."
    fi
fi

CONFIG_PROJECT="$(gcloud config get-value project 2>/dev/null || true)"
if [ -n "$CONFIG_PROJECT" ] && [ "$CONFIG_PROJECT" != "(unset)" ] && [ "$CONFIG_PROJECT" != "$EXISTING" ]; then
    info "Found gcloud config project → $CONFIG_PROJECT"
    if project_is_usable "$CONFIG_PROJECT"; then
        CONFIG_BA_ID="$(project_billing_id "$CONFIG_PROJECT")"
        if [ -n "$GDP_ACCOUNT_ID" ] && ! is_gdp_billing_id "$CONFIG_BA_ID"; then
            info "$CONFIG_PROJECT is linked to a non-GDP billing account, and you have GDP Credit ($GDP_ACCOUNT_DISPLAY)"
            info "creating a fresh project on your GDP Credit instead of reusing $CONFIG_PROJECT"
        else
            printf '%s\n' "$CONFIG_PROJECT" > "$PROJECT_FILE"
            gcloud config set project "$CONFIG_PROJECT" >/dev/null 2>&1
            tick "reusing $CONFIG_PROJECT (exists, billing linked)"
            report_project_billing "$CONFIG_PROJECT"
            tick "recorded in $PROJECT_FILE"
            say "Project ready: $CONFIG_PROJECT"
            printf '  Next:  ./setup_codelab.sh\n\n'
            exit 0
        fi
    else
        warn "$CONFIG_PROJECT is missing or has no billing — creating a fresh project."
    fi
fi

# ── 2 · pick a billing account ───────────────────────────────────────────────
# Preference order:
#   1. newest "[YYYY-MM-DD] GDP Credit: ..." account, if you redeemed credits
#   2. an open paid billing account (avoiding "Free Trial" accounts when others exist)
say "1 · Billing account"

if [ -z "$BILLING_LIST" ]; then
    die "No open billing account on this Google account." \
        "This lab calls Gemini on Vertex AI and deploys GiftStudio to Cloud Run, which require a workshop credit or an eligible paid billing account." \
        "" \
        "If you were given a Google Cloud credit for this session, claim it" \
        "first — it takes about a minute and creates the GDP Credit billing" \
        "account for you. Then re-run:" \
        "" \
        "  ./setup_project.sh" \
        "" \
        "Working on your own? Link an upgraded paid Google Cloud billing" \
        "account (new Free Trial accounts return HTTP 403 on Vertex AI Gemini" \
        "until upgraded to a paid account):" \
        "  https://console.cloud.google.com/billing" \
        "" \
        "Already claimed one? Check that gcloud is signed in as the same" \
        "account you claimed it with:" \
        "  gcloud auth list"
fi

if [ -n "$GDP_LINE" ]; then
    ACCOUNT_LINE="$GDP_LINE"
    info "using the newest GDP Credit account"
else
    NON_TRIAL_LINE="$(printf '%s\n' "$BILLING_LIST" | grep -vi 'free trial' | head -1 || true)"
    if [ -n "$NON_TRIAL_LINE" ]; then
        ACCOUNT_LINE="$NON_TRIAL_LINE"
        info "no GDP Credit account found — using your open paid billing account"
    else
        ACCOUNT_LINE="$(printf '%s\n' "$BILLING_LIST" | head -1)"
        warn "only a Free Trial billing account was found."
        warn "New Google Cloud Free Trial accounts return HTTP 403 on Vertex AI Gemini."
        warn "Claim your workshop GDP Credit or upgrade to a paid billing account at https://console.cloud.google.com/billing."
    fi
fi

ACCOUNT_NAME="${ACCOUNT_LINE##*$'\t'}"
ACCOUNT_ID="${ACCOUNT_NAME#billingAccounts/}"
ACCOUNT_DISPLAY="${ACCOUNT_LINE%%$'\t'*}"

if [ -z "$ACCOUNT_ID" ]; then
    die "Could not read a billing account ID out of gcloud's output." \
        "Run this and link the project by hand:" \
        "  gcloud billing accounts list"
fi

tick "billing account: $ACCOUNT_DISPLAY ($ACCOUNT_ID)"

# ── 3 · create the project ───────────────────────────────────────────────────
say "2 · Project"

PROJECT_ID=""
CREATE_ERR=""
for _ in $(seq 1 "$CREATE_ATTEMPTS"); do
    CANDIDATE="${PREFIX}$(printf '%04d' $((RANDOM % 10000)))"
    info "creating $CANDIDATE"
    if CREATE_ERR="$(gcloud projects create "$CANDIDATE" \
            --name="Eval Studio" 2>&1)"; then
        PROJECT_ID="$CANDIDATE"
        break
    fi
    warn "$CANDIDATE was refused, trying another ID"
done

if [ -z "$PROJECT_ID" ]; then
    die "Could not create a project." \
        "gcloud said:" \
        "" \
        "$CREATE_ERR" \
        "" \
        "Usual causes: you are at your project quota, or your account is in" \
        "an organization that does not let you create projects." \
        "" \
        "Create one by hand instead — it takes a minute:" \
        "  1. https://console.cloud.google.com/projectcreate" \
        "  2. give it any name, note the PROJECT ID it assigns" \
        "  3. link billing:  Billing → Link a billing account" \
        "  4. tell this lab about it:" \
        "       echo YOUR_PROJECT_ID > ~/project_id.txt" \
        "       gcloud config set project YOUR_PROJECT_ID" \
        "  5. re-run ./setup_project.sh — it will pick that project up"
fi

tick "created $PROJECT_ID"

# ── 4 · link billing, record, and select ─────────────────────────────────────
if ! LINK_ERR="$(gcloud billing projects link "$PROJECT_ID" \
        --billing-account="$ACCOUNT_ID" 2>&1)"; then
    die "Created $PROJECT_ID but could not link billing to it." \
        "gcloud said:" \
        "" \
        "$LINK_ERR" \
        "" \
        "Link it in the console, then re-run this script (it will reuse the" \
        "project, not make another one):" \
        "  https://console.cloud.google.com/billing/linkedaccount?project=$PROJECT_ID"
fi
tick "billing linked"

printf '%s\n' "$PROJECT_ID" > "$PROJECT_FILE"
gcloud config set project "$PROJECT_ID" >/dev/null 2>&1
tick "recorded in $PROJECT_FILE and set as the active gcloud project"

# ── 5 · wait for the project to actually be allowed to serve ─────────────────
say "3 · Waiting for the project to come up"
info "a brand new project answers 403 for a minute or so — this is normal"

deadline=$(( SECONDS + READY_TIMEOUT ))
ready=0
while [ "$SECONDS" -lt "$deadline" ]; do
    if [ "$(gcloud billing projects describe "$PROJECT_ID" \
                --format='value(billingEnabled)' 2>/dev/null)" = "True" ] \
       && gcloud services list --enabled --project="$PROJECT_ID" \
                --limit=1 --format='value(config.name)' >/dev/null 2>&1; then
        ready=1
        break
    fi
    printf '  · not ready yet, retrying in %ss\n' "$READY_INTERVAL"
    sleep "$READY_INTERVAL"
done

if [ "$ready" -ne 1 ]; then
    die "$PROJECT_ID is created and billing-linked, but still not serving after ${READY_TIMEOUT}s." \
        "Nothing is broken — new projects sometimes take longer than this to" \
        "propagate. Wait a minute, then run:" \
        "" \
        "  ./setup_project.sh" \
        "" \
        "It will reuse $PROJECT_ID rather than create another project."
fi

tick "$PROJECT_ID is serving"

say "Project ready: $PROJECT_ID"
printf '  Next:  ./setup_codelab.sh\n\n'
