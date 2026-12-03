import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  type Asset,
  type Incident,
  type Reading,
  initialCycles,
  loadLocal,
  machineTag,
  machines,
  number,
  readingAt,
  saveLocal,
  seedIncidents,
  status,
  clamp,
  defaultConfig,
} from "./model";
import { Badge, Heading, HealthBadge, Icon, KpiCard, Progress } from "./ui";

const MachineDetail = lazy(() =>
  import("./operations").then((module) => ({ default: module.MachineDetail })),
);
const Alerts = lazy(() => import("./operations").then((module) => ({ default: module.Alerts })));
const BusinessImpact = lazy(() =>
  import("./business").then((module) => ({ default: module.BusinessImpact })),
);
const Simulator = lazy(() =>
  import("./simulator").then((module) => ({ default: module.Simulator })),
);
const FactoryGpt = lazy(() =>
  import("./assistant").then((module) => ({ default: module.FactoryGpt })),
);

const pages = [
  { id: "overview", label: "Factory Overview", icon: "grid" },
  { id: "machines", label: "Machine Detail", icon: "cpu" },
  { id: "alerts", label: "Alerts", icon: "bell" },
  { id: "business", label: "Business Impact", icon: "rupee" },
  { id: "simulator", label: "What-If Simulator", icon: "flask" },
  { id: "gpt", label: "Factory GPT", icon: "spark" },
] as const;
type Page = (typeof pages)[number]["id"];
const getPage = (): Page =>
  pages.find(({ id }) => `#${id}` === window.location.hash)?.id ?? "overview";
const cadence = [0.5, 1, 2, 5, 10];
type Stream = "local" | "live" | "disconnected";
const telemetryEndpoint: string | undefined = import.meta.env?.VITE_TELEMETRY_WS;
const latest = (readings?: Reading[]) => readings?.[readings.length - 1];

function TopNavHeader({
  page,
  alerts,
  playing,
  stream,
  speed,
  onSpeed,
  onToggle,
  onStep,
  onReset,
  onResumeLive,
  onNavigate,
}: {
  page: Page;
  alerts: number;
  playing: boolean;
  stream: Stream;
  speed: number;
  onSpeed: (value: number) => void;
  onToggle: () => void;
  onStep: () => void;
  onReset: () => void;
  onResumeLive?: () => void;
  onNavigate: (value: Page) => void;
}) {
  return (
    <header className="top-header">
      <div className="shell header-main">
        <button
          className="brand"
          onClick={() => onNavigate("overview")}
          aria-label="AI Factory OS home"
        >
          <span className="brand-tile">
            <Icon name="brand" size={24} />
          </span>
          <span>
            <span className="brand-title">
              AI Factory OS <span className="brand-badge">DIGITAL TWIN</span>
            </span>
            <span className="brand-subtitle">Predictive Maintenance &amp; Asset Intelligence</span>
          </span>
        </button>
        <div className="header-controls">
          {onResumeLive ? (
            <button
              className="return-live"
              onClick={onResumeLive}
              title="Stop local replay and resume following the WebSocket feed"
            >
              <Badge className="stream-badge" tone="blue">
                <Icon name="radio" size={12} /> RETURN TO LIVE
              </Badge>
            </button>
          ) : (
            <Badge
              className={`stream-badge ${stream !== "disconnected" ? "pulsing" : ""}`}
              tone={stream === "disconnected" ? "idle" : "normal"}
              dot
            >
              {stream === "live"
                ? "LIVE STREAM"
                : stream === "local"
                  ? "LOCAL REPLAY"
                  : "DISCONNECTED"}
            </Badge>
          )}
          <span className="transport-divider" />
          <div className="transport" aria-label="Replay transport">
            <button
              aria-label={playing ? "Pause replay" : "Play replay"}
              title={playing ? "Pause replay" : "Play replay"}
              className="transport-primary"
              onClick={onToggle}
            >
              <Icon name={playing ? "pause" : "play"} size={16} />
            </button>
            <button aria-label="Step one cycle" title="Step +1 cycle" onClick={onStep}>
              <Icon name="step" size={16} />
            </button>
            <button aria-label="Reset to cycle one" title="Reset to cycle 1" onClick={onReset}>
              <Icon name="reset" size={16} />
            </button>
            <label className="speed-control">
              <span className="sr-only">Replay speed</span>
              <select value={speed} onChange={(event) => onSpeed(Number(event.target.value))}>
                {cadence.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate.toFixed(1)}×
                  </option>
                ))}
              </select>
              <Icon name="chevron" size={12} />
            </label>
          </div>
        </div>
      </div>
      <div className="nav-band">
        <nav className="shell navigation" aria-label="Main navigation">
          {pages.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={page === item.id ? "page" : undefined}
              onClick={(event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                onNavigate(item.id);
              }}
            >
              <Icon name={item.icon} size={16} />
              <span>{item.label}</span>
              {item.id === "alerts" && alerts > 0 && <span className="nav-count">{alerts}</span>}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

function MachineCard({
  asset,
  onJump,
  onInspect,
}: {
  asset: Asset;
  onJump: () => void;
  onInspect: () => void;
}) {
  const { machine, reading } = asset;
  const tone = status(reading.health);
  return (
    <article className={`panel machine-card state-${tone}`}>
      <div className="machine-card-head">
        <div className="machine-ident">
          <span className="icon-tile machine-icon tone-blue">
            <Icon name={machine.icon} size={21} />
          </span>
          <div>
            <div className="machine-name">
              <h3>{machine.name}</h3>
              <span className="machine-id mono">{machineTag(machine.id)}</span>
            </div>
            <p>
              {machine.type} <span>·</span> {machine.floor}
            </p>
          </div>
        </div>
        <HealthBadge health={reading.health} compact />
      </div>
      <div className="health-block">
        <div>
          <span>Health Score</span>
          <strong className={`mono tone-text tone-${tone}`}>{reading.health}%</strong>
        </div>
        <Progress value={reading.health} tone={tone} label={`${machine.name} health score`} />
      </div>
      <div className="metrics-well">
        <div>
          <span>Predicted RUL</span>
          <strong className="mono">
            {reading.rul} <small>cyc</small>
          </strong>
        </div>
        <div>
          <span>Anomaly</span>
          <strong className={`mono ${reading.anomaly > 0.7 ? "tone-text tone-critical" : ""}`}>
            {reading.anomaly.toFixed(2)}
          </strong>
        </div>
        <div>
          <span>Cycle</span>
          <strong className="mono">
            {reading.cycle}
            <small> / {machine.total}</small>
          </strong>
        </div>
      </div>
      <div className="trajectory">
        <span>
          <Icon name="layers" size={13} /> Replay Engine <strong>#{machine.engine}</strong>
        </span>
        <span className="mono">
          {Math.round((reading.cycle / machine.total) * 100)}% of trajectory
        </span>
      </div>
      <div className="machine-actions">
        <button className="btn btn-warning" onClick={onJump}>
          <Icon name="flame" size={15} /> Jump to Cycle {machine.jump}
        </button>
        <button
          className="btn btn-inspect"
          onClick={onInspect}
          aria-label={`Inspect ${machine.name}`}
        >
          Inspect <Icon name="arrow" size={15} />
        </button>
      </div>
    </article>
  );
}

function Overview({
  assets,
  stream,
  onJump,
  onInspect,
}: {
  assets: Asset[];
  stream: Stream;
  onJump: (id: number, cycle: number) => void;
  onInspect: (id: number) => void;
}) {
  const mean = assets.reduce((sum, a) => sum + a.reading.health, 0) / assets.length;
  const rul = Math.round(assets.reduce((sum, a) => sum + a.reading.rul, 0) / assets.length);
  const critical = assets.filter((a) => status(a.reading.health) === "critical").length;
  const warning = assets.filter(
    (a) => status(a.reading.health) === "warning" && a.reading.rul < 50,
  ).length;
  return (
    <div className="overview">
      <div className="overview-hero">
        <div className="hero-signal" aria-hidden="true">
          <svg viewBox="0 0 460 114" preserveAspectRatio="none">
            <defs>
              <linearGradient id="hero-trace">
                <stop stopColor="var(--brand)" stopOpacity="0" />
                <stop offset=".48" stopColor="var(--brand-soft)" stopOpacity=".54" />
                <stop offset="1" stopColor="var(--brand)" stopOpacity=".05" />
              </linearGradient>
              <linearGradient id="hero-fill" x2="0" y2="1">
                <stop stopColor="var(--brand)" stopOpacity=".19" />
                <stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 79h65l12-9 9 14 10-5h39l15-23 11 34 14-11h24l17-18 10 9 15-23 12 39 12-7h27l11-13 10 5 13-34 13 55 16-13h23l13-10 13 10h57V114H0Z"
              fill="url(#hero-fill)"
            />
            <path
              d="M0 79h65l12-9 9 14 10-5h39l15-23 11 34 14-11h24l17-18 10 9 15-23 12 39 12-7h27l11-13 10 5 13-34 13 55 16-13h23l13-10 13 10h57"
              fill="none"
              stroke="url(#hero-trace)"
              strokeWidth="1.6"
            />
          </svg>
        </div>
        <Heading
          kicker="OPERATIONS CENTER"
          title="Factory Overview"
          subtitle="Real-time fleet health, predictive maintenance, and asset telemetry."
          aside={
            <div className="dataset-pill">
              <span className="icon-tile small tone-blue">
                <Icon name="database" size={16} />
              </span>
              <span>
                <small>{stream === "live" ? "TELEMETRY SOURCE" : "REPLAY REFERENCE"}</small>
                <strong>NASA C-MAPSS FD001</strong>
              </span>
            </div>
          }
        />
      </div>
      <div className="kpi-grid four">
        <KpiCard
          title="Fleet Health Index"
          value={`${mean.toFixed(1)}%`}
          hint={
            <>
              Target: <strong>&gt;85%</strong>
            </>
          }
          icon="activity"
          tone={status(mean)}
          progress={mean}
        />
        <KpiCard
          title="Critical Alerts"
          value={critical}
          unit="/ 6 machines"
          hint={critical ? "Immediate maintenance required" : "No critical assets"}
          icon="shield"
          tone={critical ? "critical" : "normal"}
          valueTone={critical ? "critical" : undefined}
        />
        <KpiCard
          title="Early Warnings"
          value={warning}
          unit={warning === 1 ? "machine" : "machines"}
          hint="Predicted RUL < 50 cycles"
          icon="warning"
          tone="warning"
          valueTone={warning ? "warning" : undefined}
        />
        <KpiCard
          title="Average Fleet RUL"
          value={rul}
          unit="cycles"
          hint="Piecewise linear · capped at 125"
          icon="clock"
          tone="violet"
        />
      </div>
      <section className="fleet-section" aria-labelledby="fleet-title">
        <div className="fleet-heading">
          <div>
            <div className="section-title">
              <span className="section-icon">
                <Icon name="radio" size={21} />
              </span>
              <h2 id="fleet-title">Factory Floor Telemetry</h2>
              <Badge className="asset-count">6 ASSETS</Badge>
            </div>
            <p>
              {stream === "live"
                ? "Digital twins following the live telemetry feed"
                : "Digital twin replay · C-MAPSS–style DEMO-HOLDOUT trajectories"}
            </p>
          </div>
          <Badge className="engine-badge mono">
            <Icon name="layers" size={14} /> <span>Replay Engines</span> #3, #15, #21, #22, #24, #52
          </Badge>
        </div>
        <div className="machine-grid">
          {assets.map((asset) => (
            <MachineCard
              key={asset.machine.id}
              asset={asset}
              onJump={() => onJump(asset.machine.id, asset.machine.jump)}
              onInspect={() => onInspect(asset.machine.id)}
            />
          ))}
        </div>
        <div className="fleet-footer">
          <span>
            <Icon name="info" size={14} /> RUL = Remaining Useful Life
          </span>
          <div>
            <span className="tone-normal">
              <i className="dot" /> Healthy ≥60%
            </span>
            <span className="tone-warning">
              <i className="dot" /> Warning 30–59%
            </span>
            <span className="tone-critical">
              <i className="dot" /> Critical &lt;30%
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

function decodeMessage(data: unknown): Record<number, Reading> | null {
  if (typeof data !== "string") return null;
  try {
    const payload: unknown = JSON.parse(data);
    if (
      !payload ||
      typeof payload !== "object" ||
      !("assets" in payload) ||
      !Array.isArray(payload.assets)
    )
      return null;
    const result: Record<number, Reading> = {};
    for (const raw of payload.assets) {
      if (!raw || typeof raw !== "object") continue;
      const { id, cycle, health, rul, anomaly, risk } = raw;
      const machine = machines.find((entry) => entry.id === id);
      if (
        !machine ||
        ![cycle, health, rul, anomaly, risk].every(
          (value) => typeof value === "number" && Number.isFinite(value),
        )
      )
        continue;
      result[machine.id] = {
        cycle: clamp(Math.round(cycle), 1, machine.total),
        health: clamp(Math.round(health), 0, 100),
        rul: clamp(Math.round(rul), 0, 125),
        anomaly: clamp(anomaly, 0, 1),
        risk: clamp(risk, 0, 1),
      };
    }
    return Object.keys(result).length ? result : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [page, setPage] = useState(getPage);
  const [selected, setSelected] = useState(3);
  const [cycles, setCycles] = useState(initialCycles);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [connection, setConnection] = useState<Stream>(
    telemetryEndpoint ? "disconnected" : "local",
  );
  const [following, setFollowing] = useState(true);
  const [samples, setSamples] = useState<Record<number, Reading[]>>({});
  const [incidents, setIncidents] = useState(() => loadLocal("incidents", seedIncidents));
  const [config, setConfig] = useState(() => loadLocal("config", defaultConfig));
  const [toast, setToast] = useState("");
  const priorStatus = useRef(machines.map((machine) => status(machine.health)));
  const stream = following ? connection : "local";
  const live = stream === "live";
  const assets = machines.map((machine, i) => ({
    machine,
    reading: (live ? latest(samples[machine.id]) : undefined) ?? readingAt(machine, cycles[i]),
  }));
  const unresolved = incidents.filter((incident) => !incident.notes).length;
  useEffect(() => {
    const sync = () => {
      setPage(getPage());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    document.title = `${pages.find((item) => item.id === page)?.label} · AI Factory OS`;
  }, [page]);
  useEffect(() => {
    if (!telemetryEndpoint) return;
    let socket: WebSocket;
    try {
      const url = new URL(telemetryEndpoint, window.location.href);
      if (url.protocol === "https:") url.protocol = "wss:";
      if (url.protocol === "http:") url.protocol = "ws:";
      socket = new WebSocket(url);
    } catch {
      setConnection("disconnected");
      return;
    }
    const close = () => {
      setConnection("disconnected");
      setSamples({});
    };
    socket.addEventListener("close", close);
    socket.addEventListener("error", close);
    socket.addEventListener("message", (event) => {
      const frame = decodeMessage(event.data);
      if (frame) {
        setSamples((previous) => {
          const next = { ...previous };
          for (const [id, reading] of Object.entries(frame)) {
            const key = Number(id);
            const history = previous[key] ?? [];
            const last = latest(history);
            const prefix =
              !last || last.cycle > reading.cycle
                ? []
                : last.cycle === reading.cycle
                  ? history.slice(0, -1)
                  : history.slice(-39);
            next[key] = [...prefix, reading];
          }
          return next;
        });
        setConnection("live");
      }
    });
    return () => {
      socket.removeEventListener("close", close);
      socket.removeEventListener("error", close);
      socket.close();
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setCycles((values) =>
        values.map((cycle, index) => Math.min(cycle + 1, machines[index].total)),
      );
    }, 1500 / speed);
    return () => window.clearInterval(timer);
  }, [playing, speed]);
  useEffect(() => {
    if (!playing || !cycles.every((cycle, i) => cycle >= machines[i].total)) return;
    setPlaying(false);
  }, [cycles, playing]);
  useEffect(() => {
    const current = machines.map((machine, i) => ({
      machine,
      reading: (live ? latest(samples[machine.id]) : undefined) ?? readingAt(machine, cycles[i]),
    }));
    const transitions = current.filter(({ machine, reading }) => {
      const severity = status(reading.health);
      const previous = priorStatus.current[machine.id - 1];
      priorStatus.current[machine.id - 1] = severity;
      return severity !== "normal" && severity !== previous;
    });
    if (!transitions.length) return;
    const date = new Date().toISOString();
    setIncidents((previous) => {
      const fresh: Incident[] = [];
      let nextId = previous.reduce((max, incident) => Math.max(max, incident.id), 1048);
      for (const { machine, reading } of transitions) {
        const severity = status(reading.health);
        if (
          severity === "normal" ||
          previous.some(
            (incident) =>
              incident.machine === machine.id &&
              incident.severity === severity &&
              (!incident.notes || incident.cycle === reading.cycle),
          )
        )
          continue;
        fresh.push({
          id: ++nextId,
          machine: machine.id,
          cycle: reading.cycle,
          severity,
          description:
            severity === "critical"
              ? "Composite health crossed the critical threshold. Review sensor trends and schedule immediate maintenance."
              : "Composite health crossed the warning threshold. Inspect the remaining life and plan service.",
          health: reading.health,
          rul: reading.rul,
          date,
        });
      }
      return fresh.length ? [...fresh.reverse(), ...previous] : previous;
    });
  }, [cycles, live, samples]);
  useEffect(() => {
    saveLocal("incidents", incidents);
  }, [incidents]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const navigate = (section: Page) => {
    if (window.location.hash !== `#${section}`) window.location.hash = section;
    if (section !== page) window.scrollTo(0, 0);
    setPage(section);
  };
  const replayCycles = () => (live ? assets.map(({ reading }) => reading.cycle) : cycles);
  const jump = (id: number, cycle: number) => {
    const m = machines[id - 1];
    const target = clamp(Math.round(cycle), 1, m.total);
    setPlaying(false);
    setFollowing(false);
    setCycles(replayCycles().map((value, i) => (i === id - 1 ? target : value)));
    setToast(`${m.name} moved to cycle ${number(target)}.`);
  };
  const inspect = (id: number) => {
    setSelected(id);
    navigate("machines");
  };
  const active = assets[selected - 1];
  return (
    <div className="app">
      <TopNavHeader
        page={page}
        alerts={unresolved}
        playing={playing}
        stream={stream}
        speed={speed}
        onSpeed={setSpeed}
        onToggle={() => {
          if (!playing) {
            const start = replayCycles();
            setFollowing(false);
            setCycles(
              start.every((cycle, i) => cycle >= machines[i].total) ? machines.map(() => 1) : start,
            );
          }
          setPlaying(!playing);
        }}
        onStep={() => {
          setPlaying(false);
          setFollowing(false);
          setCycles(
            replayCycles().map((cycle, index) => Math.min(cycle + 1, machines[index].total)),
          );
        }}
        onReset={() => {
          setPlaying(false);
          setFollowing(false);
          setCycles(machines.map(() => 1));
          setToast("All replay engines reset to cycle 1.");
        }}
        onResumeLive={
          connection === "live" && !following
            ? () => {
                setPlaying(false);
                setFollowing(true);
              }
            : undefined
        }
        onNavigate={navigate}
      />
      <main className="shell main-content" id="main-content">
        <Suspense
          fallback={
            <div className="empty-state" role="status">
              Loading workspace…
            </div>
          }
        >
          {page === "overview" && (
            <Overview assets={assets} stream={stream} onInspect={inspect} onJump={jump} />
          )}
          {page === "machines" && (
            <MachineDetail
              assets={assets}
              asset={active}
              onSelect={setSelected}
              onJump={jump}
              samples={live ? samples[active.machine.id] : undefined}
            />
          )}
          {page === "alerts" && (
            <Alerts
              incidents={incidents}
              onInspect={inspect}
              notify={setToast}
              onResolve={(id, notes) => {
                setIncidents((all) =>
                  all.map((incident) => (incident.id === id ? { ...incident, notes } : incident)),
                );
                setToast(`Incident #${id} resolved.`);
              }}
            />
          )}
          {page === "business" && (
            <BusinessImpact
              assets={assets}
              asset={active}
              config={config}
              onSelect={setSelected}
              notify={setToast}
              onSave={(next) => {
                const saved = saveLocal("config", next);
                setConfig(next);
                return saved;
              }}
            />
          )}
          {page === "simulator" && <Simulator assets={assets} config={config} notify={setToast} />}
          {page === "gpt" && <FactoryGpt assets={assets} config={config} incidents={incidents} />}
        </Suspense>
      </main>
      <footer className="footer">
        <div className="shell footer-inner">
          <span>
            <Icon name="brand" size={17} /> AI Factory Operating System <b>·</b> Predictive
            Maintenance Digital Twin
          </span>
          <span className="mono">NASA C-MAPSS FD001 + AI4I 2020</span>
        </div>
      </footer>
      <div className="toast-zone" aria-live="polite">
        {toast && (
          <div className="toast">
            <span className="tone-text tone-normal">
              <Icon name="check" size={17} />
            </span>
            {toast}
            <button
              className="plain-icon"
              aria-label="Dismiss notification"
              onClick={() => setToast("")}
            >
              <Icon name="close" size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
