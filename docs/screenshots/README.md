# Feature gallery

Screenshots captured from the local application on **8 December 2026**. All customer records, transactions, and products are synthetic. The campaign used the live OpenAI integration. Messages remain unsent drafts.

## 1. Conversational discovery and ranking

The Relationship Manager requests personal-loan prospects in Mumbai. The app retrieves records, ranks the top five eligible and opted-in customers, and preserves campaign context.

![Customer discovery and ranked shortlist](01-customer-shortlist.png)

## 2. Explainable customer evidence

Customer details expose the retrieved salary inflows, balance, relationship tenure, engagement, qualifying product, and individual score contributions. Propensity is a heuristic, not a calibrated probability.

![Customer evidence and scoring breakdown](02-customer-evidence.png)

## 3. Personalized WhatsApp drafts

The live model creates customer-specific outreach using grounded first names, relationship categories, and product names. Drafts include eligibility and opt-out wording and can be edited or exported as CSV.

![OpenAI-generated WhatsApp drafts](03-whatsapp-drafts.png)

## 4. Actual execution trace

The Execution tab shows real tool calls and their validated arguments/results. No simulated tool progress or private chain-of-thought is displayed.

![Actual tool execution and validated arguments](04-tool-execution.png)

## 5. Customer exclusions

The app identifies customers excluded due to existing personal loans, overdue flags, product requirements, or missing WhatsApp consent.

![Customer exclusions and reasons](05-exclusions.png)

## 6. Fictional product catalog

The catalog makes the demo's product terms and income/tenure requirements visible. These are illustrative rules and are not live offers or actual underwriting decisions.

![Fictional product catalog and eligibility requirements](06-product-catalog.png)
