import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import {
  clamp,
  machineIcon,
  machineTag,
  number,
  statusTone,
  type IncidentItem,
  type MachineSummary,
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
type Stream = "live" | "disconnected";

function TopNavHeader({
  page,
  alerts,
  playing,
  stream,
  speed,
  busy,
  onSpeed,
  onToggle,
  onStep,
  onReset,
  onNavigate,
}: {
  page: Page;
  alerts: number;
  playing: boolean;
  stream: Stream;
  speed: number;
  busy: boolean;
  onSpeed: (value: number) => void;
  onToggle: () => void;
  onStep: () => void;
  onReset: () => void;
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
          <Badge
            className={`stream-badge ${stream === "live" ? "pulsing" : ""}`}
            tone={stream === "live" ? "normal" : "idle"}
            dot
          >
            {stream === "live" ? "LIVE STREAM" : "DISCONNECTED"}
          </Badge>
          <span className="transport-divider" />
          <div className="transport" aria-label="Replay transport">
            <button
              aria-label={playing ? "Pause replay" : "Play replay"}
              title={playing ? "Pause replay" : "Play replay"}
              className="transport-primary"
              disabled={busy}
              onClick={onToggle}
            >
              <Icon name={playing ? "pause" : "play"} size={16} />
            </button>
            <button
              aria-label="Step one cycle"
              title="Step +1 cycle"
              disabled={busy}
              onClick={onStep}
            >
              <Icon name="step" size={16} />
            </button>
            <button
              aria-label="Reset to cycle one"
              title="Reset to cycle 1"
              disabled={busy}
              onClick={onReset}
            >
              <Icon name="reset" size={16} />
            </button>
            <label className="speed-control">
              <span className="sr-only">Replay speed</span>
              <select
                value={speed}
                disabled={busy}
                onChange={(event) => onSpeed(Number(event.target.value))}
              >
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
  machine,
  onJump,
  onInspect,
}: {
  machine: MachineSummary;
  onJump: (cycle: number) => void;
  onInspect: () => void;
}) {
  const health = machine.health_score ?? 100;
  const rul = machine.rul_predicted ?? 125;
  const anomaly = machine.anomaly_score ?? 0.05;
  const cycle = machine.current_cycle ?? 1;
  const maxCycle = machine.max_cycle ?? 180;
  const jumpCycle = Math.max(1, maxCycle - 15);
  const tone = statusTone(health, machine.status);
  const cardState = tone === "idle" ? "normal" : tone;

  return (
    <article className={`panel machine-card state-${cardState}`}>
      <div className="machine-card-head">
        <div className="machine-ident">
          <span className="icon-tile machine-icon tone-blue">
            <Icon name={machineIcon(machine)} size={21} />
          </span>
          <div>
            <div className="machine-name">
              <h3>{machine.name}</h3>
              <span className="machine-id mono">{machineTag(machine.id)}</span>
            </div>
            <p>
              {machine.type} <span>·</span> {machine.location}
            </p>
          </div>
        </div>
        <HealthBadge health={health} status={machine.status} compact />
      </div>
      <div className="health-block">
        <div>
          <span>Health Score</span>
          <strong className={`mono tone-text tone-${tone}`}>{health.toFixed(1)}%</strong>
        </div>
        <Progress value={health} tone={tone} label={`${machine.name} health score`} />
      </div>
      <div className="metrics-well">
        <div>
          <span>Predicted RUL</span>
          <strong className="mono">
            {rul.toFixed(0)} <small>cyc</small>
          </strong>
        </div>
        <div>
          <span>Anomaly</span>
          <strong className={`mono ${anomaly > 0.7 ? "tone-text tone-critical" : ""}`}>
            {anomaly.toFixed(2)}
          </strong>
        </div>
        <div>
          <span>Cycle</span>
          <strong className="mono">
            {cycle}
            <small> / {maxCycle}</small>
          </strong>
        </div>
      </div>
      <div className="trajectory">
        <span>
          <Icon name="layers" size={13} /> Replay Engine <strong>#{machine.demo_engine_id ?? 3}</strong>
        </span>
        <span className="mono">
          {Math.min(100, Math.round((cycle / Math.max(1, maxCycle)) * 100))}% of trajectory
        </span>
      </div>
      <div className="machine-actions">
        <button className="btn btn-warning" onClick={() => onJump(jumpCycle)}>
          <Icon name="flame" size={15} /> Jump to Cycle {jumpCycle}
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
  machines,
  stream,
  onJump,
  onInspect,
}: {
  machines: MachineSummary[];
  stream: Stream;
  onJump: (id: number, cycle: number) => void;
  onInspect: (id: number) => void;
}) {
  const count = machines.length;
  const mean = count
    ? machines.reduce((sum, m) => sum + (m.health_score ?? 100), 0) / count
    : 100;
  const rul = count
    ? Math.round(machines.reduce((sum, m) => sum + (m.rul_predicted ?? 125), 0) / count)
    : 125;
  const critical = machines.filter(
    (m) => m.status === "critical" || m.status === "failed" || m.health_score < 30,
  ).length;
  const warning = machines.filter(
    (m) =>
      m.status !== "critical" &&
      m.status !== "failed" &&
      m.health_score >= 30 &&
      (m.status === "warning" || m.health_score < 60 || m.rul_predicted < 50),
  ).length;
  const engineList = machines
    .map((m) => `#${m.demo_engine_id ?? m.id}`)
    .join(", ");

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
                <small>{stream === "live" ? "LIVE BACKEND FEED" : "C-MAPSS HOLDOUT"}</small>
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
          tone={statusTone(mean)}
          progress={mean}
        />
        <KpiCard
          title="Critical Alerts"
          value={critical}
          unit={`/ ${count || 6} machines`}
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
              <Badge className="asset-count">{count || 6} ASSETS</Badge>
            </div>
            <p>Live digital twins streaming unseen C-MAPSS DEMO-HOLDOUT trajectories</p>
          </div>
          {engineList && (
            <Badge className="engine-badge mono">
              <Icon name="layers" size={14} /> <span>Replay Engines</span> {engineList}
            </Badge>
          )}
        </div>
        {count ? (
          <div className="machine-grid">
            {machines.map((machine) => (
              <MachineCard
                key={machine.id}
                machine={machine}
                onJump={(targetCycle) => onJump(machine.id, targetCycle)}
                onInspect={() => onInspect(machine.id)}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Icon name="radio" size={23} />
            <strong>Connecting to Digital Twin Engine…</strong>
            <p>Ensure FastAPI backend is running on port 8000.</p>
          </div>
        )}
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

export default function App() {
  const [page, setPage] = useState(getPage);
  const [selected, setSelected] = useState(1);
  const [machines, setMachines] = useState<MachineSummary[]>([]);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stream, setStream] = useState<Stream>("disconnected");
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [toast, setToast] = useState("");
  const wsRef = useRef<WebSocket | null>(null);

  const loadAlerts = useCallback(async () => {
    try {
      const list = await api.getAlerts({ limit: 100 });
      setIncidents(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("Failed to fetch alerts:", error);
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const status = await api.getSimulationStatus();
      if (Array.isArray(status.machines_summary)) {
        setMachines(status.machines_summary);
        setSelected((current) =>
          status.machines_summary.some((m) => m.id === current)
            ? current
            : (status.machines_summary[0]?.id ?? 1),
        );
      }
      setPlaying(Boolean(status.is_running));
      setSpeed(status.speed_factor || 1);
    } catch (error) {
      console.error("Failed to fetch simulation status:", error);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshStatus(), loadAlerts()]);
  }, [refreshStatus, loadAlerts]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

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
    let mounted = true;
    let reconnectTimer: number | undefined;
    let pingTimer: number | undefined;

    function connect() {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const envWs = import.meta.env.VITE_WS_URL?.trim();
      const wsUrl = envWs || `${protocol}//${window.location.host}/ws/live`;
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!mounted) return;
          setStream("live");
          pingTimer = window.setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send("ping");
            }
          }, 15000);
        };

        ws.onmessage = (event) => {
          if (!mounted || event.data === "pong") return;
          try {
            const payload = JSON.parse(event.data);
            if (payload?.type === "telemetry" && Array.isArray(payload.machines)) {
              const incoming = payload.machines as MachineSummary[];
              setMachines(incoming);
              if (typeof payload.speed_factor === "number") {
                setSpeed(payload.speed_factor);
              }
              if (
                incoming.some(
                  (m) =>
                    (m.alert_level === "warning" || m.alert_level === "critical") &&
                    m.current_cycle % 5 === 0,
                )
              ) {
                void loadAlerts();
              }
            }
          } catch (error) {
            console.error("Failed to parse WebSocket packet:", error);
          }
        };

        ws.onclose = () => {
          if (!mounted) return;
          setStream("disconnected");
          if (pingTimer !== undefined) window.clearInterval(pingTimer);
          reconnectTimer = window.setTimeout(connect, 2000);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setStream("disconnected");
        reconnectTimer = window.setTimeout(connect, 2000);
      }
    }

    connect();
    return () => {
      mounted = false;
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
      if (pingTimer !== undefined) window.clearInterval(pingTimer);
      if (wsRef.current) wsRef.current.close();
    };
  }, [loadAlerts]);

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

  const handleToggle = async () => {
    setBusy(true);
    try {
      if (playing) {
        await api.pauseSimulation();
        setPlaying(false);
        setToast("Live simulation paused.");
      } else {
        await api.startSimulation();
        setPlaying(true);
        setToast("Live simulation started.");
      }
    } catch (error) {
      setToast(`Simulation control failed: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleStep = async () => {
    setBusy(true);
    try {
      const res = await api.stepSimulation(1);
      if (Array.isArray(res.machines) && res.machines.length) {
        setMachines(res.machines);
      }
      await loadAlerts();
    } catch (error) {
      setToast(`Step failed: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    try {
      await api.resetSimulation();
      setPlaying(false);
      await refreshAll();
      setToast("All replay engines reset to cycle 1.");
    } catch (error) {
      setToast(`Reset failed: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSpeed = async (nextSpeed: number) => {
    const clamped = clamp(nextSpeed, 0.1, 10.0);
    setSpeed(clamped);
    try {
      await api.setSimulationSpeed(clamped);
      setToast(`Replay speed set to ${clamped.toFixed(1)}×.`);
    } catch (error) {
      setToast(`Speed update failed: ${(error as Error).message}`);
    }
  };

  const handleJump = async (id: number, targetCycle: number) => {
    setBusy(true);
    try {
      const res = await api.jumpSimulation(id, Math.max(1, Math.round(targetCycle)));
      await refreshAll();
      setSelected(id);
      setToast(res.message || `Machine ${id} moved to cycle ${number(targetCycle)}.`);
    } catch (error) {
      setToast(`Jump failed: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const inspect = (id: number) => {
    setSelected(id);
    navigate("machines");
  };

  const unresolved = incidents.filter((incident) => !incident.resolved).length;
  const activeMachine = machines.find((m) => m.id === selected) ?? machines[0];

  return (
    <div className="app">
      <TopNavHeader
        page={page}
        alerts={unresolved}
        playing={playing}
        stream={stream}
        speed={speed}
        busy={busy}
        onSpeed={(value) => void handleSpeed(value)}
        onToggle={() => void handleToggle()}
        onStep={() => void handleStep()}
        onReset={() => void handleReset()}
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
            <Overview
              machines={machines}
              stream={stream}
              onInspect={inspect}
              onJump={(id, target) => void handleJump(id, target)}
            />
          )}
          {page === "machines" && (
            <MachineDetail
              machines={machines}
              selectedId={activeMachine?.id ?? selected}
              onSelect={setSelected}
              onJump={handleJump}
            />
          )}
          {page === "alerts" && (
            <Alerts
              incidents={incidents}
              onInspect={inspect}
              notify={setToast}
              onRefresh={loadAlerts}
              onResolve={async (id, notes) => {
                await api.resolveAlert(id, notes);
                await loadAlerts();
                setToast(`Incident #${id} resolved.`);
              }}
            />
          )}
          {page === "business" && (
            <BusinessImpact
              machines={machines}
              selectedId={activeMachine?.id ?? selected}
              onSelect={setSelected}
              notify={setToast}
            />
          )}
          {page === "simulator" && <Simulator machines={machines} notify={setToast} />}
          {page === "gpt" && <FactoryGpt />}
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
