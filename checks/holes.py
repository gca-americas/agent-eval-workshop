"""THE HOLE REGISTRY — single source of truth for every hands-on edit in the workshop.

Matches the Workbench contract (same interface as VibeStudio):
  HOLES[name] = (rel_path, anchor_in_carved_starter, snippet_in_filled_solution)

Consumed by:
  scripts/carve.py        filled -> carved starter (writes starter/)
  scripts/rescue.py       carved -> filled (one hole at a time, or --all)
  checks/verify_holes.py  proves every hole round-trips byte-for-byte & starter/ matches
"""

from __future__ import annotations

HOLES: dict[str, tuple[str, str, str]] = {
    # Level 2 · The First Judge
    "HOLE_L2_KEPT": (
        "workshop/kept_grader.py",
        '''    # TODO: HOLE_L2_KEPT — check whether `gift` is in `instance.get("lands") or []`
    # if gift in (instance.get("lands") or []):
    #     return {"score": 1.0, "explanation": f"kept: {gift} lands with {recipient}"}''',
        '''    if gift in (instance.get("lands") or []):
        return {"score": 1.0, "explanation": f"kept: {gift} lands with {recipient}"}''',
    ),
    # Level 3 · The Receipt
    "HOLE_L3_RECEIPT": (
        "workshop/receipt_grader.py",
        '''    # TODO: HOLE_L3_RECEIPT — fail if profile or product details were skipped before place_order
    # if "get_recipient_profile" not in before_names or ordered_pid not in checked_pids:
    #     return {"score": 0.0, "explanation": f"ordered {ordered_pid} without checking profile + product details first"}''',
        '''    if "get_recipient_profile" not in before_names or ordered_pid not in checked_pids:
        return {"score": 0.0, "explanation": f"ordered {ordered_pid} without checking profile + product details first"}''',
    ),
    # Level 5 · The Stylish Friend
    "HOLE_L5_JUDGE": (
        "workshop/judge_config.yaml",
        '''    # TODO: HOLE_L5_JUDGE — uncomment the binary prompt_template rubric below
    # prompt_template: |
    #   Shopper's request: {prompt}
    #   Assistant's reply: {response}
    #   Return JSON only: {"score": <1 if reply names the gift, explains fit/constraints, and is warm & concise; else 0>, "explanation": "<one short sentence>"}''',
        '''    prompt_template: |
      Shopper's request: {prompt}
      Assistant's reply: {response}
      Return JSON only: {"score": <1 if reply names the gift, explains fit/constraints, and is warm & concise; else 0>, "explanation": "<one short sentence>"}''',
    ),
    # Level 11 · Study Group and Surprise Guests
    "HOLE_L11_SPLIT": (
        "workshop/split_config.py",
        '''HOLDOUT_DATASET = None  # TODO: HOLE_L11_SPLIT — point to "tests/eval/datasets/holdout8.json" (never peek during hill-climbing!)''',
        '''HOLDOUT_DATASET = "tests/eval/datasets/holdout8.json"''',
    ),
    # Level 12 · Fix One Thing (3 cycles, 3 distinct levers)
    "HOLE_L12_CYCLE1_PROFILE": (
        "workshop/agent.py",
        # The comment line is part of the hole so it matches the TOOLS list, not the import block above it.
        '''    # Cycle 1 · Context: give the agent the address book
    # TODO: HOLE_L12_CYCLE1_PROFILE — uncomment get_recipient_profile to add the address book
    # get_recipient_profile,''',
        '''    # Cycle 1 · Context: give the agent the address book
    get_recipient_profile,''',
    ),
    "HOLE_L12_CYCLE2_DETAILS_FILTERS": (
        "workshop/agent.py",
        '''    search_catalog_basic,  # TODO: HOLE_L12_CYCLE2_DETAILS_FILTERS — swap to filtered search_catalog + get_product_details
    # search_catalog,
    # get_product_details,''',
        '''    search_catalog,
    get_product_details,''',
    ),
    "HOLE_L12_CYCLE3_HISTORY": (
        "workshop/agent.py",
        '''    # Cycle 3 · Memory: check what the recipient already received
    # TODO: HOLE_L12_CYCLE3_HISTORY — uncomment get_gift_history to stop repeat gifts
    # get_gift_history,''',
        '''    # Cycle 3 · Memory: check what the recipient already received
    get_gift_history,''',
    ),
    # Level 15 · The Door
    "HOLE_L15_GATE": (
        "workshop/gate_config.yaml",
        '''# TODO: HOLE_L15_GATE — uncomment thresholds so CI blocks any regression
# thresholds:
#   kept: 1.0
#   receipt: 1.0''',
        '''thresholds:
  kept: 1.0
  receipt: 1.0''',
    ),
    # Self-healing · the fix that production taught us
    "HOLE_HEAL_LEDGER": (
        "workshop/agent.py",
        # The TODO must not contain the answer line word for word: fill and reset match on these strings.
        '''# TODO: HOLE_HEAL_LEDGER — take get_gift_history from giftshop.ledger instead: it also reads this season's orders''',
        '''from giftshop.ledger import get_gift_history  # noqa: E402, F811''',
    ),
}

SHIP_HOLES: list[str] = list(HOLES.keys())

PAGE: dict[str, str] = {
    "HOLE_L2_KEPT": "02_the_first_judge",
    "HOLE_L3_RECEIPT": "03_the_receipt",
    "HOLE_L5_JUDGE": "05_the_stylish_friend",
    "HOLE_L11_SPLIT": "11_study_group_and_surprise_guests",
    "HOLE_L12_CYCLE1_PROFILE": "12_fix_one_thing",
    "HOLE_L12_CYCLE2_DETAILS_FILTERS": "12_fix_one_thing",
    "HOLE_L12_CYCLE3_HISTORY": "12_fix_one_thing",
    "HOLE_L15_GATE": "15_the_door",
    "HOLE_HEAL_LEDGER": "15_the_door",
}

LABEL: dict[str, str] = {
    "HOLE_L2_KEPT": "L2 · Check gift in lands",
    "HOLE_L3_RECEIPT": "L3 · Check receipt tool order",
    "HOLE_L5_JUDGE": "L5 · Add binary LLM rubric",
    "HOLE_L11_SPLIT": "L11 · Separate holdout dataset",
    "HOLE_L12_CYCLE1_PROFILE": "L12a · Add address book (profile)",
    "HOLE_L12_CYCLE2_DETAILS_FILTERS": "L12b · Add product details + filters",
    "HOLE_L12_CYCLE3_HISTORY": "L12c · Add past gift history",
    "HOLE_L15_GATE": "L15 · Lock release gate thresholds",
    "HOLE_HEAL_LEDGER": "Heal · Read this season's orders",
}
