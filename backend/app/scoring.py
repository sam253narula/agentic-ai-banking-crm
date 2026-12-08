"""Explainable demo heuristics, independent from language models and delivery policy."""


def score_customer(customer, features, products):
    income = features["monthly_income"]
    value_parts = dict(
        balance=round(min(customer["balance"] / 500000, 1) * 40, 1),
        inflows=round(min(income / 150000, 1) * 40, 1),
        tenure=round(min(customer["tenure_months"] / 60, 1) * 20, 1),
    )
    propensity_parts = dict(
        income_fit=round(min(income / 120000, 1) * 30, 1),
        engagement=customer["engagement"] * 3,
        cashflow=round(max(0, min(features["surplus_ratio"], 1)) * 25, 1),
        relationship=round(min(customer["tenure_months"] / 36, 1) * 15, 1),
    )
    reasons = []
    if customer["existing_loan"]:
        reasons.append("Existing personal loan")
    if customer["overdue"]:
        reasons.append("Overdue repayment flag")
    suitable = [
        p for p in products if income >= p["min_income"] and customer["tenure_months"] >= p["min_tenure"]
    ]
    if not suitable:
        reasons.append("Income or relationship tenure below product requirements")
    if not customer["consent"]:
        reasons.append("No WhatsApp outreach consent")
    product = max(suitable, key=lambda p: p["min_income"]) if suitable else None
    value = round(sum(value_parts.values()), 1)
    propensity = round(sum(propensity_parts.values()), 1)
    return dict(
        **customer,
        features=features,
        value_score=value,
        propensity_score=propensity,
        rank_score=round(0.4 * value + 0.6 * propensity, 1),
        value_parts=value_parts,
        propensity_parts=propensity_parts,
        product=product,
        eligible=not reasons,
        exclusion_reasons=reasons,
        evidence=[
            f"Average monthly salary inflow: INR {income:,.0f}",
            f"Relationship balance: INR {customer['balance']:,.0f}",
            f"{customer['tenure_months']} months with the bank",
            f"Engagement: {customer['engagement']}/10",
        ],
    )
