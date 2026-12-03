import { useEffect, useRef, useState } from "react";
import {
  costs,
  dateLabel,
  defaultOverride,
  explain,
  machines,
  money,
  simulate,
  status,
  statusLabel,
  type Asset,
  type Config,
  type Incident,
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
const patterns = [
  {
    name: "HPC Thermal Degradation",
    terms: /thermal|compressor efficiency/i,
    assets: [3],
    symptoms: ["s11 static pressure ↑", "s4 outlet temp ↑", "s12 fuel flow ↓"],
    action: "Inspect HPC stage and schedule planned maintenance.",
  },
  {
    name: "Bleed Valve Leak",
    terms: /bleed valve/i,
    assets: [4],
    symptoms: ["exhaust temperature step", "downstream pressure ↓"],
    action: "Pressure-test the bleed circuit and replace the seal.",
  },
  {
    name: "Spindle Vibration",
    terms: /vibration|chatter/i,
    assets: [1, 6],
    symptoms: ["radial vibration ↑", "tool chatter"],
    action: "Check tool holder concentricity and rebalance spindle.",
  },
  {
    name: "Hydraulic Seal Failure",
    terms: /hydraulic pressure|hydraulic seal/i,
    assets: [2],
    symptoms: ["line pressure ↓", "fluid temperature ↑"],
    action: "Inspect seals and perform a hydraulic pressure hold test.",
  },
  {
    name: "Turbine Blade Creep",
    terms: /blade creep/i,
    assets: [4],
    symptoms: ["outlet temperature ↑", "core speed drift"],
    action: "Inspect blade tolerances during a controlled shutdown.",
  },
] as const;

const stopWords = new Set(
  "what when where which happened is are about the a last time with and or show tell me us in on for to of at by was it do how this search have any".split(
    " ",
  ),
);
function tokens(text: string) {
  return [
    ...new Set(
      text
        .toLowerCase()
        .match(/[a-z\d]+/g)
        ?.filter((token) => token.length > 2 && !stopWords.has(token)) ?? [],
    ),
  ];
}
function matchesFor(query: string, incidents: Incident[]) {
  const words = tokens(query);
  return incidents
    .filter((incident) => incident.notes)
    .map((incident) => {
      const combined =
        `${machines[incident.machine - 1].name} ${incident.description} ${incident.notes}`.toLowerCase();
      const score = words.length
        ? Math.round((words.filter((word) => combined.includes(word)).length / words.length) * 100)
        : 0;
      return { incident, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.incident.id - a.incident.id);
}

type ToolCall = { name: string; details: unknown };
type Answer = { answer: string; tools: ToolCall[] };
type Message = { question: string; response: Answer };
function answerFor(
  question: string,
  assets: Asset[],
  config: Config,
  incidents: Incident[],
): Answer {
  const query = question.trim().toLowerCase();
  const id = Number(query.match(/(?:machine\s*|\bm-?0?)([1-6])\b/)?.[1] ?? 0);
  const asset =
    assets.find(({ machine }) => machine.id === id || query.includes(machine.name.toLowerCase())) ??
    assets[2];
  const { machine, reading } = asset;
  const health: ToolCall = {
    name: `get_machine_health(machine_id=${machine.id})`,
    details: {
      source: "current workspace telemetry",
      machine_id: machine.id,
      machine: machine.name,
      cycle: reading.cycle,
      health_pct: reading.health,
      predicted_rul_cycles: reading.rul,
      anomaly_score: Number(reading.anomaly.toFixed(3)),
      failure_risk_pct: Number((reading.risk * 100).toFixed(1)),
      status: statusLabel[status(reading.health)],
    },
  };
  if (/what if|what-if|shut\s*down|simulat|proactive/.test(query)) {
    const duration = Math.min(
      48,
      Math.max(1, Number(query.match(/(\d+)\s*(?:hours?|hrs?|h)\b/)?.[1] ?? 4)),
    );
    const result = simulate(assets, config, 168, {
      [machine.id]: { ...defaultOverride, shutdown: true, duration },
    });
    const savings = result.baseline.total.cost - result.scenario.total.cost;
    return {
      answer: `A ${duration}h planned shutdown for ${machine.name} ${savings >= 0 ? "saves" : "adds"} ${money(Math.abs(savings))} over a 168h modeled horizon. Baseline cost is ${money(result.baseline.total.cost)}, compared with ${money(result.scenario.total.cost)} after intervention. This is a scenario estimate, not a live control action.`,
      tools: [
        {
          name: `run_simulation(machine_id=${machine.id}, shutdown_hours=${duration})`,
          details: {
            horizon_hours: 168,
            baseline_cost_inr: Math.round(result.baseline.total.cost),
            scenario_cost_inr: Math.round(result.scenario.total.cost),
            net_savings_inr: Math.round(savings),
            baseline_unplanned_hours: result.baseline.total.unplanned,
            scenario_unplanned_hours: result.scenario.total.unplanned,
          },
        },
      ],
    };
  }
  if (/exposure|financial impact|daily cost|business impact/.test(query)) {
    const isMachine = Boolean(
      id || assets.some(({ machine: entry }) => query.includes(entry.name.toLowerCase())),
    );
    const rows = (isMachine ? [asset] : assets).map((item) => ({
      machine: item.machine.name,
      daily_exposure_inr: costs(item, config).total,
    }));
    const total = rows.reduce((sum, item) => sum + item.daily_exposure_inr, 0);
    const highest = rows.reduce((a, b) => (a.daily_exposure_inr >= b.daily_exposure_inr ? a : b));
    return {
      answer: `${isMachine ? machine.name : "The fleet"} has modeled daily exposure of ${money(total)} and a 30-day projection of ${money(total * 30)}.${isMachine ? "" : ` ${highest.machine} accounts for the highest daily exposure at ${money(highest.daily_exposure_inr)}.`}`,
      tools: [
        {
          name: `get_business_impact(scope="${isMachine ? machine.name : "fleet"}")`,
          details: { daily_exposure_inr: total, projected_30d_inr: total * 30, assets: rows },
        },
      ],
    };
  }
  if (/last time|similar|incident|vibration|chatter/.test(query)) {
    const matches = matchesFor(question, incidents).slice(0, 3);
    const nearest = matches[0]?.incident;
    return {
      answer: nearest
        ? `The closest resolved match is incident #${nearest.id} on ${machines[nearest.machine - 1].name}. ${nearest.description} The technician recorded: “${nearest.notes}”`
        : "No resolved incident in this workspace matches those terms. Try a sensor symptom such as “high vibration”, “bleed valve”, or “line pressure”.",
      tools: [
        {
          name: "find_similar_incidents(query)",
          details: {
            method: "local keyword overlap",
            query: question,
            matches: matches.map(({ incident, score }) => ({
              incident_id: incident.id,
              machine: machines[incident.machine - 1].name,
              relevance_pct: score,
              resolution: incident.notes,
            })),
          },
        },
      ],
    };
  }
  if (/fail|why|driver|shap|explain/.test(query)) {
    const drivers = explain(reading);
    const leading = drivers.slice().sort((a, b) => a.impact - b.impact)[0];
    return {
      answer: `${machine.name} is ${statusLabel[status(reading.health)].toLowerCase()} at ${reading.health}% health with ${reading.rul} cycles of remaining useful life. The strongest negative modeled feature is ${leading.feature} (${leading.impact.toFixed(2)} cycles). Its anomaly score is ${reading.anomaly.toFixed(3)}, ${reading.anomaly > 0.7 ? "above" : "not above"} the 0.70 alert threshold. ${reading.health < 60 ? "Inspect the asset and plan a service window before failure." : "Continue monitoring the asset for degradation."}`,
      tools: [
        health,
        {
          name: `explain_prediction(machine_id=${machine.id})`,
          details: { source: "illustrative feature attributions", drivers },
        },
      ],
    };
  }
  if (
    id ||
    /health|rul|status|life|cycle|machine|turbine|pump|grinder|conveyor|compressor|cnc/.test(query)
  ) {
    return {
      answer: `${machine.name} is ${statusLabel[status(reading.health)].toLowerCase()} at cycle ${reading.cycle} of ${machine.total}. Its health score is ${reading.health}%, predicted remaining life is ${reading.rul} cycles, and modeled failure probability is ${(reading.risk * 100).toFixed(1)}%.`,
      tools: [health],
    };
  }
  return {
    answer:
      "I can look up asset health and remaining life, explain modeled wear signals, retrieve resolved incidents, calculate INR exposure, or compare a maintenance shutdown against baseline. Pick an example below or name an asset in your question.",
    tools: [],
  };
}

function ToolCallDrawer({ call, first }: { call: ToolCall; first: boolean }) {
  return (
    <details className="tool-call" open={first || undefined}>
      <summary>
        <Icon name="terminal" size={15} />
        <code>{call.name}</code>
        <Icon name="chevron" size={14} />
      </summary>
      <pre>{JSON.stringify(call.details, null, 2)}</pre>
    </details>
  );
}

function Memory({ incidents }: { incidents: Incident[] }) {
  const [input, setInput] = useState("high vibration and chatter");
  const [query, setQuery] = useState(input);
  const matches = matchesFor(query, incidents);
  return (
    <section className="panel content-panel">
      <PanelHeading
        title="Vector Memory Search"
        subtitle="Search resolved incidents by machine and symptom. Demo retrieval uses local keyword overlap."
        aside={
          <Badge tone="violet">
            <Icon name="database" size={14} /> Incident memory
          </Badge>
        }
      />
      <form
        className="memory-search"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(input.trim());
        }}
      >
        <input
          aria-label="Search resolved incidents"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="e.g. vibration, chatter, pressure drift"
          required
        />
        <button className="btn btn-primary" type="submit">
          <Icon name="search" size={16} /> Vector Search
        </button>
      </form>
      <div className="section-label">
        {matches.length} {matches.length === 1 ? "MATCH" : "MATCHES"} {query && <>FOR “{query}”</>}
      </div>
      {matches.length ? (
        <div className="equal-grid memory-grid">
          {matches.map(({ incident, score }) => (
            <article className="memory-card" key={incident.id}>
              <div>
                <div>
                  <h3>{machines[incident.machine - 1].name}</h3>
                  <small className="mono">INCIDENT #{incident.id}</small>
                </div>
                <Badge tone="blue" className="mono">
                  {score}% Match
                </Badge>
              </div>
              <SeverityBadge severity={incident.severity} />
              <p>{incident.description}</p>
              <div className="resolution-box">
                <strong>
                  <Icon name="check" size={15} /> Resolution Applied
                </strong>
                <p>{incident.notes}</p>
              </div>
              <small>{dateLabel(incident.date)}</small>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Icon name="search" size={24} />
          <strong>No matching incidents</strong>
          <p>Try a different symptom, sensor, or machine name.</p>
        </div>
      )}
    </section>
  );
}

function Patterns({ incidents }: { incidents: Incident[] }) {
  return (
    <section className="panel content-panel">
      <PanelHeading
        title="Discovered Failure Patterns"
        subtitle="Known failure signatures matched against the workspace incident register."
      />
      <div className="preset-grid">
        {patterns.map((pattern) => {
          const observed = incidents.filter(
            (incident) =>
              pattern.assets.some((id) => id === incident.machine) &&
              pattern.terms.test(incident.description),
          ).length;
          return (
            <article className="pattern-card" key={pattern.name}>
              <div>
                <span className="icon-tile small tone-violet">
                  <Icon name="activity" size={17} />
                </span>
                <Badge tone="violet" className="mono">
                  {observed} {observed === 1 ? "EVENT" : "EVENTS"}
                </Badge>
              </div>
              <h3 className="mono">{pattern.name.toUpperCase()}</h3>
              <div className="pattern-group">
                <small>AFFECTED MACHINES</small>
                <div>
                  {pattern.assets.map((id) => (
                    <Badge key={id}>{machines[id - 1].name}</Badge>
                  ))}
                </div>
              </div>
              <div className="pattern-group">
                <small>COMMON SENSOR SYMPTOMS</small>
                <div>
                  {pattern.symptoms.map((symptom) => (
                    <Badge tone="critical" key={symptom}>
                      {symptom}
                    </Badge>
                  ))}
                </div>
              </div>
              <p className="mono tone-text tone-normal">
                <Icon name="check" size={15} /> {pattern.action}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function FactoryGpt({
  assets,
  config,
  incidents,
}: {
  assets: Asset[];
  config: Config;
  incidents: Incident[];
}) {
  const [view, setView] = useState<View>("chat");
  const [messages, setMessages] = useState<Message[]>(() => [
    { question: prompts[0], response: answerFor(prompts[0], assets, config, incidents) },
  ]);
  const [input, setInput] = useState("");
  const thread = useRef<HTMLDivElement>(null);
  const previousCount = useRef(1);
  useEffect(() => {
    if (thread.current && previousCount.current < messages.length)
      thread.current.scrollTop = thread.current.scrollHeight;
    previousCount.current = messages.length;
  }, [messages.length]);
  const send = (question: string) => {
    const clean = question.trim();
    if (!clean) return;
    setMessages((all) => [
      ...all,
      { question: clean, response: answerFor(clean, assets, config, incidents) },
    ]);
    setInput("");
  };
  return (
    <div className="stack screen-enter">
      <Heading
        kicker="OPERATOR ASSISTANT"
        title="Factory GPT Assistant"
        subtitle="Ask questions grounded in the current fleet readings, incident register, and engineering models."
        aside={
          <Badge tone="violet">
            <Icon name="spark" size={15} /> RAG + Tool Calling demo
          </Badge>
        }
      />
      <Segments items={views} active={view} onChange={setView} label="Assistant workspace" />
      {view === "chat" && (
        <section className="panel content-panel chat-panel">
          <PanelHeading
            title="Assistant Dialogue"
            subtitle="Local tool responses · inputs and calculations exposed below"
            aside={
              <Badge tone="normal" dot>
                Workspace connected
              </Badge>
            }
          />
          <div className="chat-thread" ref={thread} role="log" aria-label="Assistant conversation">
            {messages.map(({ question, response }, i) => (
              <div className="exchange" key={i}>
                <div className="chat-line operator">
                  <div>
                    <small>OPERATOR</small>
                    <p>{question}</p>
                  </div>
                  <span className="icon-tile small tone-idle">
                    <Icon name="user" size={16} />
                  </span>
                </div>
                <div className="chat-line ai">
                  <span className="icon-tile small tone-violet">
                    <Icon name="spark" size={17} />
                  </span>
                  <div>
                    <small>FACTORY GPT</small>
                    {response.tools.length > 0 && (
                      <div className="tool-stack">
                        <span>
                          BACKEND TOOLS INVOKED <b>· LOCAL DEMO</b>
                        </span>
                        {response.tools.map((call, index) => (
                          <ToolCallDrawer key={call.name} call={call} first={index === 0} />
                        ))}
                      </div>
                    )}
                    <p>{response.answer}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="chat-compose">
            <div className="section-label">
              <Icon name="bolt" size={14} /> QUICK ASK
            </div>
            <div className="quick-prompts">
              {prompts.map((prompt) => (
                <button type="button" className="btn" onClick={() => send(prompt)} key={prompt}>
                  {prompt}
                </button>
              ))}
            </div>
            <form
              className="prompt-form"
              onSubmit={(event) => {
                event.preventDefault();
                send(input);
              }}
            >
              <input
                aria-label="Ask Factory GPT"
                placeholder="Ask about asset health, incidents, or financial exposure…"
                value={input}
                maxLength={500}
                onChange={(event) => setInput(event.target.value)}
              />
              <button className="btn btn-primary" type="submit" disabled={!input.trim()}>
                <Icon name="send" size={17} /> Send
              </button>
            </form>
          </div>
        </section>
      )}
      {view === "memory" && <Memory incidents={incidents} />}
      {view === "patterns" && <Patterns incidents={incidents} />}
    </div>
  );
}
