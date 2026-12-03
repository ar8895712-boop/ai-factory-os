import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import {
  dateLabel,
  machineIcon,
  machineTag,
  SENSOR_METADATA,
  statusTone,
  type IncidentItem,
  type MachineDetailResponse,
  type MachineHistoryPoint,
  type MachineSummary,
} from "./model";
import {
  Badge,
  chartColors,
  Heading,
  HealthBadge,
  Icon,
  KpiCard,
  LineChart,
  MachineSelector,
  PanelHeading,
  Progress,
  SeverityBadge,
} from "./ui";

export function MachineDetail({
  machines,
  selectedId,
  onSelect,
  onJump,
}: {
  machines: MachineSummary[];
  selectedId: number;
  onSelect: (id: number) => void;
  onJump: (id: number, cycle: number) => Promise<void>;
}) {
  const [detail, setDetail] = useState<MachineDetailResponse | null>(null);
  const [history, setHistory] = useState<MachineHistoryPoint[]>([]);
  const [cycleInput, setCycleInput] = useState("");
  const [loading, setLoading] = useState(false);

  const liveMachine = machines.find((m) => m.id === selectedId);
  const currentCycle = liveMachine?.current_cycle;

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([
      api.getMachineDetail(selectedId),
      api.getMachineHistory(selectedId, 40),
    ])
      .then(([d, h]) => {
        if (!mounted) return;
        setDetail(d);
        setHistory(Array.isArray(h.history) ? h.history : []);
      })
      .catch((error) => {
        console.error("Failed to load machine detail:", error);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [selectedId, currentCycle]);

  const active = liveMachine ?? detail;
  if (!active) {
    return (
      <div className="empty-state" role="status">
        <Icon name="cpu" size={24} />
        <strong>Loading asset telemetry…</strong>
      </div>
    );
  }

  const health = active.health_score ?? 100;
  const rul = active.rul_predicted ?? 125;
  const anomaly = active.anomaly_score ?? 0.05;
  const risk = active.failure_probability ?? 0.02;
  const cycle = active.current_cycle ?? 1;
  const maxCycle = active.max_cycle ?? detail?.max_cycle ?? 180;
  const jumpCycle = Math.max(1, maxCycle - 15);
  const tone = statusTone(health, active.status);

  const shapDrivers =
    liveMachine?.shap_explanation?.top_drivers ??
    detail?.latest_prediction?.shap_explanation?.top_drivers ??
    [];

  const readingsList =
    liveMachine?.latest_readings && Object.keys(liveMachine.latest_readings).length > 0
      ? Object.entries(liveMachine.latest_readings).map(([sensor_name, value]) => ({
          sensor_name,
          value: Number(value),
        }))
      : detail?.latest_readings ?? [];

  const maxMagnitude = Math.max(
    1,
    ...shapDrivers.map((d) => Math.abs(d.impact)),
  );

  return (
    <div className="stack screen-enter">
      <Heading
        kicker="ASSET INTELLIGENCE"
        title="Machine Detail"
        subtitle="Inspect degradation, remaining useful life, and the signals driving each prediction."
        aside={
          <Badge tone="blue" className="mono">
            <Icon name="cpu" size={14} /> {machineTag(active.id)} · ENGINE #{active.demo_engine_id ?? 3}
          </Badge>
        }
      />
      <MachineSelector
        machines={machines}
        active={active.id}
        onSelect={(id) => {
          onSelect(id);
          setCycleInput("");
        }}
      />
      <section className="panel machine-banner">
        <div className="banner-ident">
          <span className="icon-tile large tone-blue">
            <Icon name={machineIcon(active)} size={25} />
          </span>
          <div>
            <div className="inline-title">
              <h2>{active.name}</h2>
              <HealthBadge health={health} status={active.status} />
            </div>
            <p>
              {active.type} · {active.location} · C-MAPSS Replay Engine #{active.demo_engine_id ?? 3}
            </p>
          </div>
        </div>
        <div className="banner-actions">
          <span className="badge mono">
            Cycle: {cycle} / {maxCycle}
          </span>
          <form
            className="inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (cycleInput) {
                void onJump(active.id, Number(cycleInput));
                setCycleInput("");
              }
            }}
          >
            <input
              aria-label="Cycle to jump to"
              type="number"
              min={1}
              max={maxCycle}
              required
              placeholder="Cycle"
              value={cycleInput}
              onChange={(event) => setCycleInput(event.target.value)}
            />
            <button className="btn" type="submit">
              Jump
            </button>
          </form>
          <button
            className="btn btn-warning"
            onClick={() => {
              void onJump(active.id, jumpCycle);
              setCycleInput("");
            }}
          >
            <Icon name="flame" size={15} /> Simulate Failure (Cycle {jumpCycle})
          </button>
        </div>
      </section>
      <div className="kpi-grid four">
        <KpiCard
          title="Composite Health"
          value={`${health.toFixed(1)}%`}
          tone={tone}
          icon="activity"
          progress={health}
          hint="50% RUL + 30% Anomaly + 20% Fail Risk"
        />
        <KpiCard
          title="Predicted RUL"
          value={rul.toFixed(1)}
          unit="cycles"
          icon="clock"
          tone={tone}
          hint={
            rul < 20
              ? "Critical: Breakdown imminent"
              : rul < 50
                ? "Warning: Plan replacement"
                : "Operational life normal"
          }
        />
        <KpiCard
          title="Isolation Forest Anomaly"
          value={anomaly.toFixed(3)}
          tone={anomaly > 0.7 ? "critical" : "violet"}
          icon="chart"
          progress={anomaly * 100}
          hint="Alert threshold: 0.70"
        />
        <KpiCard
          title="Failure Risk Probability"
          value={`${(risk * 100).toFixed(1)}%`}
          icon="bolt"
          tone={risk > 0.5 ? "critical" : "blue"}
          progress={risk * 100}
          hint="AI4I & C-MAPSS calibrated risk"
        />
      </div>
      <div className="analytics-grid">
        <section className="panel content-panel">
          <PanelHeading
            title="Degradation Trajectory"
            subtitle="Cycle history · health and predicted useful life"
            aside={
              <Badge className="mono">
                {loading ? "Updating…" : `${history.length} logged points`}
              </Badge>
            }
          />
          <LineChart
            labels={history.map((point) => point.cycle)}
            series={[
              {
                name: "Health Score (%)",
                color: chartColors.normal,
                area: true,
                values: history.map((point) => point.health_score ?? 100),
              },
              {
                name: "Predicted RUL (cycles)",
                color: chartColors.violet,
                values: history.map((point) => point.rul_predicted ?? 125),
              },
            ]}
            ceiling={125}
          />
        </section>
        <section className="panel content-panel">
          <PanelHeading
            title="SHAP Explainability"
            subtitle="Which sensor dynamics are driving predicted RUL?"
            aside={<Badge tone="violet">TreeExplainer</Badge>}
          />
          {shapDrivers.length ? (
            <div className="driver-list">
              {shapDrivers.map((driver) => {
                const negative = driver.impact < 0;
                const impactTone = negative ? "critical" : "normal";
                return (
                  <div className="driver" key={driver.feature}>
                    <div>
                      <strong className="mono">{driver.feature}</strong>
                      <span className={`mono tone-text tone-${impactTone}`}>
                        <Icon name={negative ? "down" : "up"} size={14} />
                        {driver.impact > 0 ? "+" : ""}
                        {driver.impact.toFixed(2)} cyc
                      </span>
                    </div>
                    <Progress
                      value={(Math.abs(driver.impact) / maxMagnitude) * 100}
                      tone={impactTone}
                      label={`${driver.feature} impact magnitude`}
                    />
                    <div>
                      <span>
                        Norm Value: <b className="mono">{driver.value.toFixed(3)}</b>
                      </span>
                      <span>
                        {driver.direction === "decreases_rul"
                          ? "Accelerating Wear"
                          : "Healthy Buffer"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <Icon name="info" size={22} />
              <strong>No SHAP attribution yet</strong>
              <p>Step or jump the simulation to compute live TreeSHAP drivers.</p>
            </div>
          )}
          <p className="info-note">
            <Icon name="info" size={15} /> Real-time TreeSHAP attributions in RUL cycles; negative
            values accelerate predicted wear.
          </p>
        </section>
      </div>
      <section className="panel content-panel">
        <PanelHeading
          title="Active Sensor Channels Telemetry"
          subtitle={`15 informative C-MAPSS sensor channels · cycle ${cycle}`}
          aside={
            <Badge tone="normal" dot>
              Real C-MAPSS Telemetry
            </Badge>
          }
        />
        {readingsList.length ? (
          <div className="sensor-grid">
            {readingsList.map(({ sensor_name, value }) => {
              const meta = SENSOR_METADATA[sensor_name];
              return (
                <div key={sensor_name} className="sensor-tile">
                  <div>
                    <strong className="mono">{sensor_name.toUpperCase()}</strong>
                    <span>{meta?.label ?? "Telemetry Channel"}</span>
                  </div>
                  <div className="mono">
                    {value.toFixed(meta?.digits ?? 2)}{" "}
                    {meta?.unit && <small>{meta.unit}</small>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <Icon name="radio" size={22} />
            <strong>No active readings logged yet</strong>
            <p>Step, start, or jump the simulation to stream live channel values.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function ResolutionDialog({
  incident,
  onClose,
  onConfirm,
}: {
  incident: IncidentItem;
  onClose: () => void;
  onConfirm: (notes: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [notes, setNotes] = useState("Scheduled inspection and sensor calibration completed.");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const current = dialog.current;
    current?.showModal();
    return () => {
      if (current?.open) current.close();
    };
  }, []);

  return (
    <dialog
      className="resolution-dialog panel"
      ref={dialog}
      aria-labelledby="resolution-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (!notes.trim() || submitting) return;
          setSubmitting(true);
          try {
            await onConfirm(notes.trim());
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <div className="dialog-heading">
          <span className="icon-tile tone-blue">
            <Icon name="shield" size={20} />
          </span>
          <button
            type="button"
            className="plain-icon"
            aria-label="Close resolution dialog"
            onClick={onClose}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <h2 id="resolution-title">Resolve Incident #{incident.id}</h2>
        <p>
          Record the corrective action for {incident.machine_name ?? `Machine ${incident.machine_id}`} before closing this alarm.
        </p>
        <label className="field">
          Resolution / Technician Notes
          <textarea
            autoFocus
            required
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="E.g. Calibrated bearings, replaced filter, machine re-inspected."
          />
        </label>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!notes.trim() || submitting}
          >
            <Icon name="check" size={16} /> {submitting ? "Saving…" : "Confirm Resolution"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function Alerts({
  incidents,
  onResolve,
  onInspect,
  onRefresh,
  notify,
}: {
  incidents: IncidentItem[];
  onResolve: (id: number, notes: string) => Promise<void>;
  onInspect: (id: number) => void;
  onRefresh: () => Promise<void>;
  notify: (text: string) => void;
}) {
  const [severity, setSeverity] = useState("all");
  const [state, setState] = useState("all");
  const [resolving, setResolving] = useState<IncidentItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const active = incidents.filter((item) => !item.resolved);
  const critical = active.filter((item) => item.severity === "critical");
  const visible = incidents.filter(
    (item) =>
      (severity === "all" || item.severity === severity) &&
      (state === "all" || (state === "active" ? !item.resolved : item.resolved)),
  );

  return (
    <div className="stack screen-enter">
      <Heading
        kicker="ALARM MONITORING"
        title="Factory Incidents & Alarms"
        icon="shield"
        subtitle="Real-time alarms triggered by predictive degradation rules and anomaly detectors."
        aside={
          <div className="filter-row">
            <select
              aria-label="Filter by severity"
              value={severity}
              onChange={(event) => setSeverity(event.target.value)}
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical Only</option>
              <option value="warning">Warning Only</option>
            </select>
            <select
              aria-label="Filter by status"
              value={state}
              onChange={(event) => setState(event.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="resolved">Resolved Only</option>
            </select>
            <button
              className="btn icon-button"
              aria-label="Refresh incidents"
              title="Refresh incidents"
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true);
                await onRefresh();
                setRefreshing(false);
                notify("Incident register refreshed from SQLite.");
              }}
            >
              <Icon name="reset" size={17} />
            </button>
          </div>
        }
      />
      <div className="kpi-grid three">
        <KpiCard
          title="Total Logged Incidents"
          value={incidents.length}
          icon="layers"
          hint="All events in the SQLite register"
        />
        <KpiCard
          title="Active Unresolved"
          value={active.length}
          icon="clock"
          tone={active.length ? "warning" : "normal"}
          valueTone={active.length ? "warning" : undefined}
          hint="Awaiting technician resolution"
        />
        <KpiCard
          title="Critical Unresolved"
          value={critical.length}
          icon="shield"
          tone={critical.length ? "critical" : "normal"}
          valueTone={critical.length ? "critical" : undefined}
          hint="Priority maintenance required"
        />
      </div>
      <section className="panel content-panel table-panel">
        <PanelHeading
          title="Incident Register"
          subtitle="Most recent events first"
          aside={
            <Badge className="mono">
              {visible.length} / {incidents.length} INCIDENTS
            </Badge>
          }
        />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Severity</th>
                <th>Machine &amp; Cycle</th>
                <th>Description</th>
                <th>Health / RUL at Time</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((incident) => (
                <tr key={incident.id}>
                  <td>
                    <SeverityBadge severity={incident.severity} />
                  </td>
                  <td>
                    <button
                      className="text-link"
                      onClick={() => onInspect(incident.machine_id)}
                    >
                      {incident.machine_name ?? `Machine ${incident.machine_id}`}
                    </button>
                    <small className="mono">
                      #{incident.id} · Cycle {incident.cycle ?? "-"}
                    </small>
                  </td>
                  <td className="incident-description">
                    <span title={incident.description}>{incident.description}</span>
                    <small>{dateLabel(incident.timestamp)}</small>
                  </td>
                  <td className="mono nowrap">
                    {(incident.health_score_at_time ?? 0).toFixed(1)}%{" "}
                    <span className="muted">/</span> {(incident.rul_at_time ?? 0).toFixed(0)} cyc
                  </td>
                  <td>
                    {incident.resolved ? (
                      <span
                        className="table-status tone-text tone-normal"
                        title={incident.resolution_notes ?? "Resolved"}
                      >
                        <Icon name="check" size={15} /> Resolved
                      </span>
                    ) : (
                      <span className="table-status tone-text tone-warning">
                        <Icon name="clock" size={15} /> Active Alarm
                      </span>
                    )}
                  </td>
                  <td>
                    {incident.resolved ? (
                      <span className="muted">Closed</span>
                    ) : (
                      <button className="btn btn-inspect" onClick={() => setResolving(incident)}>
                        Resolve
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!visible.length && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    No incidents match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {resolving && (
        <ResolutionDialog
          key={resolving.id}
          incident={resolving}
          onClose={() => setResolving(null)}
          onConfirm={async (notes) => {
            try {
              await onResolve(resolving.id, notes);
              setResolving(null);
            } catch (error) {
              notify(`Failed to resolve incident: ${(error as Error).message}`);
            }
          }}
        />
      )}
    </div>
  );
}
