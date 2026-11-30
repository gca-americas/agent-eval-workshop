# Level 16 · Out in the World

> **Big idea:** *Every returned gift is a free test case.*

## The Payoff

All workshop long, our agent shopped inside our safe, fast 200-item store (**Hearth & Ribbon**).
Now flip **one line** — replace `search_catalog` with `google_search` — and your exact same evaluated agent shops the real web.

```mermaid
flowchart LR
    A["Mock Store (Offline Evals)"] -->|"Swap 1 line: google_search"| B["Real Web Shopping (Online)"]
    B -->|"A real gift comes back"| C["scripts/harvest_return.py"]
    C -->|"New regression case"| A
```

## The Offline ↔ Online Flywheel

1. **Swap one line (Hole: `HOLE_L16_GROUNDING`):** Open `workshop/live_agent.py` and swap `search_catalog` → `google_search`.
2. **Test it live on Hannah** (zero changes to profile or gift history!):

```bash
AGENT_VARIANT=real_grounding .venv/bin/python - << 'EOF'
import asyncio
from dotenv import load_dotenv
load_dotenv(".env")
from google.adk.runners import InMemoryRunner
from google.genai import types
from app.agent import root_agent

async def demo():
    r = InMemoryRunner(agent=root_agent, app_name="live_demo")
    s = await r.session_service.create_session(app_name="live_demo", user_id="u1")
    async for ev in r.run_async(user_id="u1", session_id=s.id,
        new_message=types.Content(role="user", parts=[types.Part(text="Find a real birthday treat under $30 for Hannah.")])):
        if ev.content and ev.content.parts:
            for p in ev.content.parts:
                if getattr(p, "text", None):
                    print(p.text)
asyncio.run(demo())
EOF
```

3. **Harvest any production return into a permanent test case:**

```bash
python3 scripts/harvest_return.py \
  --id prod_01_hannah_pistachio \
  --recipient hannah --occasion anniversary --theme "chocolate or sweet treat" \
  --budget 30 --within-days 4 --category chocolate_sweets \
  --returned-product hr-002 \
  --customer-note "Customer returned gift: contained pistachios (nut allergy)."
```
