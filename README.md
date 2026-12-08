# Branch · Banking CRM Copilot

A working local MVP for the conversation-based Agentic AI for Banking CRM assignment. A Relationship Manager asks for personal-loan prospects, inspects evidence behind a ranked shortlist, and reviews personalized WhatsApp drafts.

**Data is synthetic. Products and eligibility rules are fictional. Messages are drafts and are never sent.** Heuristic propensity scores are prioritization signals, not calibrated conversion probabilities or underwriting decisions.

## Feature screenshots

Captured from a live OpenAI run on 8 December 2026 using synthetic customers.

![Conversational discovery and ranked customer shortlist](docs/screenshots/01-customer-shortlist.png)

[View the complete feature gallery](docs/screenshots/README.md): score evidence, WhatsApp drafts, actual tool execution, exclusions, and product catalog.

## Quick start

Prerequisites: [uv](https://docs.astral.sh/uv/getting-started/installation/) and Node.js 22+ with npm.

~~~bash
# Run from this repository. Keep an existing .env if already created.
cp -n .env.example .env
# Edit .env locally and set OPENAI_API_KEY.
./scripts/start.sh
~~~

Open **http://127.0.0.1:8000**. Interactive API documentation: **http://127.0.0.1:8000/docs**.

The startup script installs locked dependencies, builds the frontend, seeds SQLite on first launch, and starts one local server. First launch requires internet for packages. OpenAI mode requires network access; offline mode runs locally.

~~~dotenv
OPENAI_API_KEY=your-local-key
OPENAI_MODEL=gpt-4.1-mini
LLM_MODE=auto
DEMO_DATE=
~~~

- auto: OpenAI when a key exists, otherwise an explicitly labelled offline demo.
- openai: require OpenAI; missing/invalid credentials produce a visible error.
- offline: a limited deterministic intent parser and dynamic tools; no provider calls.
- Optional DEMO_DATE=2026-12-07 fixes the clock for repeatable recordings. Set it **before seeding**.
- Optional CRM_DB_PATH chooses a different SQLite file.
- Restart the server after editing .env. The UI mode selector overrides mode per request.
- .env and .env.* are ignored by Git; .env.example is intentionally trackable. Never put the API key in frontend variables.

## Three demo scenarios

1. **Discover and draft**
   > Find high-value customers likely to convert for a personal loan this month and generate personalized WhatsApp messages.

   Inspect the ranked table, open customer evidence, inspect product fit and score contributions, then open Drafts and Execution.

2. **Refine an existing campaign**
   > Keep only the top five in Mumbai and make their messages shorter.

   City/top-N update the campaign; the revised shortlist and drafts persist across refresh. Then ask “Make the messages friendly” to regenerate drafts without repeating retrieval.

3. **Explain exclusions**
   > Explain why customers were excluded from this campaign.

   Inspect records excluded by existing personal loans, overdue flags, income/tenure requirements, or missing WhatsApp consent. Multiple reasons can apply.

Additional checks: “Find customers in Kolkata” returns zero candidates; “Find customers with income above 99999999” returns an empty shortlist. Unsupported offline requests are explained instead of receiving fabricated answers.

See [the recording script](docs/DEMO.md) for a 7–8 minute walkthrough.

## Architecture

~~~mermaid
flowchart TD
    RM[Relationship Manager] --> UI[React + TypeScript / Vite]
    UI --> API[FastAPI / validated requests]
    API --> Agent[Bounded agent orchestrator]
    Agent <--> LLM[OpenAI Responses API / function calling]
    Agent --> Registry[Typed tool registry]
    Registry --> Query[Parameterized SQL / transaction features]
    Registry --> Rules[Value, propensity and product rules]
    Registry --> Outreach[Structured draft generation / validation]
    Query --> DB[(SQLite / synthetic data)]
    Rules --> DB
    Agent --> State[Campaign state and execution events]
    State --> DB
    Outreach --> State
~~~

[Rendered architecture diagram](Architecturemermaid-diagram.png)

### Components

| Path | Responsibility |
|---|---|
| backend/app/db.py | Schema, reproducible data seed, campaign persistence |
| backend/app/scoring.py | Pure scoring and eligibility functions |
| backend/app/tools.py | Validated tools, SQL, features, grounded drafting |
| backend/app/agent.py | OpenAI tool loop, offline workflow, atomic runs |
| backend/app/main.py | HTTP routes, editing, export, built frontend |
| frontend/src/ | Conversation, shortlist, evidence, WhatsApp previews, trace |
| backend/tests/ | Workflow, eligibility, grounding, state, provider contract tests |

### Execution flow

1. Load the campaign, validate the request, and copy state.
2. Send bounded conversation history and current filters to OpenAI.
3. The model selects tools with strict JSON schemas. The server validates arguments again.
4. Execute tool calls sequentially and return their actual outputs to the model.
5. The model can refine the plan or recover from invalid tool arguments within an eight-request budget.
6. Generate outreach using supplied names, catalog products, and relationship categories. Validate every draft.
7. Persist completed state and show a concise summary, results, and tool events.
8. On provider failure, unfinished retrieval/ranking, unresolved tool errors, or exhausted budget, discard the working copy and preserve the previous successful campaign.

The Execution tab exposes tool inputs/results and factual decision evidence, not private model chain-of-thought. Events appear when the request completes; the loading indicator does not simulate individual tool execution.

### Tool design

| Tool | Inputs | Actual work |
|---|---|---|
| search_customers | city, minimum income, limit | SQL customer/transaction join; features over six complete prior months |
| rank_customers | none | Scores, catalog criteria/consent checks, sorted top N |
| generate_outreach | professional/friendly tone, short flag | Structured OpenAI drafts or offline templates, validation and storage |
| inspect_exclusions | none | Counts exclusion reasons and returns real examples |

Search precedes ranking, ranking precedes drafting. Regeneration can reuse a previously ranked shortlist. Customer reads use parameterized SQL, never model-generated SQL. No tools execute arbitrary code or send messages.

### Data and dates

The deterministic seed (random seed 42) creates 200 unique synthetic customers across Mumbai, Bengaluru, Delhi, Pune, and Chennai, two fictional personal-loan products, and six complete historical months plus the partial seed month of salary/spending transactions. Transactions never fall in the future.

“This month” means the campaign month at the visible demo date. Features use the six full months before that month, avoiding partial-month salary distortion. For December 2026, features cover [2026-06-01, 2026-12-01). An old seed does not grow new transactions automatically: reset after changing the clock or moving to a new recording period.

### Scoring and eligibility

| Score | Formula / maximum contribution |
|---|---|
| Customer value | Balance capped at INR 500,000 → 40; monthly salary capped at INR 150,000 → 40; tenure capped at 60 months → 20 |
| Propensity heuristic | Income capped at INR 120,000 → 30; engagement out of ten → 30; nonnegative surplus ratio → 25; tenure capped at 36 months → 15 |
| Combined ranking | 0.4 × value + 0.6 × propensity, descending; customer ID breaks ties |

Surplus ratio = (average monthly salary − average monthly spend) / average monthly salary. Missing income yields zero. “High-value prospects” means highest combined value/propensity among eligible customers; there is no independently trained high-value classifier.

Flex requires average monthly salary ≥ INR 30,000 and tenure ≥ 6 months. Privilege requires salary ≥ INR 90,000 and tenure ≥ 24 months. Select the highest qualifying product. Existing personal loans and overdue flags exclude the record. WhatsApp consent is a separate outreach gate: product fit alone does not authorize a draft.

### Grounding and state

State includes filters, conversation, selected customer IDs/evidence, date window, exclusions, drafts, mode and latest tool events. SQLite supports refresh/restart persistence; the browser stores only a session ID. Provider context uses the latest ten messages plus structured state; persisted history is bounded to eighty messages.

Drafts must include first name, exact catalog product, eligibility language, and opt-out wording. Numeric terms and approval claims are rejected; catalog rates/limits remain visible for inspection. Editors use the same validator. Lexical checks are basic safeguards, not a comprehensive guarantee against every misleading sentence.

OpenAI calls set store=False. The planner receives synthetic campaign context and retrieved evidence; the drafting call receives minimal synthetic identity/product/relationship facts. No claim is made about provider retention beyond that API setting.

## Development and validation

~~~bash
uv sync --frozen
uv run pytest -q
uv run ruff check backend scripts

# Backend, terminal one
uv run uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload

# Frontend, terminal two; /api proxies to backend
cd frontend
npm ci
npm run dev

# Run from repository root for production type-check/build
npm --prefix frontend run build
~~~

Tests cover the three multi-turn use cases, database-derived score changes, eligibility boundaries, consent, empty results, date windows, tool order/schema validation, editing/export/persistence, unsupported offline intents, provider failures, and an OpenAI function-call loop with a simulated provider.

**Live verification:** a five-customer Mumbai campaign completed successfully through OpenAI on 8 December 2026, including retrieval, ranking, and structured outreach generation. The screenshots show that run. Automated provider tests remain simulated; use your own key to verify your account/model access.

### Reset for a recording

Stop the server, then:

~~~bash
uv run python scripts/reset_demo.py
./scripts/start.sh
~~~

The previous database is archived under data/archive/, not deleted. Reset creates a fresh synthetic dataset. Select New campaign after restarting if the browser points to an archived session.

## Decisions, trade-offs and limitations

- **Single agent with tools:** inspectable control flow and errors; no multi-agent infrastructure needed.
- **Deterministic scores:** reproducible without conversion labels; no demonstrated predictive validity.
- **SQLite and one worker:** simple local setup. Writes/model runs are serialized with an in-process lock. Not a multi-worker or multi-tenant deployment.
- **Offline mode:** limited intent matching and data-driven templates, not equivalent natural-language capability. Use OpenAI for the main agentic demonstration.
- **Scope:** English personal-loan outreach; city/minimum-income/top-N filters; professional/friendly tone; exclusion explanations. Read-only catalog, no training, RAG, live bank integration, authentication, underwriting, or WhatsApp delivery.
- **Local-only demo:** binds to loopback. Public deployment needs authentication, authorization, tenant isolation, durable execution, monitoring, and validated privacy/lending policies.
- **Latency/cost:** timeout and one SDK retry per provider call; eight loop steps maximum. Small shortlists keep requests manageable. Errors stay visible; no silent fallback.
- Source, feature screenshots, and a recording script are included. The final 5–10 minute demo video remains a separate submission deliverable.

## Requirement mapping

| Assignment requirement | Implementation |
|---|---|
| Customer and transaction retrieval | SQLite query tool and historical aggregates |
| Identify valuable customers | Value score and contribution breakdown |
| Conversion likelihood | Explicit propensity heuristic with limitations |
| Product recommendations | Catalog-backed income/tenure rules |
| Personalized outreach | Structured OpenAI drafts grounded in customer facts |
| Task decomposition and tools | Bounded function-call loop and typed registry |
| State/context | Persisted campaign and bounded chat history |
| Modular design | Separate API, agent, tools, scoring, database, UI |
| Documentation and demo | Architecture, setup, trade-offs, three scenarios, recording guide |
