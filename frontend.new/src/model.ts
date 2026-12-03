export type Tone = "normal" | "warning" | "critical" | "idle" | "blue" | "violet";

export const machines = [
  {
    id: 1,
    name: "CNC-01",
    type: "CNC Milling",
    floor: "Shop Floor A",
    engine: 3,
    icon: "cnc",
    cycle: 64,
    total: 180,
    jump: 165,
    health: 92,
    anomaly: 0.18,
    risk: 0.08,
  },
  {
    id: 2,
    name: "Pump-02",
    type: "Hydraulic Pump",
    floor: "Shop Floor A",
    engine: 15,
    icon: "pump",
    cycle: 132,
    total: 178,
    jump: 163,
    health: 48,
    anomaly: 0.62,
    risk: 0.48,
  },
  {
    id: 3,
    name: "Compressor-03",
    type: "Air Compressor",
    floor: "Shop Floor B",
    engine: 21,
    icon: "compressor",
    cycle: 177,
    total: 195,
    jump: 180,
    health: 24,
    anomaly: 0.84,
    risk: 0.86,
  },
  {
    id: 4,
    name: "Turbine-04",
    type: "Gas Turbine",
    floor: "Shop Floor B",
    engine: 22,
    icon: "turbine",
    cycle: 76,
    total: 196,
    jump: 181,
    health: 95,
    anomaly: 0.12,
    risk: 0.05,
  },
  {
    id: 5,
    name: "Conveyor-05",
    type: "Belt Conveyor",
    floor: "Assembly Line",
    engine: 24,
    icon: "conveyor",
    cycle: 58,
    total: 190,
    jump: 175,
    health: 97,
    anomaly: 0.09,
    risk: 0.03,
  },
  {
    id: 6,
    name: "Grinder-06",
    type: "Surface Grinder",
    floor: "Assembly Line",
    engine: 52,
    icon: "grinder",
    cycle: 83,
    total: 192,
    jump: 177,
    health: 89,
    anomaly: 0.23,
    risk: 0.13,
  },
] as const;

export type Machine = (typeof machines)[number];
export type Reading = { cycle: number; health: number; rul: number; anomaly: number; risk: number };
export type Asset = { machine: Machine; reading: Reading };
export const initialCycles: number[] = machines.map((machine) => machine.cycle);
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const status = (health: number): "normal" | "warning" | "critical" =>
  health >= 60 ? "normal" : health >= 30 ? "warning" : "critical";
export const statusLabel = {
  normal: "Healthy",
  warning: "Warning",
  critical: "Critical",
  idle: "Idle",
};
export const money = (amount: number) =>
  `${amount < 0 ? "−" : ""}₹${Math.round(Math.abs(amount)).toLocaleString("en-IN")}`;
export const number = (value: number, digits = 0) =>
  value.toLocaleString("en-IN", { maximumFractionDigits: digits });
export const signed = (value: number, digits = 0) =>
  `${value > 0 ? "+" : ""}${number(value, digits)}`;
export const machineTag = (id: number) => `M-${String(id).padStart(2, "0")}`;
const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
export const dateLabel = (date: string) => dateFormat.format(new Date(date));

export function readingAt(machine: Machine, cycle: number): Reading {
  const d = cycle - machine.cycle;
  const later = d >= 0;
  const t = later ? d / (machine.total - machine.cycle) : -d / (machine.cycle - 1);
  const wear = later ? t ** 1.2 : 1 - (1 - t) ** 2.7;
  const ripple =
    (Math.sin(cycle * 0.47 + machine.id) - Math.sin(machine.cycle * 0.47 + machine.id)) *
    Math.min(1, Math.abs(d) / 9);
  const health = clamp(
    Math.round(
      machine.health + wear * (later ? -machine.health : 99 - machine.health) + ripple * 1.15,
    ),
    0,
    100,
  );
  return {
    cycle,
    health,
    rul: clamp(machine.total - cycle, 0, 125),
    anomaly: clamp(
      machine.anomaly +
        wear * (later ? 0.99 - machine.anomaly : 0.04 - machine.anomaly) +
        ripple * 0.012,
      0.01,
      0.999,
    ),
    risk: clamp(
      machine.risk + wear * (later ? 0.995 - machine.risk : 0.01 - machine.risk) + ripple * 0.007,
      0,
      1,
    ),
  };
}

export const sensors = [
  ["s2", "LPC Outlet Temp", 642.31, "°R", 3.2],
  ["s3", "HPC Outlet Temp", 1587.72, "°R", 16.3],
  ["s4", "LPT Outlet Temp", 1400.6, "°R", 18.2],
  ["s6", "Bypass Duct Pressure", 21.61, "psia", 0.006],
  ["s7", "HPC Outlet Pressure", 553.47, "psia", -6.1],
  ["s8", "Fan Speed", 2388.06, "rpm", 0.52],
  ["s9", "Core Speed", 9056.91, "rpm", 35.5],
  ["s11", "HPC Static Pressure", 47.32, "psia", 0.86],
  ["s12", "Fuel Flow / Pressure", 521.66, "ratio", -4.28],
  ["s13", "Corrected Fan Speed", 2388.1, "rpm", 0.53],
  ["s14", "Corrected Core Speed", 8134.45, "rpm", 21.8],
  ["s15", "Bypass Ratio", 8.42, "ratio", 0.12],
  ["s17", "Bleed Enthalpy", 392.4, "index", 7.2],
  ["s20", "HPT Coolant Bleed", 38.85, "lb/s", -0.74],
  ["s21", "LPT Coolant Bleed", 23.31, "lb/s", -0.41],
] as const;

export function explain(reading: Reading) {
  const wear = 1 - reading.health / 100;
  return [
    ["s11_last", -19.47, 0.34],
    ["s4_mean", -12.55, 0.29],
    ["s12_last", -8.12, 0.27],
    ["s7_slope", 5.35, 0.38],
    ["s15_mean", 3.12, 0.41],
  ].map(([feature, coefficient, base]) => ({
    feature: String(feature),
    impact: Number(
      (Number(coefficient) * (Number(coefficient) < 0 ? wear : 1 - wear * 0.3)).toFixed(2),
    ),
    normalized: Number((Number(base) + wear * 0.62).toFixed(3)),
  }));
}

export type Incident = {
  id: number;
  machine: number;
  cycle: number;
  severity: "critical" | "warning";
  description: string;
  health: number;
  rul: number;
  date: string;
  notes?: string;
};
export const seedIncidents: Incident[] = [
  {
    id: 1048,
    machine: 3,
    cycle: 177,
    severity: "critical",
    description:
      "HPC thermal degradation. Outlet temperature and static pressure diverged from the learned operating envelope.",
    health: 24,
    rul: 18,
    date: "2025-08-14T09:42:00",
  },
  {
    id: 1047,
    machine: 2,
    cycle: 132,
    severity: "warning",
    description: "Hydraulic pressure drift. Check seals and verify the pump’s return-line flow.",
    health: 48,
    rul: 46,
    date: "2025-08-14T09:23:00",
  },
  {
    id: 1046,
    machine: 3,
    cycle: 166,
    severity: "warning",
    description: "Elevated exhaust temperature with gradual compressor efficiency loss.",
    health: 38,
    rul: 29,
    date: "2025-08-14T08:56:00",
  },
  {
    id: 1045,
    machine: 6,
    cycle: 81,
    severity: "warning",
    description: "Intermittent vibration and surface chatter detected during loaded operation.",
    health: 65,
    rul: 111,
    date: "2025-08-14T08:14:00",
  },
  {
    id: 1042,
    machine: 1,
    cycle: 51,
    severity: "warning",
    description: "Spindle vibration and chatter on finishing passes after a tooling change.",
    health: 68,
    rul: 116,
    date: "2025-08-12T11:30:00",
    notes:
      "Rebalanced spindle and replaced the worn tool holder. Verified vibration under nominal load.",
  },
  {
    id: 1039,
    machine: 4,
    cycle: 73,
    severity: "critical",
    description:
      "Bleed valve leak created a step change in exhaust temperature and downstream pressure.",
    health: 26,
    rul: 21,
    date: "2025-08-10T13:10:00",
    notes: "Replaced the bleed valve seal and pressure-tested the pneumatic circuit.",
  },
  {
    id: 1035,
    machine: 3,
    cycle: 146,
    severity: "critical",
    description:
      "High vibration, HPC thermal degradation and declining outlet pressure during a sustained load.",
    health: 28,
    rul: 24,
    date: "2025-08-07T10:42:00",
    notes: "Scheduled a four-hour shutdown, inspected the compressor and cleaned the HPC stage.",
  },
  {
    id: 1027,
    machine: 2,
    cycle: 108,
    severity: "warning",
    description:
      "Hydraulic seal failure indicated by low line pressure and elevated fluid temperature.",
    health: 53,
    rul: 47,
    date: "2025-08-02T15:30:00",
    notes: "Replaced hydraulic seals and performed a pressure hold test.",
  },
];

export const defaultConfig = {
  loss: 42000,
  planned: 6800,
  tariff: 8.6,
  power: 90,
  penalty: 14500,
  target: 720,
  spare: 27000,
};
export type Config = typeof defaultConfig;
export function costs({ machine, reading }: Asset, config: Config) {
  const hours = reading.risk * (machine.id === 3 ? 5.5 : 3.8);
  const delayHours = Math.max(0, 60 - reading.health) / 22;
  const wasteKwh = config.power * 24 * (1 - reading.health / 100) * 0.18;
  const downtime = Math.round(hours * config.loss);
  const delay = Math.round(delayHours * config.penalty);
  const energy = Math.round(wasteKwh * config.tariff);
  const saving = Math.round(Math.max(0, config.loss * 2 + config.spare - config.planned * 4));
  return {
    hours,
    delayHours,
    wasteKwh,
    downtime,
    delay,
    energy,
    saving,
    total: downtime + delay + energy,
  };
}

export type Override = { speed: number; shutdown: boolean; duration: number; peer: number };
export type Overrides = Partial<Record<number, Override>>;
export const defaultOverride: Override = { speed: 1, shutdown: false, duration: 4, peer: 0 };
export const isOverride = (override?: Override) =>
  !!override && (override.speed !== 1 || override.shutdown || override.peer !== 0);
export const presets = [
  {
    name: "Proactive maintenance",
    title: "Proactive 4h Maintenance",
    sub: "Compressor-03",
    icon: "wrench",
    description: "Schedule a four-hour service window on Machine 3 before the predicted failure.",
    overrides: { 3: { ...defaultOverride, shutdown: true } } as Overrides,
  },
  {
    name: "Workload redistribution",
    title: "Shift Workload to Pump-02",
    sub: "Compressor-03 → Pump-02",
    icon: "shuffle",
    description: "Redirect part of Machine 3’s workload to a peer and preserve throughput.",
    overrides: { 3: { ...defaultOverride, peer: 2 } } as Overrides,
  },
  {
    name: "Speed throttling",
    title: "Throttle Speed by 20%",
    sub: "Compressor-03",
    icon: "gauge",
    description: "Reduce Machine 3 speed to ease wear and defer unplanned stoppage.",
    overrides: { 3: { ...defaultOverride, speed: 0.8 } } as Overrides,
  },
] as const;

export type SimMetric = {
  units: number;
  operating: number;
  unplanned: number;
  planned: number;
  failures: number;
  energy: number;
  cost: number;
};
const emptyMetric = (): SimMetric => ({
  units: 0,
  operating: 0,
  unplanned: 0,
  planned: 0,
  failures: 0,
  energy: 0,
  cost: 0,
});
function addMetrics(metrics: SimMetric[]) {
  return metrics.reduce(
    (a, b) => ({
      units: a.units + b.units,
      operating: a.operating + b.operating,
      unplanned: a.unplanned + b.unplanned,
      planned: a.planned + b.planned,
      failures: a.failures + b.failures,
      energy: a.energy + b.energy,
      cost: a.cost + b.cost,
    }),
    emptyMetric(),
  );
}

export function simulate(assets: Asset[], config: Config, horizon: number, overrides: Overrides) {
  function run(changes: Overrides) {
    const rows = assets.map(({ machine, reading }) => {
      const override = changes[machine.id] ?? defaultOverride;
      const incoming = assets.filter(
        (asset) => changes[asset.machine.id]?.peer === machine.id,
      ).length;
      const speed = override.speed * (override.peer ? 0.7 : 1) * (1 + incoming * 0.24);
      const planned = override.shutdown ? Math.min(horizon, override.duration) : 0;
      const step = 0.5;
      const wearRate = (0.44 + reading.risk * 0.84) * speed ** 2.25;
      const failureWear = 93;
      let wear = (100 - reading.health) * 0.73;
      let repair = 0;
      const points = [emptyMetric()];
      for (let t = 0; t < horizon; t += step) {
        const next = { ...points[points.length - 1] };
        if (t < planned) {
          const duration = Math.min(step, planned - t);
          next.planned += duration;
          next.cost += config.planned * duration;
          if (t + step >= planned) {
            wear *= 0.24;
            next.cost += config.spare * 0.45;
          }
        } else if (repair > 0) {
          repair -= step;
          next.unplanned += step;
          next.cost += (config.loss + config.penalty) * step;
        } else {
          next.operating += step;
          next.units += (config.target / 24 / assets.length) * speed * step;
          const energy = config.power * (0.6 + 0.4 * speed ** 2) * (1 + wear / 700) * step;
          next.energy += energy;
          next.cost += energy * config.tariff;
          wear += wearRate * step;
          if (wear >= failureWear) {
            next.failures += 1;
            next.cost += config.spare;
            repair = 5 + machine.id * 0.5;
            wear = 11;
          }
        }
        points.push(next);
      }
      return { machine, total: points[points.length - 1], points };
    });
    const timeline = Array.from({ length: 13 }, (_, i) => ({
      hour: Math.round((horizon * i) / 12),
      ...addMetrics(rows.map((row) => row.points[Math.round((horizon * i) / 6)])),
    }));
    return { rows, total: addMetrics(rows.map((row) => row.total)), timeline };
  }
  return { baseline: run({}), scenario: run(overrides), horizon };
}
export type Simulation = ReturnType<typeof simulate>;

export function loadLocal<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(`factory-os:${key}`);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function saveLocal<T>(key: string, value: T) {
  try {
    localStorage.setItem(`factory-os:${key}`, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
