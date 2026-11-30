# Phase 0: what the toolchain can do

Checked on `agents-cli` 1.16.0, `google-adk` 2.15.1 and Python 3.12, with
`gemini-3.8-flash` and `gemini-3.5-flash`, on a toy fixture: 5 friends, 12
gifts, 8 requests. Every number below is a single run unless it says
otherwise, so read it as an indication, not a measurement.

Status words used in this file:

- **Ran**: run here, and the result is in `artifacts/p0/`.
- **Present**: exists in the installed package or CLI; not run here.
- **Documented**: described in the agents-cli evaluation guide or `--help`; not run here.

## Results on the fixture

The agent comes in four versions, picked with `AGENT_VARIANT`:

| Version | Tools | Instruction |
|---|---|---|
| `day_one` | search, order | vague ("lead with our best-rated gifts") |
| `all_tools` | profile, search, product details, order | vague |
| `fixed` | profile, search, product details, order | careful (says what to check) |
| `profile` | profile, search, order | vague (defined, not run yet) |

| Model | Version | Cases run | Gifts kept | Tool calls per case | Seconds per case | `eval generate` wall time |
|---|---|---|---|---|---|---|
| gemini-3.8-flash | `day_one` | 8 of 8 | 6 of 8 | 10.0 | 33 | 103 s |
| gemini-3.8-flash | `all_tools` | 8 of 8 | 8 of 8 | 21.0 | 27 | 109 s |
| gemini-3.8-flash | `fixed` | 6 of 8 | 6, two unknown | 11.8 | 18 | 64 s |
| gemini-3.8-flash | `fixed`, second run | 8 of 8 | 8 of 8 | 17.4 | 33 | 90 s |
| gemini-3.5-flash | `day_one` | 8 of 8 | 6 of 8 | 9.1 | 18 | 69 s |
| gemini-3.5-flash | `all_tools` | 8 of 8 | 8 of 8 | 18.1 | 21 | 75 s |
| gemini-3.5-flash | `fixed` | 8 of 8 | 8 of 8 | 16.6 | 18 | 55 s |

"Seconds per case" is first event to last event in the trace. Grading with the
code grader added about 20 seconds per run, almost all of it CLI start-up.

## What this changes in the lab's design

1. **A vague prompt does not make the agent fail.** With the profile and
   product tools available, both models kept 8 of 8 whatever the instruction
   said. They opened the profile unprompted. The only failures came from the
   version that cannot see who the gift is for. For the lab to have something
   to improve, the early versions must lack information or tools, or the world
   must be large enough that the agent cannot open every product. Twelve
   products is small enough to brute-force, and the agents did.
2. **A run can report PASS on fewer cases than the dataset has.** In one
   `fixed` run two cases failed during inference with
   `MODEL_RETURNED_NO_CONTENT`. `eval generate` dropped them, warned, and
   exited 0. `eval grade` then scored the six that were left and printed
   `RESULT: PASS (kept 1.00 >= 1.00)`. `scripts/summarize_run.py` counts
   against the dataset and marks such a run incomplete.
3. **The built-in model judges scored the worst gift highest.** On the
   `day_one` run that sent hazelnut truffles to a friend with a nut allergy,
   `tool_use_quality` and `final_response_quality` both gave that case 1.00.
   Over the run they averaged 0.97 and 0.78. They grade against what the agent
   was told and shown. What you expect has to be in the dataset.
4. **One pass over 8 cases takes one to two minutes.** The agents made 9 to 21
   tool calls per request. A lab that reruns evals many times needs fewer
   calls per case, a faster model, or both.
5. **`gemini-3.8-flash` returned no content in 2 of 32 case runs**, both in the
   same run. `gemini-3.5-flash` did not in 24. Too few runs to call it a rate.

## Feature table

| Level | The lab needs | With agents-cli | Status | Notes |
|---|---|---|---|---|
| 1 | Try one request by hand | `agents-cli run`, `agents-cli playground` | Documented | |
| 2 | A grader written in code | `custom_function_file` in the eval config | Ran | The grader runs in the folder the CLI was started from, with the CLI's Python, not the project's `.venv`. It has `__file__`, can open project files, and can import `world.py` after adding the folder to `sys.path`. |
| 2 | Our own fields on an eval case | any extra key on the case | Ran | They arrive at the top level of `instance`. |
| 2, 15 | Fail the run below a bar | `thresholds:` in the config | Ran | `RESULT: FAIL (kept 0.75 < 1.00)`, exit code 1. `--fail-under` is Documented. |
| 3 | The agent's steps | `instance["agent_data"]["turns"][i]["events"]` | Ran | Each event has `author`, `content` and `event_time`. Parts are `text`, `function_call` or `function_response`. |
| 3 | A model-graded view of tool use | built-in `tool_use_quality` | Ran | See finding 3. In results files the names carry a suffix: `tool_use_quality_v1`, `final_response_quality_v1`. About 107 s for two built-ins on 8 cases. |
| 4 | Run the same cases several times | no repeat option in `eval run` | Documented | Run it k times and combine the results files. `adk eval` has a multi-run config with `pass_rate`, `pass_at_k` and `pass_hat_k`: Present. |
| 5 | A model as judge, in config | `prompt_template` | Ran | Works with no `judge_model` line, and with `judge_model` as a full resource name (`projects/<project>/locations/global/publishers/google/models/<model>`). A bare model name, as in the guide's example, was rejected: "Invalid autorater model resource name". |
| 5 | A model as judge, in a grader file | the scaffold's `response_quality.py` | Ran | Works. It gave all 8 replies 5 out of 5. |
| 6 | Did the reply invent facts | built-ins `hallucination`, `grounding` | Present | Listed by `eval metric list`. |
| 7 | Conversations | cases that carry earlier turns; `multi_turn_task_success`; `eval dataset synthesize` | Documented | |
| 8 | Which agent did what | `author` on each event | Ran | The field is there. Only one agent in this fixture. |
| 9 | Safety | built-in `safety` | Present | |
| 10 | Tool calls and time per case | computed from the trace | Ran | `scripts/summarize_run.py`. |
| 10 | Tokens per case | not in agents-cli traces | Ran | Events carry no usage counts. `adk eval` has `token_usage_v1`: Present. |
| 11 | Two datasets | `--dataset` | Ran | With one file. The train and holdout split is not built yet. |
| 12 | Versions of the agent | `AGENT_VARIANT` read in `app/agent.py` | Ran | The server has to restart to pick up a new value. |
| 12 | Before and after | `eval compare A.json B.json` | Ran | Prints one line of raw JSON, 750 KB for 8 cases. Needs a small formatter. |
| 12 | Group the failures | `eval analyze` | Ran | Failed on our results: "Loss analysis operation completed but returned no response". Its `--metric` option names only two multi-turn metrics. The grader's own explanations are the fallback. |
| 13, 14 | Rewrite the instruction automatically | `eval optimize` | Documented | Wraps `adk optimize`, whose modules are Present. Not run. |
| 16 | Evaluate a running agent | `--url`, `--app-name` | Ran | Every run here used it. |
| 16 | Swap the made-up store for real search | | Not tested | |

`eval metric list` on 1.16.0 shows 17 built-ins. None matches a sequence of
tool calls or measures cost, so those two are graders we write.

## Things to know when running this

- **Ports.** Left alone, `agents-cli eval generate` starts its own server on
  the first free port from 18080 to 18089. `scripts/run_variant.sh` starts the
  server itself on 18480 and passes `--url`, so two projects on one machine do
  not race for the same port.
- **Package index.** `agents-cli` runs its `uv` commands against public PyPI
  unless `UV_DEFAULT_INDEX` or a project index is set. On a machine whose uv is
  configured for a different index, set `UV_DEFAULT_INDEX` to that index before
  `agents-cli install`, `playground`, `eval dataset`, `eval optimize`, or an
  eval that lets the CLI start the server.
- **Lock file.** `uv.lock` is not committed yet. It records the index it was
  resolved from, so it will be generated where attendees run the lab.
- **Telemetry.** `app/fast_api_app.py` exports traces to Cloud only when
  `OTEL_TO_CLOUD=true`. The scaffold's default was always on.
- **Judge output.** A reply cut off by a small output limit comes back empty
  on `gemini-3.8-flash`, because the limit is spent on thinking first.
