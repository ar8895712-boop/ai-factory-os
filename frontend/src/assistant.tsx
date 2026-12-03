import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import {
  dateLabel,
  type FailurePattern,
  type SimilarIncidentMatch,
  type ToolCallRecord,
} from "./model";
import { Badge, Heading, Icon, PanelHeading, Segments, SeverityBadge } from "./ui";

const views = [
  { value: "chat", label: "Assistant Dialogue" },
  { value: "memory", label: "Vector Memory Search" },
  { value: "patterns", label: "Discovered Patterns" },
] as const;
type View = (typeof views)[number]["value"];

const prompts = [
  "Why is Machine 3 failing?",
  "What if I shut down Machine 2 for 4 hours?",
  "What happened last time with high vibration and chatter?",
  "What is our total financial exposure across the factory floor?",
  "What is the predicted RUL and status of Turbine-04?",
];

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCallRecord[];
  timestamp?: string;
}

function FormattedAnswer({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div style={{ display: "grid", gap: "6px" }}>
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} style={{ height: 2 }} />;
        const clean = line.replace(/^###\s+/, "");
        const isHeading = line.startsWith("### ");
        const parts = clean.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((seg, sIdx) => {
          if (seg.startsWith("**") && seg.endsWith("**")) {
            return (
              <strong key={sIdx} style={{ color: "var(--text)", fontWeight: 650 }}>
                {seg.slice(2, -2)}
              </strong>
            );
          }
          if (seg.startsWith("`") && seg.endsWith("`")) {
            return (
              <code
                key={sIdx}
                className="mono"
                style={{
                  color: "var(--brand-soft)",
                  background: "var(--well)",
                  padding: "1px 5px",
                  borderRadius: 4,
                  fontSize: "0.92em",
                }}
              >
                {seg.slice(1, -1)}
              </code>
            );
          }
          return <span key={sIdx}>{seg}</span>;
        });
        if (isHeading) {
          return (
            <strong
              key={idx}
              style={{ color: "var(--brand-bright)", fontSize: 13, marginTop: 2 }}
            >
              {parts}
            </strong>
          );
        }
        return (
          <p key={idx} style={{ margin: 0, lineHeight: 1.5 }}>
            {parts}
          </p>
        );
      })}
    </div>
  );
}

function ToolCallDrawer({ call, first }: { call: ToolCallRecord; first: boolean }) {
  const argString = Object.entries(call.arguments ?? {})
    .map(([k, v]) => `${k}=${typeof v === "string" ? `"${v}"` : String(v)}`)
    .join(", ");
  return (
    <details className="tool-call" open={first || undefined}>
      <summary>
        <Icon name="terminal" size={15} />
        <code>{`${call.tool_name}(${argString})`}</code>
        <Icon name="chevron" size={14} />
      </summary>
      <pre>{JSON.stringify(call.result, null, 2)}</pre>
    </details>
  );
}

function Memory() {
  const [input, setInput] = useState("pressure spike and valve leak");
  const [query, setQuery] = useState(input);
  const [matches, setMatches] = useState<SimilarIncidentMatch[]>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setLoading(true);
    setQuery(clean);
    try {
      const res = await api.searchMemory(clean, 6);
      setMatches(Array.isArray(res) ? res : []);
    } catch (error) {
      console.error("Memory search failed:", error);
      setMatches([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runSearch("pressure spike and valve leak");
  }, [runSearch]);

  return (
    <section className="panel content-panel">
      <PanelHeading
        title="Vector Memory Search"
        subtitle="Semantic 384-dimensional cosine similarity search over historical factory incidents."
        aside={
          <Badge tone="violet">
            <Icon name="database" size={14} /> Vector Incident Memory
          </Badge>
        }
      />
      <form
        className="memory-search"
        onSubmit={(event) => {
          event.preventDefault();
          void runSearch(input);
        }}
      >
        <input
          aria-label="Search resolved incidents"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="e.g. compressor surge, spindle vibration, hydraulic seal..."
          required
        />
        <button className="btn btn-primary" type="submit" disabled={loading}>
          <Icon name="search" size={16} /> {loading ? "Searching…" : "Vector Search"}
        </button>
      </form>
      <div className="section-label">
        {matches.length} {matches.length === 1 ? "MATCH" : "MATCHES"} {query && <>FOR “{query}”</>}
      </div>
      {matches.length ? (
        <div className="equal-grid memory-grid">
          {matches.map((m) => (
            <article className="memory-card" key={m.incident_id}>
              <div>
                <div>
                  <h3>{m.machine_name}</h3>
                  <small className="mono">INCIDENT #{m.incident_id}</small>
                </div>
                <Badge tone="blue" className="mono">
                  {Math.max(0, m.similarity_score * 100).toFixed(1)}% Match
                </Badge>
              </div>
              <SeverityBadge severity={m.severity} />
              <p>{m.description}</p>
              {m.resolution_notes && (
                <div className="resolution-box">
                  <strong>
                    <Icon name="check" size={15} /> Resolution Applied
                  </strong>
                  <p>{m.resolution_notes}</p>
                </div>
              )}
              <small className="mono">
                Action: {m.action_taken ?? "inspected"} · {dateLabel(m.timestamp)}
              </small>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Icon name="search" size={24} />
          <strong>{loading ? "Searching vector memory…" : "No matching incidents"}</strong>
          <p>Try a different symptom, sensor, or machine name.</p>
        </div>
      )}
    </section>
  );
}

function Patterns() {
  const [patterns, setPatterns] = useState<FailurePattern[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getFailurePatterns()
      .then((res) => setPatterns(Array.isArray(res) ? res : []))
      .catch((error) => console.error("Failed to load patterns:", error))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="panel content-panel">
      <PanelHeading
        title="Discovered Failure Patterns"
        subtitle="Recurring failure signatures aggregated from SQLite historical incident records."
      />
      {patterns.length ? (
        <div className="preset-grid">
          {patterns.map((pattern) => (
            <article className="pattern-card" key={pattern.category}>
              <div>
                <span className="icon-tile small tone-violet">
                  <Icon name="activity" size={17} />
                </span>
                <Badge tone="violet" className="mono">
                  {pattern.frequency} {pattern.frequency === 1 ? "EVENT" : "EVENTS"}
                </Badge>
              </div>
              <h3 className="mono">{pattern.category.replace(/_/g, " ").toUpperCase()}</h3>
              <div className="pattern-group">
                <small>AFFECTED MACHINES</small>
                <div>
                  {pattern.affected_machines.map((name) => (
                    <Badge key={name}>{name}</Badge>
                  ))}
                </div>
              </div>
              <div className="pattern-group">
                <small>COMMON SENSOR SYMPTOMS</small>
                <div>
                  {pattern.common_symptoms.map((symptom) => (
                    <Badge tone="critical" key={symptom}>
                      {symptom}
                    </Badge>
                  ))}
                </div>
              </div>
              <p className="mono tone-text tone-normal">
                <Icon name="check" size={15} /> {pattern.recommended_action}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Icon name="layers" size={23} />
          <strong>{loading ? "Aggregating failure signatures…" : "No failure patterns recorded"}</strong>
        </div>
      )}
    </section>
  );
}

export function FactoryGpt() {
  const [view, setView] = useState<View>("chat");
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: "assistant",
      content:
        "Hello! I am **Factory GPT**, your asset reliability AI assistant.\n\n" +
        "I query your live **6-machine Digital Twin**, **XGBoost + TreeSHAP models**, " +
        "**SimPy What-If engine**, and **384-d Vector Incident Memory**.\n\n" +
        "I never guess numbers—every figure comes from verified backend tools.",
      toolCalls: [],
      timestamp: new Date().toLocaleTimeString(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const thread = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (thread.current) {
      thread.current.scrollTop = thread.current.scrollHeight;
    }
  }, [messages.length, loading]);

  const send = async (question: string) => {
    const clean = question.trim();
    if (!clean || loading) return;

    const historyPayload = messages.slice(-4).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((all) => [
      ...all,
      { role: "user", content: clean, timestamp: new Date().toLocaleTimeString() },
    ]);
    setInput("");
    setLoading(true);

    try {
      const reply = await api.sendChatMessage(clean, historyPayload);
      setMessages((all) => [
        ...all,
        {
          role: "assistant",
          content: reply.content,
          toolCalls: reply.tool_calls ?? [],
          timestamp: reply.timestamp,
        },
      ]);
    } catch (error) {
      setMessages((all) => [
        ...all,
        {
          role: "assistant",
          content: `⚠️ Could not reach Factory GPT backend: ${(error as Error).message}`,
          toolCalls: [],
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="stack screen-enter">
      <Heading
        kicker="OPERATOR ASSISTANT"
        title="Factory GPT Assistant"
        subtitle="Ask questions grounded in live C-MAPSS telemetry, TreeSHAP drivers, SimPy simulations, and vector memory."
        aside={
          <Badge tone="violet">
            <Icon name="spark" size={15} /> RAG + Autonomous Tool Calling
          </Badge>
        }
      />
      <Segments items={views} active={view} onChange={setView} label="Assistant workspace" />
      {view === "chat" && (
        <section className="panel content-panel chat-panel">
          <PanelHeading
            title="Assistant Dialogue"
            subtitle="Deterministic tool responses · inputs and calculations exposed below"
            aside={
              <Badge tone="normal" dot>
                Backend connected
              </Badge>
            }
          />
          <div className="chat-thread" ref={thread} role="log" aria-label="Assistant conversation">
            <div className="exchange">
              {messages.map((msg, i) =>
                msg.role === "user" ? (
                  <div className="chat-line operator" key={i}>
                    <div>
                      <small>OPERATOR</small>
                      <p>{msg.content}</p>
                    </div>
                    <span className="icon-tile small tone-idle">
                      <Icon name="user" size={16} />
                    </span>
                  </div>
                ) : (
                  <div className="chat-line ai" key={i}>
                    <span className="icon-tile small tone-violet">
                      <Icon name="spark" size={17} />
                    </span>
                    <div>
                      <small>FACTORY GPT</small>
                      {msg.toolCalls && msg.toolCalls.length > 0 && (
                        <div className="tool-stack">
                          <span>
                            BACKEND TOOLS INVOKED <b>· {msg.toolCalls.length} EXECUTED</b>
                          </span>
                          {msg.toolCalls.map((call, index) => (
                            <ToolCallDrawer
                              key={`${call.tool_name}-${index}`}
                              call={call}
                              first={index === 0}
                            />
                          ))}
                        </div>
                      )}
                      <FormattedAnswer text={msg.content} />
                    </div>
                  </div>
                ),
              )}
              {loading && (
                <div className="chat-line ai">
                  <span className="icon-tile small tone-violet">
                    <Icon name="spark" size={17} />
                  </span>
                  <div>
                    <small>FACTORY GPT</small>
                    <p>Querying backend telemetry &amp; executing tools…</p>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="chat-compose">
            <div className="section-label">
              <Icon name="bolt" size={14} /> QUICK ASK
            </div>
            <div className="quick-prompts">
              {prompts.map((prompt) => (
                <button
                  type="button"
                  className="btn"
                  disabled={loading}
                  onClick={() => void send(prompt)}
                  key={prompt}
                >
                  {prompt}
                </button>
              ))}
            </div>
            <form
              className="prompt-form"
              onSubmit={(event) => {
                event.preventDefault();
                void send(input);
              }}
            >
              <input
                aria-label="Ask Factory GPT"
                placeholder="Ask about asset health, failure causes, what-if simulations, or past incidents…"
                value={input}
                maxLength={500}
                onChange={(event) => setInput(event.target.value)}
              />
              <button
                className="btn btn-primary"
                type="submit"
                disabled={!input.trim() || loading}
              >
                <Icon name="send" size={17} /> {loading ? "Thinking…" : "Send"}
              </button>
            </form>
          </div>
        </section>
      )}
      {view === "memory" && <Memory />}
      {view === "patterns" && <Patterns />}
    </div>
  );
}
