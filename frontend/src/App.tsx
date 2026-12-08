import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  Database,
  FlaskConical,
  Leaf,
  LoaderCircle,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { api } from "./api";
import type { Customer, Draft, Health, Overview, Session } from "./types";

const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
const initials = (name: string) =>
  name
    .split(" ")
    .map((n) => n[0])
    .join("");
const prompts = [
  {
    label: "Find my next opportunity",
    text: "Find high-value customers likely to convert for a personal loan this month and generate personalized WhatsApp messages.",
    icon: Users,
  },
  {
    label: "Focus on Mumbai",
    text: "Keep only the top five in Mumbai and make their messages shorter.",
    icon: SlidersHorizontal,
  },
  {
    label: "Understand the exclusions",
    text: "Explain why customers were excluded from this campaign.",
    icon: ShieldCheck,
  },
];
type Tab = "shortlist" | "drafts" | "exclusions" | "trace";

export default function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"auto" | "openai" | "offline">("auto");
  const [tab, setTab] = useState<Tab>("shortlist");
  const [selected, setSelected] = useState<Customer | null>(null);
  const [showCatalog, setShowCatalog] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const newSession = async () => {
    const s = await api<Session>("/sessions", "POST");
    localStorage.setItem("branch-session", s.id);
    setSession(s);
    setSelected(null);
    setTab("shortlist");
    setError("");
  };
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [h, o] = await Promise.all([
          api<Health>("/health"),
          api<Overview>("/overview"),
        ]);
        if (!active) return;
        setHealth(h);
        setOverview(o);
        const id = localStorage.getItem("branch-session");
        if (id) {
          try {
            const s = await api<Session>("/sessions/" + id);
            if (active) setSession(s);
            return;
          } catch {
            /* A reset database needs a fresh local session. */
          }
        }
        if (active) await newSession();
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const container = bottom.current?.parentElement;
    if (container)
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [session?.messages.length, pending]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelected(null);
        setShowCatalog(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const send = async (text = input) => {
    if (!text.trim() || busy || !session) return;
    setBusy(true);
    setPending(text);
    setInput("");
    setError("");
    try {
      const next = await api<Session>(
        "/sessions/" + session.id + "/chat",
        "POST",
        { message: text, mode },
      );
      setSession(next);
      setSelected(null);
      if (/exclu|why/i.test(text)) setTab("exclusions");
      else setTab("shortlist");
    } catch (e) {
      setError((e as Error).message);
      setInput(text);
    } finally {
      setBusy(false);
      setPending("");
    }
  };
  const restart = async () => {
    if (busy) return;
    try {
      await newSession();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const activeMode = mode === "auto" ? health?.mode : mode;
  const average = session?.customers.length
    ? Math.round(
        session.customers.reduce((sum, c) => sum + c.propensity_score, 0) /
          session.customers.length,
      )
    : null;
  const analyzed = !!session?.window.start;
  const date = health
    ? new Date(health.demo_date + "T12:00:00").toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Connecting…";

  return (
    <div className="app">
      <aside className="sidebar">
        <a href="/" className="brand">
          <span className="brand-icon">
            <Leaf size={24} />
          </span>{" "}
          branch<span className="brand-dot">.</span>
        </a>
        <div className="workspace-label">RELATIONSHIP WORKSPACE</div>
        <button
          className="nav-item active"
          onClick={() => {
            setShowCatalog(false);
            setTab("shortlist");
          }}
        >
          <Sparkles size={18} /> Copilot <span className="nav-pill">AI</span>
        </button>
        <button
          className="nav-item"
          onClick={() => {
            setTab("shortlist");
            setShowCatalog(false);
          }}
        >
          <Users size={18} /> Customer shortlist
        </button>
        <button
          className="nav-item"
          onClick={() => {
            setTab("drafts");
            setShowCatalog(false);
          }}
        >
          <MessageCircle size={18} /> Outreach drafts{" "}
          <span className="nav-count">{session?.drafts.length || 0}</span>
        </button>
        <button className="nav-item" onClick={() => setShowCatalog(true)}>
          <Database size={18} /> Product catalog
        </button>
        <div className="sidebar-note">
          <span className="tiny-label">A LITTLE MORE PERSONAL</span>
          <h3>
            Good banking starts
            <br />
            with a conversation.
          </h3>
          <p>
            Find the right customers.
            <br />
            Make every message count.
          </p>
          <div className="plant">
            <Leaf size={64} strokeWidth={1} />
          </div>
        </div>
        <div className="sidebar-bottom">
          <span className="avatar rm">RM</span>
          <div>
            <strong>Relationship Manager</strong>
            <small>Demo workspace</small>
          </div>
          <ShieldCheck size={16} />
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <ChevronRight size={14} /> <strong>AI Copilot</strong>
          </div>
          <div className="topbar-right">
            <span className="synthetic">
              <FlaskConical size={13} /> Synthetic data
            </span>
            <span className="date">{date}</span>
            <span className="avatar small">RM</span>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span /> YOUR NEXT CONVERSATION STARTS HERE
              </div>
              <h1>A better way to build relationships.</h1>
              <p>Turn customer insights into thoughtful, personal outreach.</p>
            </div>
            <button
              className="button secondary"
              onClick={() => void restart()}
              disabled={busy || !session}
            >
              <Plus size={16} /> New campaign
            </button>
          </div>

          <div className="stats">
            <Stat
              label="CUSTOMER UNIVERSE"
              value={overview?.customers.toLocaleString() ?? "—"}
              detail="Synthetic banking relationships"
              icon={<Users size={19} />}
            />
            <Stat
              label="YOUR SHORTLIST"
              value={analyzed ? String(session?.customers.length) : "—"}
              detail={
                analyzed
                  ? "Eligible & opted in for outreach"
                  : "Ready when you are"
              }
              icon={<Search size={19} />}
            />
            <Stat
              label="AVG. PROPENSITY SCORE"
              value={average === null ? "—" : String(average)}
              detail="Heuristic score · out of 100"
              icon={<ArrowUpRight size={19} />}
            />
            <Stat
              label="OUTREACH DRAFTS"
              value={analyzed ? String(session?.drafts.length) : "—"}
              detail="Personalized · ready for review"
              icon={<MessageCircle size={19} />}
            />
          </div>

          <div className="workbench">
            <section className="conversation panel">
              <div className="panel-title">
                <div className="icon-box">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h2>Your banking copilot</h2>
                  <span>From a question to a meaningful connection</span>
                </div>
                <span className="online-dot" />
              </div>
              <div className="mode-row">
                <span className={"mode-dot " + activeMode} />
                <span>
                  {activeMode === "openai"
                    ? "OpenAI mode"
                    : "Offline demo · limited intents"}
                </span>
                <select
                  aria-label="AI mode"
                  disabled={busy}
                  value={mode}
                  onChange={(e) => setMode(e.target.value as typeof mode)}
                >
                  <option value="auto">Auto</option>
                  <option value="openai">OpenAI</option>
                  <option value="offline">Offline demo</option>
                </select>
              </div>
              <div className="conversation-scroll">
                <div className="assistant-intro">
                  <div className="copilot-mark">
                    <Sparkles size={20} />
                  </div>
                  <h3>
                    Who would you like
                    <br />
                    to connect with?
                  </h3>
                  <p>
                    I can find promising personal-loan customers, explain the
                    fit, and help you start the conversation.
                  </p>
                </div>
                {session?.messages.length === 0 && (
                  <div className="suggestions">
                    {prompts.map((p, i) => (
                      <button
                        key={p.label}
                        onClick={() => void send(p.text)}
                        disabled={busy || !session}
                      >
                        <p.icon size={16} />
                        <span>{p.label}</span>
                        {i === 0 ? (
                          <ArrowRight size={15} />
                        ) : (
                          <ChevronRight size={15} />
                        )}
                      </button>
                    ))}
                  </div>
                )}
                {session?.messages.map((m, i) => (
                  <div className={"chat-message " + m.role} key={i}>
                    <span className="message-label">
                      {m.role === "user" ? "YOU" : "BRANCH COPILOT"}
                    </span>
                    <p>{m.content}</p>
                  </div>
                ))}
                {pending && (
                  <>
                    <div className="chat-message user">
                      <span className="message-label">YOU</span>
                      <p>{pending}</p>
                    </div>
                    <div className="working">
                      <LoaderCircle className="spin" size={15} /> Working with
                      your customer data…
                    </div>
                  </>
                )}
                <div ref={bottom} />
              </div>
              {error && (
                <div className="error" role="alert">
                  {error}
                  <button
                    aria-label="Dismiss error"
                    onClick={() => setError("")}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              <form
                className="composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <textarea
                  aria-label="Ask your banking copilot"
                  value={input}
                  maxLength={2000}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Find customers for a personal loan…"
                  disabled={busy}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                />
                <div className="composer-bottom">
                  <span>Enter to send · Shift + Enter for a new line</span>
                  <button
                    aria-label="Send message"
                    className="send-button"
                    disabled={busy || !input.trim() || !session}
                  >
                    {busy ? (
                      <LoaderCircle size={17} className="spin" />
                    ) : (
                      <ArrowRight size={18} />
                    )}
                  </button>
                </div>
              </form>
              <p className="composer-note">
                <ShieldCheck size={12} /> Drafts only. You stay in control of
                every message.
              </p>
            </section>

            <section className="results panel">
              <div className="results-heading">
                <div>
                  <div className="tiny-label">CAMPAIGN WORKSPACE</div>
                  <h2>
                    {analyzed
                      ? "Your next opportunities"
                      : "From insight to outreach"}
                  </h2>
                </div>
                <span className="month-badge">
                  {session?.window.campaign_month || "Personal loans"}
                </span>
              </div>
              <div className="tabs" role="tablist">
                {(
                  [
                    ["shortlist", "Shortlist", session?.customers.length],
                    ["drafts", "Drafts", session?.drafts.length],
                    ["exclusions", "Exclusions", session?.exclusions.length],
                    ["trace", "Execution", session?.events.length],
                  ] as const
                ).map(([id, label, count]) => (
                  <button
                    role="tab"
                    aria-selected={tab === id}
                    className={tab === id ? "selected" : ""}
                    key={id}
                    onClick={() => setTab(id)}
                  >
                    {label}
                    <span>{count || 0}</span>
                  </button>
                ))}
              </div>
              {!analyzed ? (
                <div className="empty-state">
                  <div className="orbit">
                    <Users size={35} strokeWidth={1.3} />
                    <span className="orbit-spark">
                      <Sparkles size={17} />
                    </span>
                  </div>
                  <h3>The right opportunity is in your data.</h3>
                  <p>
                    Start a conversation with your copilot.
                    <br />
                    Your shortlist, insights, and message drafts will appear
                    here.
                  </p>
                  <button
                    className="button primary"
                    disabled={busy || !session}
                    onClick={() => void send(prompts[0].text)}
                  >
                    Discover opportunities <ArrowUpRight size={16} />
                  </button>
                  <div className="empty-steps">
                    <span>
                      <Database size={14} /> Retrieve
                    </span>
                    <ChevronRight size={13} />
                    <span>
                      <SlidersHorizontal size={14} /> Understand
                    </span>
                    <ChevronRight size={13} />
                    <span>
                      <MessageCircle size={14} /> Connect
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="filter-strip">
                    <span>
                      <span className="filter-dot" />
                      {session?.filters.city || "All cities"}
                    </span>
                    <span>Top {session?.filters.limit}</span>
                    {!!session?.filters.min_income && (
                      <span>Income ≥ {money(session.filters.min_income)}</span>
                    )}
                    <span className="filter-source">
                      {session?.mode === "openai" ? "OpenAI" : "Offline demo"}
                    </span>
                  </div>
                  {tab === "shortlist" && (
                    <div className="shortlist-body">
                      {session?.customers.length ? (
                        <>
                          <div className="table-wrap">
                            <table>
                              <thead>
                                <tr>
                                  <th>CUSTOMER</th>
                                  <th>VALUE</th>
                                  <th>PROPENSITY</th>
                                  <th />
                                </tr>
                              </thead>
                              <tbody>
                                {session.customers.map((c, i) => (
                                  <tr
                                    key={c.id}
                                    onClick={() => setSelected(c)}
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") setSelected(c);
                                    }}
                                    aria-label={"View " + c.name}
                                  >
                                    <td>
                                      <div className="customer-cell">
                                        <span
                                          className={"avatar color-" + (i % 4)}
                                        >
                                          {initials(c.name)}
                                        </span>
                                        <div>
                                          <strong>{c.name}</strong>
                                          <small>
                                            {c.city} <span>·</span> {c.id}
                                          </small>
                                        </div>
                                      </div>
                                    </td>
                                    <td>
                                      <span className="score-text">
                                        {c.value_score}
                                      </span>
                                      <div className="score-track">
                                        <i
                                          style={{ width: c.value_score + "%" }}
                                        />
                                      </div>
                                    </td>
                                    <td>
                                      <span className="propensity">
                                        {c.propensity_score}
                                        <small>/100</small>
                                      </span>
                                    </td>
                                    <td>
                                      <ChevronRight size={16} />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <div className="result-footnote">
                            <CircleHelp size={14} />
                            <span>
                              Rank = 40% value + 60% propensity. Select a
                              customer to see the evidence.
                            </span>
                          </div>
                        </>
                      ) : (
                        <NoResults />
                      )}
                    </div>
                  )}
                  {tab === "drafts" && (
                    <div className="draft-list">
                      {session?.drafts.length ? (
                        <>
                          <div className="draft-list-heading">
                            <span>
                              {session.drafts.length} messages awaiting your
                              review
                            </span>
                            <a
                              className="export-link"
                              href={"/api/sessions/" + session.id + "/export"}
                            >
                              <ArrowDownToLine size={14} /> Export CSV
                            </a>
                          </div>
                          {session.drafts.map((d) => (
                            <DraftCard
                              key={d.customer_id + d.message}
                              draft={d}
                              sid={session.id}
                              disabled={busy}
                              onSave={setSession}
                            />
                          ))}
                        </>
                      ) : (
                        <div className="sub-empty">
                          No drafts yet. Ask the copilot to generate messages
                          for this shortlist.
                        </div>
                      )}
                    </div>
                  )}
                  {tab === "exclusions" && (
                    <div className="exclusions">
                      <p className="section-explainer">
                        Customers withheld from this campaign. Eligibility and
                        outreach consent are checked independently of ranking.
                      </p>
                      {session?.exclusions.length ? (
                        session.exclusions.map((c) => (
                          <div className="excluded-row" key={c.id}>
                            <div>
                              <strong>{c.name}</strong>
                              <small>
                                {c.city} · {c.id}
                              </small>
                            </div>
                            <div className="reason-tags">
                              {c.exclusion_reasons.map((r) => (
                                <span key={r}>{r}</span>
                              ))}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="sub-empty">
                          No exclusions for the current filters.
                        </div>
                      )}
                    </div>
                  )}
                  {tab === "trace" && (
                    <div className="trace">
                      <p className="section-explainer">
                        Actual tool calls from the latest turn. Expand a step
                        for validated arguments and returned evidence.
                      </p>
                      {session?.events.map((event, i) => (
                        <details key={i}>
                          <summary>
                            <span
                              className={
                                "step-number " +
                                ("error" in event.result ? "failed" : "")
                              }
                            >
                              {"error" in event.result ? (
                                "!"
                              ) : (
                                <Check size={13} />
                              )}
                            </span>
                            <div>
                              <strong>{event.tool.replaceAll("_", " ")}</strong>
                              <small>
                                Step {i + 1} ·{" "}
                                {"error" in event.result
                                  ? "tool error"
                                  : "completed"}
                              </small>
                            </div>
                            <ChevronRight size={16} />
                          </summary>
                          <div className="trace-payload">
                            <span>ARGUMENTS</span>
                            <pre>
                              {JSON.stringify(event.arguments, null, 2)}
                            </pre>
                            <span>RESULT</span>
                            <pre>{JSON.stringify(event.result, null, 2)}</pre>
                          </div>
                        </details>
                      ))}
                      {!session?.events.length && (
                        <div className="sub-empty">
                          No tools were called in the latest turn.
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
              {analyzed && (
                <div className="window-note">
                  <Database size={12} /> Features: {session?.window.start} to{" "}
                  {session?.window.end_exclusive} (exclusive) · synthetic data
                </div>
              )}
            </section>
          </div>
          <footer>
            <span>
              <Leaf size={14} /> Built for better relationships.
            </span>
            <span>
              Demo environment · Heuristic scores are not credit decisions.
            </span>
          </footer>
        </main>
      </div>
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <section
            className="detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Customer evidence"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              aria-label="Close customer details"
              onClick={() => setSelected(null)}
            >
              <X size={20} />
            </button>
            <div className="tiny-label">THE PERSON BEHIND THE SCORE</div>
            <div className="detail-title">
              <span className="avatar">{initials(selected.name)}</span>
              <div>
                <h2>{selected.name}</h2>
                <p>
                  {selected.city} · {selected.id}
                </p>
              </div>
            </div>
            <div className="detail-metrics">
              <div>
                <small>Value score</small>
                <strong>
                  {selected.value_score}
                  <em>/100</em>
                </strong>
              </div>
              <div>
                <small>Propensity score</small>
                <strong>
                  {selected.propensity_score}
                  <em>/100</em>
                </strong>
              </div>
              <div>
                <small>Combined rank</small>
                <strong>{selected.rank_score}</strong>
              </div>
            </div>
            <h3>Why this customer?</h3>
            <ul className="evidence">
              {selected.evidence.map((e) => (
                <li key={e}>
                  <Check size={14} />
                  {e}
                </li>
              ))}
            </ul>
            <div className="product-fit">
              <ShieldCheck size={20} />
              <div>
                <strong>{selected.product?.name}</strong>
                <p>
                  Meets demo income and tenure criteria. WhatsApp consent
                  recorded.
                </p>
              </div>
            </div>
            <h3>Transparent score breakdown</h3>
            <div className="breakdowns">
              <Breakdown title="Customer value" parts={selected.value_parts} />
              <Breakdown
                title="Propensity heuristic"
                parts={selected.propensity_parts}
              />
            </div>
            <p className="section-explainer">
              A prioritization signal, not a calibrated probability. Eligibility
              is illustrative; actual underwriting is outside this demo.
            </p>
          </section>
        </div>
      )}
      {showCatalog && (
        <div className="modal-backdrop" onClick={() => setShowCatalog(false)}>
          <section
            className="detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Product catalog"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              aria-label="Close product catalog"
              onClick={() => setShowCatalog(false)}
            >
              <X size={20} />
            </button>
            <div className="tiny-label">FICTIONAL PRODUCT CATALOG</div>
            <h2>Personal loans, with a clear fit.</h2>
            <p className="section-explainer">
              Illustrative demo terms. These are not live bank offers.
            </p>
            {overview?.products.map((p) => (
              <div className="catalog-product" key={p.id}>
                <h3>{p.name}</h3>
                <dl>
                  <dt>Minimum monthly salary</dt>
                  <dd>{money(p.min_income)}</dd>
                  <dt>Minimum relationship</dt>
                  <dd>{p.min_tenure} months</dd>
                  <dt>Catalog maximum</dt>
                  <dd>{money(p.max_amount)}</dd>
                  <dt>Illustrative annual rate</dt>
                  <dd>{p.annual_rate}%</dd>
                </dl>
              </div>
            ))}
            <p className="section-explainer">
              Existing personal loans, overdue flags, or missing WhatsApp
              consent exclude customers from outreach.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
function Stat({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="stat">
      <div className="stat-top">
        <span>{label}</span>
        {icon}
      </div>
      <strong>{value}</strong>
      <p>{detail}</p>
    </div>
  );
}
function NoResults() {
  return (
    <div className="sub-empty">
      <Search size={28} />
      <h3>No matching opportunities yet.</h3>
      <p>Try all cities, or lower the minimum income.</p>
    </div>
  );
}
function Breakdown({
  title,
  parts,
}: {
  title: string;
  parts: Record<string, number>;
}) {
  return (
    <div>
      <h4>{title}</h4>
      {Object.entries(parts).map(([k, v]) => (
        <div className="breakdown-row" key={k}>
          <span>{k.replaceAll("_", " ")}</span>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
function DraftCard({
  draft,
  sid,
  onSave,
  disabled,
}: {
  draft: Draft;
  sid: string;
  onSave: (s: Session) => void;
  disabled: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState(draft.message);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      onSave(
        await api<Session>(
          "/sessions/" + sid + "/drafts/" + draft.customer_id,
          "PATCH",
          { message },
        ),
      );
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <article className="draft-card">
      <div className="whatsapp-header">
        <span className="avatar small">{initials(draft.name)}</span>
        <div>
          <strong>{draft.name}</strong>
          <small>
            <MessageCircle size={10} /> WhatsApp draft · {draft.source}
          </small>
        </div>
        <span className="draft-badge">NOT SENT</span>
      </div>
      <div className="whatsapp-body">
        {editing ? (
          <textarea
            aria-label={"Edit message for " + draft.name}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        ) : (
          <div className="message-bubble">
            <p>{draft.message}</p>
            <span>
              <CheckCheck size={14} />
            </span>
          </div>
        )}
      </div>
      <div className="draft-actions">
        <span>{draft.product}</span>
        {editing ? (
          <>
            <button
              disabled={saving || disabled}
              onClick={() => {
                setEditing(false);
                setMessage(draft.message);
              }}
            >
              Cancel
            </button>
            <button disabled={saving || disabled} onClick={() => void save()}>
              {saving ? "Saving…" : "Save draft"}
            </button>
          </>
        ) : (
          <button disabled={disabled} onClick={() => setEditing(true)}>
            Edit message <ArrowUpRight size={12} />
          </button>
        )}
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </article>
  );
}
