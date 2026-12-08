import copy
import json
from types import SimpleNamespace

import pytest

from backend.app import db
from backend.app.agent import AgentError, run
from backend.app.scoring import score_customer
from backend.app.tools import ToolRunner, historical_window, offline_message, validate_message


def test_three_demo_scenarios_and_followup_persistence(client):
    s = client.post("/api/sessions").json()
    endpoint = f"/api/sessions/{s['id']}"
    result = client.post(
        endpoint + "/chat",
        json={
            "message": "Find high-value personal loan customers and draft WhatsApp messages",
            "mode": "offline",
        },
    )
    assert result.status_code == 200
    campaign = result.json()
    assert len(campaign["customers"]) == len(campaign["drafts"]) == 10
    assert [e["tool"] for e in campaign["events"]] == [
        "search_customers",
        "rank_customers",
        "generate_outreach",
    ]
    scores = [c["rank_score"] for c in campaign["customers"]]
    assert scores == sorted(scores, reverse=True)
    assert all(c["eligible"] and c["consent"] for c in campaign["customers"])

    refined = client.post(
        endpoint + "/chat",
        json={"message": "Keep only the top five in Mumbai and make messages shorter", "mode": "offline"},
    ).json()
    assert len(refined["customers"]) == len(refined["drafts"]) == 5
    assert all(c["city"] == "Mumbai" for c in refined["customers"])
    assert refined["filters"]["short"]
    assert len(refined["messages"]) == 4
    explained = client.post(
        endpoint + "/chat", json={"message": "Explain why customers were excluded", "mode": "offline"}
    ).json()
    assert len(explained["drafts"]) == 5
    assert explained["events"][0]["tool"] == "inspect_exclusions"
    assert any(
        "consent" in reason.lower() for c in explained["exclusions"] for reason in c["exclusion_reasons"]
    )
    assert client.get(endpoint).json() == explained
    export = client.get(endpoint + "/export")
    assert export.status_code == 200 and "Customer ID" in export.text and "NOT SENT" not in export.text
    assert "draft" in export.text


def test_unknown_city_and_impossible_income_return_no_matches(client):
    s = client.post("/api/sessions").json()
    url = f"/api/sessions/{s['id']}/chat"
    for prompt in ["Find customers in Kolkata", "Find customers in Mumbai with income above 99999999"]:
        r = client.post(url, json={"message": prompt, "mode": "offline"}).json()
        assert not r["customers"] and not r["drafts"]


def test_scores_are_calculated_from_database_and_change_after_transactions(seeded):
    state = db.new_state("unit")
    runner = ToolRunner(state)
    runner.execute("search_customers", {})
    runner.execute("rank_customers", {})
    customer = state["customers"][0]
    before = customer["features"]["monthly_income"]
    with db.connect() as conn:
        conn.execute(
            "UPDATE transactions SET amount=amount*0.1 WHERE customer_id=? AND category='salary'",
            (customer["id"],),
        )
    runner.execute("search_customers", {})
    found = next((c, f) for c, f in runner.candidates if c["id"] == customer["id"])
    assert found[1]["monthly_income"] == pytest.approx(before * 0.1, abs=0.02)
    assert (
        score_customer(found[0], found[1], db.overview()["products"])["value_score"] < customer["value_score"]
    )


def test_eligibility_boundaries_and_consent_are_not_model_decisions():
    c = dict(
        id="x",
        name="Test Person",
        balance=100000,
        tenure_months=6,
        existing_loan=0,
        overdue=0,
        consent=1,
        engagement=8,
    )
    p = [dict(id="flex", name="Flex Personal Loan", min_income=30000, min_tenure=6)]
    features = dict(monthly_income=30000, surplus_ratio=0.5)
    assert score_customer(c, features, p)["eligible"]
    assert not score_customer(c, dict(features, monthly_income=29999.99), p)["eligible"]
    assert not score_customer(dict(c, tenure_months=5), features, p)["eligible"]
    no_consent = score_customer(dict(c, consent=0), features, p)
    assert not no_consent["eligible"] and no_consent["product"]
    for flag in ["existing_loan", "overdue"]:
        assert not score_customer(dict(c, **{flag: 1}), features, p)["eligible"]


def test_tool_order_and_arguments_are_validated(seeded):
    runner = ToolRunner(db.new_state("unit"))
    for name in ["rank_customers", "generate_outreach", "inspect_exclusions"]:
        with pytest.raises(ValueError):
            runner.execute(name, {})
    with pytest.raises(ValueError):
        runner.execute("search_customers", {"limit": 100})
    with pytest.raises(ValueError):
        runner.execute("search_customers", {"arbitrary_sql": "DROP TABLE customers"})


def test_date_window_and_no_future_transactions(seeded):
    start, end = historical_window()
    assert (str(start), str(end)) == ("2026-06-01", "2026-12-01")
    with db.connect() as conn:
        assert conn.execute("SELECT max(date) FROM transactions").fetchone()[0] <= "2026-12-07"


def test_message_edits_validate_and_persist(client):
    sid = client.post("/api/sessions").json()["id"]
    base = "/api/sessions/" + sid
    s = client.post(base + "/chat", json={"message": "Find top 1 customer", "mode": "offline"}).json()
    d = s["drafts"][0]
    endpoint = base + "/drafts/" + d["customer_id"]
    assert (
        client.patch(
            endpoint, json={"message": d["message"].replace("Would you like", "Are you interested")}
        ).status_code
        == 200
    )
    assert client.get(base).json()["drafts"][0]["source"] == "edited"
    for text in [d["message"] + " Guaranteed approval!", d["message"] + " Rate: 1%", "Hello, just reply"]:
        assert client.patch(endpoint, json={"message": text}).status_code == 422
    assert client.patch(base + "/drafts/unknown", json={"message": "hello"}).status_code == 404


def test_unsupported_offline_request_preserves_campaign(seeded):
    s = run(db.new_state("unit"), "Find top 3 customers", "offline")
    unsupported = run(s, "Send messages for a credit card", "offline")
    assert unsupported["customers"] == s["customers"]
    assert unsupported["drafts"] == s["drafts"]
    assert unsupported["events"] == []


class FakeResponses:
    def __init__(self):
        self.calls = []
        self.step = 0

    def create(self, **kwargs):
        self.calls.append(kwargs)
        assert kwargs["store"] is False
        if "text" in kwargs:
            facts = json.loads(kwargs["input"])["customers"]
            drafts = [
                dict(
                    customer_id=f["id"],
                    message=f"Hello {f['first_name']}, thank you for banking with us. Would you like to explore our {f['product']}? Subject to eligibility and bank review. Reply STOP to opt out.",
                )
                for f in facts
            ]
            return SimpleNamespace(output_text=json.dumps(dict(drafts=drafts)))
        sequence = [
            ("search_customers", {"city": "Mumbai", "min_income": 0, "limit": 3}),
            ("rank_customers", {}),
            ("generate_outreach", {"tone": "friendly", "short": True}),
        ]
        if self.step < 3:
            name, args = sequence[self.step]
            self.step += 1
            return SimpleNamespace(
                output=[
                    SimpleNamespace(
                        type="function_call", name=name, arguments=json.dumps(args), call_id=str(self.step)
                    )
                ],
                output_text="",
            )
        return SimpleNamespace(
            output=[], output_text="Created three Mumbai outreach drafts from retrieved evidence."
        )


def test_openai_function_call_loop_uses_real_tools_and_validated_drafts(seeded):
    responses = FakeResponses()
    client = SimpleNamespace(responses=responses)
    s = run(db.new_state("unit"), "Find top 3 Mumbai customers and draft messages", "openai", client)
    assert s["mode"] == "openai" and len(s["drafts"]) == 3
    assert [e["tool"] for e in s["events"]] == ["search_customers", "rank_customers", "generate_outreach"]
    assert all(d["source"] == "openai" for d in s["drafts"])
    for c, d in zip(s["customers"], s["drafts"]):
        validate_message(d["message"], c)
    assert len(responses.calls) == 5
    assert all(c.get("parallel_tool_calls") is False for c in responses.calls if "tools" in c)


def test_provider_failure_is_atomic_and_does_not_fall_back(seeded):
    s = run(db.new_state("unit"), "Find top 3 customers", "offline")
    before = copy.deepcopy(s)

    class Broken:
        def create(self, **kwargs):
            raise RuntimeError("secret-provider-error")

    with pytest.raises(AgentError, match="previous results are preserved") as exc:
        run(s, "Find top 2 customers", "openai", SimpleNamespace(responses=Broken()))
    assert "secret-provider-error" not in str(exc.value)
    assert s == before


def test_bad_provider_drafts_fail_validation(seeded):
    runner = ToolRunner(db.new_state("unit"))
    runner.execute("search_customers", {"limit": 1})
    runner.execute("rank_customers", {})
    c = runner.state["customers"][0]
    with pytest.raises(ValueError):
        validate_message(offline_message(c, "friendly", True) + " Pre-approved!", c)


def test_api_errors_and_no_secret_exposure(client):
    assert client.get("/api/sessions/not-found").status_code == 404
    sid = client.post("/api/sessions").json()["id"]
    assert client.post(f"/api/sessions/{sid}/chat", json={"message": " "}).status_code == 422
    health = client.get("/api/health").json()
    assert "OPENAI_API_KEY" not in json.dumps(health)


def test_openai_unfinished_search_cannot_commit_as_success(seeded):
    class Unfinished:
        step = 0

        def create(self, **kwargs):
            self.step += 1
            if self.step == 1:
                return SimpleNamespace(
                    output=[
                        SimpleNamespace(
                            type="function_call",
                            name="search_customers",
                            arguments=json.dumps({"city": None, "min_income": 0, "limit": 3}),
                            call_id="x",
                        )
                    ],
                    output_text="",
                )
            return SimpleNamespace(output=[], output_text="Done")

    state = db.new_state("unit")
    with pytest.raises(AgentError, match="did not finish ranking"):
        run(state, "Find customers", "openai", SimpleNamespace(responses=Unfinished()))
    assert state["window"] == {}


def test_openai_unresolved_tool_error_cannot_commit_as_success(seeded):
    class Invalid:
        step = 0

        def create(self, **kwargs):
            self.step += 1
            if self.step == 1:
                return SimpleNamespace(
                    output=[
                        SimpleNamespace(
                            type="function_call",
                            name="search_customers",
                            arguments=json.dumps({"city": None, "min_income": 0, "limit": 999}),
                            call_id="x",
                        )
                    ],
                    output_text="",
                )
            return SimpleNamespace(output=[], output_text="Done")

    state = db.new_state("unit")
    with pytest.raises(AgentError, match="tool could not complete"):
        run(state, "Find customers", "openai", SimpleNamespace(responses=Invalid()))
    assert not state["customers"]


def test_openai_tool_budget_is_bounded(seeded):
    class Endless:
        count = 0

        def create(self, **kwargs):
            self.count += 1
            return SimpleNamespace(
                output=[
                    SimpleNamespace(
                        type="function_call",
                        name="search_customers",
                        arguments=json.dumps({"city": None, "min_income": 0, "limit": 3}),
                        call_id=str(self.count),
                    )
                ],
                output_text="",
            )

    provider = Endless()
    with pytest.raises(AgentError, match="limit reached"):
        run(db.new_state("unit"), "Find customers", "openai", SimpleNamespace(responses=provider))
    assert provider.count == 8
