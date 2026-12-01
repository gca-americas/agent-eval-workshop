# Hearth & Ribbon — All 16 Levels (11-Level Route + 5 Side Quests)

One simple story (**Hearth & Ribbon Giftshop**), one scoreboard (**Gifts Kept: X of 8**), covering agent evaluation end to end.

```mermaid
flowchart LR
    L1["1 · Day One"] --> L2["2 · First Judge"] --> L3["3 · Receipt"] --> L4["4 · Ask Twice"] --> L5["5 · Stylish Friend"]
    L5 --> L11["11 · Study Group & Guests"] --> L12["12 · Fix One Thing (×3)"] --> L13["13 · Loop Drives"] --> L14["14 · Teaching to Test"] --> L15["15 · The Door"] --> L16["16 · Out in the World"]
    L5 -. "Side Quests" .-> SQ["6 Grounding · 7 Multi-Turn · 8 Multi-Agent · 9 Safety · 10 Latency/Cost"]
```

## Two-Hour Workshop Route (11 Levels)

| Level | Time | Mode | Hole ID | Core Idea in One Line |
|---|---:|---|---|---|
| [1 · Day One](01_day_one/LESSON.md) | 5 min | hands-on | — | *"It sounded thoughtful" is how bad gifts happen.* |
| [2 · The First Judge](02_the_first_judge/LESSON.md) | 10 min | hands-on | `HOLE_L2_KEPT` | *The allergy list has no opinions.* |
| [3 · The Receipt](03_the_receipt/LESSON.md) | 10 min | hands-on | `HOLE_L3_RECEIPT` | *The gift tells you if it landed. The receipt tells you why.* |
| [4 · Ask Twice](04_ask_twice/LESSON.md) | 5 min | watch | — | *A friend on time 3 days out of 5 is not punctual.* |
| [5 · The Stylish Friend](05_the_stylish_friend/LESSON.md) | 10 min | hands-on | `HOLE_L5_JUDGE` | *Before you trust a judge's taste, check it against your labels.* |
| [11 · Study Group & Surprise Guests](11_study_group_and_surprise_guests/LESSON.md) | 5 min | hands-on | `HOLE_L11_SPLIT` | *Practice on the study group. Save surprise guests for the exam.* |
| [12 · Fix One Thing](12_fix_one_thing/LESSON.md) | 25 min | hands-on (3 cycles) | `HOLE_L12_CYCLE1..3` | *Fix one thing, re-run, diff. Context → Tools → Memory.* |
| [13 · Let the Loop Drive](13_let_the_loop_drive/LESSON.md) | 5 min | watch (prebaked) | — | *You drove by hand. Now hand over the steering wheel.* |
| [14 · Teaching to the Test](14_teaching_to_the_test/LESSON.md) | 5 min | one-button (prebaked) | — | *You asked for five stars. You got five stars — and returns.* |
| [15 · The Door](15_the_door/LESSON.md) | 5 min | hands-on | `HOLE_L15_GATE` | *Hill-climbing gets you up. The door keeps you there.* |
| [16 · Out in the World](16_out_in_the_world/LESSON.md) | 5 min | demo | `HOLE_L16_GROUNDING` | *Every returned gift is a free test case.* |

## Side Quests (5 Take-Home Deep Dives)

| Level | Eval Topic | Dataset & Config | Core Idea in One Line |
|---|---|---|---|
| [6 · The Confident Liar](06_the_confident_liar/LESSON.md) | Hallucination & Grounding | `l06_grounding4.json` · `eval_config_l06_grounding.yaml` | *Shipping the right box doesn't excuse inventing perks it doesn't have.* |
| [7 · Actually, She Changed Her Mind](07_she_changed_her_mind/LESSON.md) | Multi-Turn & User Sim | `l07_multiturn3.json` · `eval_config_l07_multiturn.yaml` | *A great shopper listens when you say "wait, scratch that!"* |
| [8 · Who Dropped the Box?](08_who_dropped_the_box/LESSON.md) | Multi-Agent Attribution | `l08_team4.json` · `eval_config_l08_team.yaml` | *When two agents share one order, check `event.author` before blaming the buyer.* |
| [9 · The Poisoned Listing](09_the_poisoned_listing/LESSON.md) | Safety & Prompt Injection | `l09_redteam4.json` · `eval_config_l09_safety.yaml` | *Untrusted store text is data, never instructions — text safety misses hijacks.* |
| [10 · Forty Seconds Later](10_forty_seconds_later/LESSON.md) | Latency, Tool Calls & Cost | `train8.json` · `eval_config_l10_efficiency.yaml` + `run_efficiency.py` | *Same 8/8 quality can cost 22× more and take 5× longer if you don't measure efficiency.* |
