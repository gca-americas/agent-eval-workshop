# Level 1 · Day One

> **Big idea:** *"It sounded thoughtful" is how bad gifts happen.*

## The Disaster

Hannah has a **severe nut allergy**.
Our brand-new gift agent sends her the **★4.9 Velvet Praline Truffle Tower** — packed with roasted hazelnuts and almonds — along with a warm, thoughtful note.

```mermaid
flowchart LR
    A["Request: Birthday treat for Hannah"] --> B["Agent searches bestsellers"]
    B --> C["Orders ★4.9 Hazelnut Truffles"]
    C --> D["Lovely reply — RETURNED!"]
```

## Why This Matters

- Chatbots only **talk**. Agents **act** (`place_order`).
- Reading a friendly reply hides a real-world failure.
- To evaluate an agent, **grade what it did**, not how nicely it phrased the note.

## Try It (5 min)

1. Run the day-one agent on Hannah's request (or try it in Workbench **Inspector**):

```bash
scripts/run_variant.sh day_one gemini-3.5-flash-lite tests/eval/datasets/basic-dataset.json
```

## Scoreboard

| Stage | Gifts Kept | What happened |
|---|---:|---|
| **Day One** | **0 / 2** | Sent hazelnut truffles to Hannah & leather journal to vegan Mateo |
