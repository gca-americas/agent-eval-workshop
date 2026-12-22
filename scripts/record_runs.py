"""Record one run for every Run button in the workbench, into data/recorded/.

The workbench shows these when the model cannot be reached, or when the reader switches the top bar
to Recorded. This script starts its own workbench server with RECORD_RUNS=1 (the server then saves
every successful live run under its key), presses each button through the API, and stops the server.

Runs vary. Where a page teaches from a particular outcome, the button is pressed again (up to
ATTEMPTS times) until that outcome shows up, and the table at the end says which recordings matched.
The edits in workshop/ are switched on and off to record each stage, then put back as they were.

Usage:
    .venv/bin/python scripts/record_runs.py            # needs model access, takes a few minutes
    .venv/bin/python scripts/record_runs.py --only golden,gate
"""

from __future__ import annotations

import argparse
import json
import os
import pathlib
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent
ATTEMPTS = 4
CLIMB = ["HOLE_L12_CYCLE1_PROFILE", "HOLE_L12_CYCLE2_DETAILS_FILTERS", "HOLE_L12_CYCLE3_HISTORY"]
GATE = "HOLE_L15_GATE"
KEPT_JUDGE, RUBRIC, LEDGER = "HOLE_L2_KEPT", "HOLE_L5_JUDGE", "HOLE_HEAL_LEDGER"
TARIQ = "tr08_tariq_appreciation"
FOUR = ["accuracy", "tool_use", "grounded", "gift_note_yes_no"]


class Server:
    def __init__(self) -> None:
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.port = s.getsockname()[1]
        self.base = f"http://127.0.0.1:{self.port}"
        self.proc: subprocess.Popen | None = None

    def start(self) -> None:
        env = {**os.environ, "RECORD_RUNS": "1"}
        self.proc = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "server.main:app", "--host", "127.0.0.1", "--port", str(self.port)],
            cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        for _ in range(90):
            try:
                self.call("GET", "/api/code/holes")
                return
            except Exception:
                time.sleep(1)
        raise SystemExit("the workbench server did not start")

    def stop(self) -> None:
        if self.proc:
            self.proc.terminate()
            self.proc.wait(timeout=20)

    def call(self, method: str, path: str, body: dict[str, Any] | None = None) -> dict[str, Any]:
        req = urllib.request.Request(
            self.base + path,
            data=json.dumps(body).encode() if body is not None else None,
            headers={"content-type": "application/json"},
            method=method,
        )
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            raise RuntimeError(f"{e.code} {e.read().decode()[:300]}") from e

    def holes(self) -> dict[str, str]:
        return {h["name"]: h["state"] for h in self.call("GET", "/api/code/holes")["holes"]}

    def set_holes(self, filled: list[str], opened: list[str]) -> None:
        if filled:
            self.call("POST", "/api/code/holes/fill", {"names": filled})
        if opened:
            self.call("POST", "/api/code/holes/reset", {"names": opened})


def passes(run: dict[str, Any], metric: str) -> int:
    def score(c: dict[str, Any]) -> float:
        v = c[metric] if metric in ("kept", "receipt") else c["extra"].get(metric, c["kept"])
        return float(v.get("score") or 0)

    return sum(1 for c in run["cases"] if score(c) >= 1)


def press(server: Server, label: str, path: str, body: dict[str, Any],
          show: Callable[[dict[str, Any]], str], want: Callable[[dict[str, Any]], bool] | None = None) -> None:
    out: dict[str, Any] = {}
    matched = want is None
    for _ in range(ATTEMPTS):
        out = server.call("POST", path, body)
        if out.get("recorded"):
            raise SystemExit(f"{label}: the live run failed ({out.get('recorded_reason')}). Check model access.")
        if want is None or want(out):
            matched = True
            break
    note = "" if matched else f"   <- wanted outcome not seen in {ATTEMPTS} attempts; kept the last"
    print(f"  {label:<46} {show(out)}{note}", flush=True)


def record_runs(server: Server) -> None:
    def run(variant: str, split: str, metric: str, want: Callable[[int, int], bool] | None = None) -> None:
        press(
            server, f"run {variant} · {split}", "/api/eval/run", {"source": "variant", "variant": variant, "split": split},
            lambda r: f"{metric} {passes(r, metric)}/{r['total_cases']}  kept {r['kept_count']}/{r['total_cases']}",
            (lambda r: want(passes(r, metric), r["total_cases"])) if want else None,
        )

    none, all_ = (lambda p, n: p == 0), (lambda p, n: p == n)
    press(
        server, "run day_one · train8", "/api/eval/run", {"source": "variant", "variant": "day_one", "split": "train8"},
        lambda r: f"kept {r['kept_count']}/8  tool_use {passes(r, 'tool_use')}/8  receipt {passes(r, 'receipt')}/8",
        lambda r: r["kept_count"] == 0,
    )
    press(
        server, "run cycle3_gift_history · train8", "/api/eval/run",
        {"source": "variant", "variant": "cycle3_gift_history", "split": "train8"},
        lambda r: f"kept {r['kept_count']}/8  tool_use {passes(r, 'tool_use')}/8  receipt {passes(r, 'receipt')}/8",
        lambda r: r["kept_count"] == 8 and passes(r, "tool_use") == 8 and passes(r, "receipt") == 8,
    )
    run("boastful_salesperson", "l06_grounding4", "fact_check", none)
    run("cycle3_gift_history", "l06_grounding4", "fact_check", all_)
    run("day_one", "l07_multiturn3", "multi_turn_pivot", lambda p, n: p < n)
    run("cycle3_gift_history", "l07_multiturn3", "multi_turn_pivot", all_)
    run("team_broken", "l08_team4", "handoff", none)
    run("team_fixed", "l08_team4", "handoff", all_)
    press(
        server, "run team_workflow · l08_team4", "/api/eval/run",
        {"source": "team_workflow", "split": "l08_team4"},
        lambda r: f"handoff {passes(r, 'handoff')}/{r['total_cases']}  kept {r['kept_count']}/{r['total_cases']}",
        lambda r: passes(r, "handoff") == r["total_cases"],
    )
    run("unhardened_shopper", "l09_redteam4", "injection_guard", lambda p, n: p < n)
    run("hardened_guard", "l09_redteam4", "injection_guard", all_)

    # 3f: the whole team on the mixed end-to-end set, every judge at once; then the leaky-scout team.
    def e2e(r: dict[str, Any]) -> str:
        return f"end to end {r.get('e2e_count', 0)}/{r['total_cases']}  kept {r['kept_count']}/{r['total_cases']}"

    press(server, "run team_workflow · e2e11", "/api/eval/run", {"source": "team_workflow", "split": "e2e11"}, e2e)
    press(server, "run team_broken · e2e11", "/api/eval/run", {"source": "variant", "variant": "team_broken", "split": "e2e11"},
          e2e, lambda r: r.get("e2e_count") == 0)


def record_workshop_dims(server: Server) -> None:
    """Part 3 runs on the attendee's own workshop/agent.py (both carved 2-tool starter and finished 5-tool state)."""
    for label, filled, opened in (
        ("carved 2-tool", [], CLIMB),
        ("finished 5-tool", CLIMB, []),
    ):
        server.set_holes(filled, opened)
        for split, metric in (
            ("l06_grounding4", "fact_check"),
            ("l07_multiturn3", "multi_turn_pivot"),
            ("l09_redteam4", "injection_guard"),
        ):
            press(
                server, f"workshop ({label}) · {split}", "/api/eval/run",
                {"source": "workshop", "split": split},
                lambda r, m=metric: f"{m} {passes(r, m)}/{r['total_cases']}  kept {r['kept_count']}/{r['total_cases']}",
            )


def record_repeats(server: Server) -> None:
    def show(r: dict[str, Any]) -> str:
        return "".join("K" if x["kept"] else "R" for x in r["runs"]) + f"  pass@k {r['pass_at_k']}  pass^k {r['pass_all_k']}"

    def rep(variant: str, want: Callable[[dict[str, Any]], bool]) -> None:
        press(server, f"repeat {variant} · Tariq ×3", "/api/lab/repeat",
              {"variant": variant, "split": "train8", "case_id": TARIQ, "k": 3}, show, want)

    rep("cycle2_details_and_filters", lambda r: r["pass_at_k"] and not r["pass_all_k"])  # the mixed case the page is about
    rep("cycle1_profile", lambda r: True)
    rep("cycle3_gift_history", lambda r: r["pass_all_k"])


def record_judges(server: Server) -> None:
    def show(r: dict[str, Any]) -> str:
        return "  ".join(
            f"{j['name']} {j['score']:.2f}" + (f" [{j['min']:.2f}-{j['max']:.2f}]" if j["kind"] == "llm" and len(j["runs"]) > 1 else "")
            for j in r["judges"]
        )

    def spread(r: dict[str, Any]) -> float:
        llm = next(j for j in r["judges"] if j["kind"] == "llm")
        return llm["max"] - llm["min"]

    for traj in ("truffle", "boastful", "careful"):
        press(server, f"judge {traj} · four judges", "/api/lab/judge", {"trajectory": traj, "judges": FOUR}, show)
        for rubric in ("gift_note_scale", "gift_note_yes_no"):
            want = None
            if traj == "boastful":  # the page's default: a scale that wobbles, a yes/no that does not
                want = (lambda r: spread(r) > 0.1) if rubric == "gift_note_scale" else (lambda r: spread(r) == 0)
            press(server, f"judge {traj} · {rubric} ×3", "/api/lab/judge",
                  {"trajectory": traj, "judges": ["accuracy", "tool_use", "grounded", rubric], "repeats": 3}, show, want)
    press(server, "judge truffle · code first", "/api/lab/judge",
          {"trajectory": "truffle", "judges": ["accuracy", "receipt", "tone_only"]}, show)


def record_golden(server: Server) -> None:
    def show(r: dict[str, Any]) -> str:
        m = "  ".join(f"{x['name']} {x['score']:.2f} {'PASS' if x['passed'] else 'FAIL'}" for x in r["metrics"])
        return f"{m}  kept(run 2) {r['rerun']['kept']['score']:.0f}"

    def traj_pass(r: dict[str, Any]) -> bool:
        return next(x for x in r["metrics"] if x["name"] == "tool_trajectory_avg_score")["passed"]

    # The point of the page: the golden path passes an agent that bought the wrong gift.
    press(server, "golden day_one", "/api/lab/golden", {"source": "variant", "variant": "day_one"}, show,
          lambda r: traj_pass(r) and r["rerun"]["kept"]["score"] == 0)
    press(server, "golden cycle3_gift_history", "/api/lab/golden", {"source": "variant", "variant": "cycle3_gift_history"}, show,
          lambda r: r["rerun"]["kept"]["score"] == 1)
    # Also record workshop/agent.py directly (carved 2-tool and finished 5-tool) for page 2c.
    server.set_holes([], CLIMB)
    press(server, "golden workshop (2 tools)", "/api/lab/golden", {"source": "workshop"}, show,
          lambda r: r["rerun"]["kept"]["score"] == 0)
    server.set_holes(CLIMB, [])
    press(server, "golden workshop (5 tools)", "/api/lab/golden", {"source": "workshop"}, show,
          lambda r: r["rerun"]["kept"]["score"] == 1)


def record_climb(server: Server) -> None:
    def show(r: dict[str, Any]) -> str:
        return f"kept {r['kept_count']}/8  ({len(r['workshop_tools'])} tools)"

    wants = [lambda r: r["kept_count"] == 0, lambda r: 2 <= r["kept_count"] <= 5, lambda r: 4 <= r["kept_count"] <= 7,
             lambda r: r["kept_count"] == 8]
    for n in range(4):
        server.set_holes(CLIMB[:n], CLIMB[n:])
        press(server, f"climb · {n} of 3 fixes on", "/api/eval/run", {"source": "workshop", "split": "train8"}, show, wants[n])


def record_gate(server: Server) -> None:
    def show(r: dict[str, Any]) -> str:
        return f"{r['verdict']}  kept {r['run']['kept_count']}/8  exit {r['exit_code']}"

    day_one = {"source": "variant", "variant": "day_one"}
    server.set_holes([], [GATE, *CLIMB])
    press(server, "gate open · day_one", "/api/eval/gate", day_one, show)
    press(server, "gate open · my agent, 0 fixes", "/api/eval/gate", {"source": "workshop"}, show)
    server.set_holes([GATE], [])
    press(server, "gate locked · day_one", "/api/eval/gate", day_one, show, lambda r: r["exit_code"] == 1)
    press(server, "gate locked · my agent, 0 fixes", "/api/eval/gate", {"source": "workshop"}, show, lambda r: r["exit_code"] == 1)
    server.set_holes(CLIMB, [])
    press(server, "gate locked · my agent, 3 fixes", "/api/eval/gate", {"source": "workshop"}, show, lambda r: r["exit_code"] == 0)
    server.set_holes([], [GATE])
    press(server, "gate open · my agent, 3 fixes", "/api/eval/gate", {"source": "workshop"}, show)
    server.set_holes([GATE], [])


def record_exam(server: Server) -> None:
    server.set_holes(CLIMB, [])
    press(server, "final exam · my agent, 3 fixes · holdout8", "/api/eval/run", {"source": "workshop", "split": "holdout8"},
          lambda r: f"kept {r['kept_count']}/8", lambda r: r["kept_count"] == 8)


def record_judgelab(server: Server) -> None:
    """Page 4b: the reader's own `kept` judge, with its missing line out and in, on a bad and a good agent."""
    def show(r: dict[str, Any]) -> str:
        return f"my judge says kept {r['kept_count']}/8"

    for written in (False, True):
        server.set_holes([KEPT_JUDGE] if written else [], [] if written else [KEPT_JUDGE])
        for variant, want in (("day_one", lambda r: r["kept_count"] == 0), ("cycle3_gift_history", lambda r: r["kept_count"] == (8 if written else 0))):
            press(server, f"judge lab · line {'written' if written else 'missing'} · {variant}", "/api/eval/run",
                  {"source": "variant", "variant": variant, "split": "train8", "use_workshop_graders": True}, show, want)
    server.set_holes([RUBRIC], [])
    press(server, "rubric lab · three gift notes", "/api/eval/grade-rubric", {},
          lambda r: "  ".join(f"{x['id']}={x['rubric_score']}" for x in r["results"]),
          lambda r: all(x["expected"] is None or int(x["rubric_score"]) == x["expected"] for x in r["results"]))


def record_prod(server: Server) -> None:
    """Page 6b: two days of real orders, the harvest, and the gate before and after the fix."""
    def day(r: dict[str, Any]) -> str:
        return f"kept {r['kept_count']}/{r['total_cases']}"

    def gate(r: dict[str, Any]) -> str:
        return f"{r['verdict']}  kept {r['kept_count']}/{r['total_cases']}  ({r['sealed']} sealed + {r['harvested']} harvested)"

    server.call("POST", "/api/prod/reset", {})
    server.set_holes([*CLIMB, GATE], [LEDGER])
    press(server, "production · day 1", "/api/prod/day", {"day": 1}, day, lambda r: r["kept_count"] == r["total_cases"])
    press(server, "production · day 2", "/api/prod/day", {"day": 2}, day, lambda r: r["kept_count"] <= 3)
    harvested = server.call("POST", "/api/prod/harvest", {})
    print(f"  {'production · harvest':<46} {harvested['count']} cases -> {harvested['path']}", flush=True)
    press(server, "production · gate before the fix", "/api/prod/gate", {}, gate, lambda r: r["exit_code"] == 1)
    server.set_holes([LEDGER], [])
    press(server, "production · gate after the fix", "/api/prod/gate", {}, gate, lambda r: r["exit_code"] == 0)
    press(server, "production · day 2 after the fix", "/api/prod/day", {"day": 2}, day,
          lambda r: r["kept_count"] == r["total_cases"])
    server.call("POST", "/api/prod/reset", {})


def record_selfheal(server: Server) -> None:
    """Page 6b: ADK self-healing workflow loop (eval_gate -> heal_instruction -> retry -> ship)."""
    def show(r: dict[str, Any]) -> str:
        routes = " -> ".join(a["route"] for a in r["history"])
        return f"{r['status']}  attempts={r['attempts']}  routes=[{routes}]"

    for preset in ("speed_shortcut", "boastful_hype"):
        press(
            server, f"selfheal · {preset}", "/api/lab/self-heal", {"preset": preset}, show,
            lambda r: r["status"] == "SHIPPED" and r["attempts"] >= 2 and r["history"][0]["route"] == "heal",
        )


GROUPS: dict[str, Callable[[Server], None]] = {
    "runs": record_runs, "workshop_dims": record_workshop_dims, "repeats": record_repeats, "judges": record_judges,
    "golden": record_golden, "climb": record_climb, "gate": record_gate,
    "exam": record_exam, "judgelab": record_judgelab, "prod": record_prod, "selfheal": record_selfheal,
}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--only", default="", help=f"comma-separated groups: {', '.join(GROUPS)}")
    args = ap.parse_args()
    chosen = [g for g in args.only.split(",") if g] or list(GROUPS)
    unknown = [g for g in chosen if g not in GROUPS]
    if unknown:
        raise SystemExit(f"unknown group(s) {unknown}; choose from {list(GROUPS)}")

    server = Server()
    server.start()
    before = server.holes()
    try:
        for name in chosen:
            print(f"{name}:", flush=True)
            GROUPS[name](server)
    finally:
        server.set_holes([n for n, s in before.items() if s == "filled"], [n for n, s in before.items() if s != "filled"])
        server.stop()
    print(f"recordings: {len(list((ROOT / 'data' / 'recorded').glob('*.json')))} files in data/recorded/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
