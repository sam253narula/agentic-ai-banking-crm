# Recording guide · 7–8 minutes

## Before recording

1. Add the key to local .env; choose LLM_MODE=auto or openai.
2. Optionally set DEMO_DATE=2026-12-07, then reset with the server stopped.
3. Run ./scripts/start.sh and open http://127.0.0.1:8000.
4. Select New campaign and verify OpenAI mode; run a smoke test first.
5. Keep .env, credentials, and terminal environment output out of the recording.

## 0:00–0:45 · Problem and workspace

The Relationship Manager wants a shortlist and personal outreach with evidence behind recommendations. Point out synthetic data, fictional products, and the drafts-only boundary.

## 0:45–2:30 · Scenario one: discover and draft

“Find high-value customers likely to convert for a personal loan this month and generate personalized WhatsApp messages.”

Show the dynamic shortlist, customer evidence, score contributions, catalog product, and a draft with eligibility/opt-out language. Expand actual retrieval, ranking, and generation events in Execution.

Narrate: “The model chooses tools. Python calculates scores and checks eligibility. These are heuristics, not measured probabilities.”

## 2:30–3:45 · Scenario two: refine with context

“Keep only the top five in Mumbai and make their messages shorter.”

Show revised filters and corresponding messages. Ask “Make the messages friendly” and show regeneration reusing the shortlist. Refresh to demonstrate persistence. Edit/save a draft and export CSV.

## 3:45–4:45 · Scenario three: explain exclusions

“Explain why customers were excluded from this campaign.”

Show existing loans, overdue flags, product requirements, and missing consent. Explain that product fit does not override missing consent and reasons can overlap.

## 4:45–5:20 · Empty results and fallback

“Find customers in Kolkata.”

Show zero matches and no invented customers. If switching offline, explicitly explain its restricted intents and template generation. Do not present offline mode as a model run.

## 5:20–7:15 · Architecture and trade-offs

Open the README diagram:
- UI → API → bounded agent → typed tools → SQLite.
- Separate retrieval, scoring, and generation.
- Schema validation and tool ordering.
- Persistent state and atomic writes; failed provider calls preserve previous results.
- Why explainable heuristics and SQLite suit this assignment.
- Limitations: synthetic data, uncalibrated scores, local single-worker deployment, no authentication or delivery.
- Tests cover provider contracts with simulated responses; account/model access needs a live call.

## 7:15–7:45 · Close

Return to a successful campaign and its drafts. Discuss extensions: bank-controlled policy, historical conversion evaluation, authenticated CRM integration, approved delivery workflow.

## Submission

Push source, lockfiles, README and this guide to GitHub. Confirm .env, databases, node_modules and .venv are absent from tracked files. Submit the repository URL and a 5–10 minute recording link.
