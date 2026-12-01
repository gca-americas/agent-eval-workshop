# Level 8 · Who Dropped the Box? *(Side Quest)*

> **Big idea:** *When two agents share one order, check the `author` badge on every trace event before blaming the buyer.*

## The Disaster

We split Hearth & Ribbon into a two-agent ADK `SequentialAgent` team:
1. **`profile_scout`** reads the address book and hands off `{recipient_brief}`.
2. **`gift_buyer`** searches the catalog, checks details, and calls `place_order`.

In `team_broken`, `profile_scout` only passes the friend's **likes** and drops their **deal-breakers and past gifts**. `gift_buyer` looks guilty because it placed the bad order — until `handoff.py` checks each event's `author` field and points straight at `BLAME: profile_scout`!

```mermaid
flowchart LR
    S["profile_scout (drops allergies & past gifts)"] -->|"{recipient_brief}"| B["gift_buyer (orders blind)"]
    B --> X["Box Returned!"]
    X --> G["handoff.py reads event.author -> BLAME: profile_scout"]
```

## Why Multi-Agent Attribution Matters

- Outcome-only eval (`kept`) tells you **the team failed**, not **which agent broke the handoff**.
- Every ADK trace event carries `author` (`profile_scout` vs `gift_buyer`), so a short trajectory grader can isolate the exact sub-agent to fix.

## Run It Yourself

```bash
# 1. Broken handoff (profile_scout drops deal-breakers & past gifts):
scripts/run_variant.sh team_broken gemini-3.5-flash-lite \
  tests/eval/datasets/l08_team4.json tests/eval/eval_config_l08_team.yaml

# 2. Fixed handoff (profile_scout checks & forwards full brief):
scripts/run_variant.sh team_fixed gemini-3.5-flash-lite \
  tests/eval/datasets/l08_team4.json tests/eval/eval_config_l08_team.yaml
```

## Measured Scoreboard (`l08_team4.json`, `gemini-3.5-flash-lite`)

| Team Variant | `kept` | `handoff` (Attribution) | Blame / Diagnosis | Gate |
|---|---:|---:|---|---|
| `team_broken` | **3 / 4 (0.75)** | **0.00** | `BLAME: profile_scout` (skipped `get_gift_history`, dropped deal-breakers) | ❌ FAIL |
| `team_fixed` | **4 / 4 (1.00)** | **1.00** | Clean handoff `profile_scout` → `gift_buyer` | ✅ PASS |
