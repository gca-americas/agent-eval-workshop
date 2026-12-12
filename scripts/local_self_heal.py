"""Bounded local self-healing smoke/soak run; no Gemini or recorded fallback.

Run: .venv/bin/python scripts/local_self_heal.py
Soak after reviewing smoke results: add --runs 100 --hours 2
"""
import argparse
import asyncio
import json
import pathlib
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


async def run_one(preset, timeout):
    from google.adk.models.lite_llm import LiteLlm
    from google.adk.runners import InMemoryRunner
    from google.genai import types
    import app.agent as base
    base._make_model = lambda: LiteLlm(
        model='ollama_chat/qwen3.5:9b', api_base='http://127.0.0.1:11434',
        temperature=0, num_ctx=16384, timeout=90, extra_body={'think': False},
    )
    import self_heal_workflow.agent as sh
    spec = sh.PRESET_INSTRUCTIONS[preset]
    runner = InMemoryRunner(agent=sh.build_self_heal_workflow(spec['instruction']), app_name='local_heal')
    session = await runner.session_service.create_session(app_name='local_heal', user_id='local')
    async def drive():
        async for event in runner.run_async(user_id='local', session_id=session.id,
                new_message=types.Content(role='user', parts=[types.Part(text=spec['prompt'])])):
            if event.output:
                print('node', event.author, str(event.output)[:500], flush=True)
        done = await runner.session_service.get_session(app_name='local_heal', user_id='local', session_id=session.id)
        return list(done.state.get('heal_history', []))
    return await asyncio.wait_for(drive(), timeout=timeout)


async def main(args):
    out = ROOT / 'runs/local-heal'
    out.mkdir(parents=True, exist_ok=True)
    start = time.monotonic()
    for i in range(args.runs):
        if i and time.monotonic() - start >= args.hours * 3600:
            break
        preset = args.preset or ['speed_shortcut', 'boastful_hype'][i % 2]
        t = time.monotonic()
        result = {'run': i + 1, 'preset': preset}
        try:
            result['history'] = await run_one(preset, args.timeout)
            result['passed'] = bool(result['history'] and result['history'][-1]['passed'])
        except Exception as exc:
            result.update(passed=False, error=f'{type(exc).__name__}: {exc}')
        result['seconds'] = round(time.monotonic() - t, 2)
        path = out / f'{time.time_ns()}-{preset}.json'
        path.write_text(json.dumps(result, indent=2) + '\n')
        print('RESULT', json.dumps(result), flush=True)
        if not result['passed']:
            return 1  # Stop at first failure; inspect before spending more compute.
    return 0


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preset', choices=['speed_shortcut', 'boastful_hype'])
    parser.add_argument('--runs', type=int, default=1)
    parser.add_argument('--hours', type=float, default=2)
    parser.add_argument('--timeout', type=float, default=300)
    sys.exit(asyncio.run(main(parser.parse_args())))
