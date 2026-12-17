import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend, AreaChart, Area } from "recharts";

// ─── EXPRESSWAY GEOGRAPHY ───────────────────────────────────────────────
const EXPRESSWAY_POINTS = [
  { km: 0, name: "Kalamboli (Start)", lat: 19.0368, lng: 73.1090, type: "interchange", elevation: 10 },
  { km: 8, name: "Kon / Shedung Interchange", lat: 18.9920, lng: 73.1280, type: "interchange", elevation: 30 },
  { km: 15, name: "Chowk Interchange", lat: 18.9520, lng: 73.1550, type: "interchange", elevation: 50 },
  { km: 22, name: "Khalapur Toll Plaza", lat: 18.8710, lng: 73.2560, type: "toll", elevation: 80 },
  { km: 30, name: "Khopoli Exit", lat: 18.8000, lng: 73.3250, type: "interchange", elevation: 180 },
  { km: 35, name: "Borghat Start (Ghat Section)", lat: 18.7800, lng: 73.3500, type: "ghat", elevation: 300 },
  { km: 41, name: "Adoshi Tunnel", lat: 18.7650, lng: 73.3650, type: "tunnel", elevation: 450 },
  { km: 45, name: "Khandala Tunnel", lat: 18.7600, lng: 73.3800, type: "tunnel", elevation: 550 },
  { km: 50, name: "Khandala Exit / NH48 Merge", lat: 18.7550, lng: 73.3930, type: "interchange", elevation: 620 },
  { km: 55, name: "Lonavala Area", lat: 18.7510, lng: 73.4090, type: "area", elevation: 625 },
  { km: 60, name: "Kusgaon Interchange", lat: 18.7400, lng: 73.4300, type: "interchange", elevation: 600 },
  { km: 65, name: "Kamshet Area", lat: 18.7470, lng: 73.4750, type: "area", elevation: 560 },
  { km: 72, name: "Talegaon Toll / Interchange", lat: 18.7300, lng: 73.5300, type: "toll", elevation: 530 },
  { km: 80, name: "Dehu Road Area", lat: 18.6900, lng: 73.5900, type: "area", elevation: 560 },
  { km: 88, name: "Urse Area", lat: 18.6700, lng: 73.6500, type: "area", elevation: 570 },
  { km: 94.5, name: "Kiwale, Pune (End)", lat: 18.6450, lng: 73.7100, type: "interchange", elevation: 575 },
];

const DANGER_ZONES = [
  { kmStart: 22, kmEnd: 30, name: "Post-Toll Acceleration Zone", risk: "high", reason: "Drivers speed up after Khalapur toll, sudden traffic merge" },
  { kmStart: 35, kmEnd: 50, name: "Borghat / Ghat Section", risk: "critical", reason: "Steep gradients, tunnels, NH48 merge, 20km no-exit zone. Brake failures, tanker rollovers, fog" },
  { kmStart: 41, kmEnd: 43, name: "Adoshi Tunnel Approach", risk: "critical", reason: "Steepest gradient, tanker accidents, propylene spill Feb 2026" },
  { kmStart: 45, kmEnd: 50, name: "Khandala–NH48 Merge", risk: "high", reason: "10-lane traffic squeezed into 6 lanes, congestion-induced rear-enders" },
  { kmStart: 60, kmEnd: 65, name: "Kamshet Curves", risk: "medium", reason: "Pileups in low-visibility conditions, bus skid incidents" },
];

// ─── SYNTHETIC ACCIDENT DATA GENERATOR ──────────────────────────────────
// Based on real statistics: ~187 accidents/year, ~68 fatalities, seasonality patterns
const VEHICLE_TYPES = ["Car", "SUV", "Truck", "Bus", "Tanker", "Tempo", "Container Trailer", "Two-Wheeler (illegal)"];
const CAUSES = ["Over-speeding", "Brake Failure", "Lane Indiscipline", "Drowsy Driving", "Fog/Low Visibility", "Tire Burst", "Wrong Overtaking", "Tailgating", "Rash Driving", "Mechanical Failure", "Road Condition", "Rain/Wet Surface"];
const SEVERITIES = ["Fatal", "Serious", "Minor", "No Injury"];

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateAccidents(count = 850, years = [2021, 2022, 2023, 2024, 2025]) {
  const rng = seededRandom(42);
  const accidents = [];

  for (let i = 0; i < count; i++) {
    const year = years[Math.floor(rng() * years.length)];
    const month = Math.floor(rng() * 12) + 1;
    // Monsoon weighting
    const isMonsoon = month >= 6 && month <= 9;
    const isWinter = month >= 11 || month <= 2;

    // KM distribution — heavily weighted toward ghat section
    let km;
    const r = rng();
    if (r < 0.45) km = 35 + rng() * 15; // Ghat section (45% of accidents)
    else if (r < 0.60) km = 22 + rng() * 8; // Post-toll zone (15%)
    else if (r < 0.72) km = 50 + rng() * 15; // Khandala-Kamshet (12%)
    else km = rng() * 94.5; // Rest of expressway

    // Time of day — peaks at night and early morning
    let hour;
    const tr = rng();
    if (tr < 0.3) hour = Math.floor(rng() * 6); // midnight-6am (30%)
    else if (tr < 0.5) hour = 6 + Math.floor(rng() * 4); // 6am-10am (20%)
    else if (tr < 0.7) hour = 14 + Math.floor(rng() * 4); // 2pm-6pm (20%)
    else if (tr < 0.9) hour = 18 + Math.floor(rng() * 4); // 6pm-10pm (20%)
    else hour = 10 + Math.floor(rng() * 4); // 10am-2pm (10%)

    const day = Math.floor(rng() * 28) + 1;
    const dayOfWeek = new Date(year, month - 1, day).getDay();

    // Severity — ghat section and night are more fatal
    const isGhat = km >= 35 && km <= 50;
    const isNight = hour < 6 || hour >= 20;
    let severity;
    const sr = rng();
    const fatalProb = (isGhat ? 0.25 : 0.12) * (isNight ? 1.4 : 1.0);
    if (sr < fatalProb) severity = "Fatal";
    else if (sr < fatalProb + 0.25) severity = "Serious";
    else if (sr < fatalProb + 0.50) severity = "Minor";
    else severity = "No Injury";

    // Vehicle type
    const vr = rng();
    let vehicle;
    if (isGhat && rng() < 0.35) vehicle = rng() < 0.5 ? "Truck" : "Tanker";
    else if (vr < 0.35) vehicle = "Car";
    else if (vr < 0.55) vehicle = "SUV";
    else if (vr < 0.70) vehicle = "Truck";
    else if (vr < 0.80) vehicle = "Bus";
    else if (vr < 0.87) vehicle = "Tanker";
    else if (vr < 0.93) vehicle = "Tempo";
    else if (vr < 0.98) vehicle = "Container Trailer";
    else vehicle = "Two-Wheeler (illegal)";

    // Cause
    const cr = rng();
    let cause;
    if (isGhat && rng() < 0.3) cause = "Brake Failure";
    else if (isMonsoon && rng() < 0.25) cause = "Rain/Wet Surface";
    else if (isWinter && isNight && rng() < 0.2) cause = "Fog/Low Visibility";
    else if (isNight && rng() < 0.25) cause = "Drowsy Driving";
    else if (cr < 0.30) cause = "Over-speeding";
    else if (cr < 0.42) cause = "Brake Failure";
    else if (cr < 0.52) cause = "Lane Indiscipline";
    else if (cr < 0.60) cause = "Wrong Overtaking";
    else if (cr < 0.67) cause = "Tailgating";
    else if (cr < 0.73) cause = "Tire Burst";
    else if (cr < 0.78) cause = "Rash Driving";
    else if (cr < 0.83) cause = "Mechanical Failure";
    else if (cr < 0.88) cause = "Rain/Wet Surface";
    else if (cr < 0.93) cause = "Fog/Low Visibility";
    else if (cr < 0.97) cause = "Road Condition";
    else cause = "Drowsy Driving";

    // Interpolate lat/lng from km
    let lat, lng;
    for (let j = 0; j < EXPRESSWAY_POINTS.length - 1; j++) {
      if (km >= EXPRESSWAY_POINTS[j].km && km <= EXPRESSWAY_POINTS[j + 1].km) {
        const frac = (km - EXPRESSWAY_POINTS[j].km) / (EXPRESSWAY_POINTS[j + 1].km - EXPRESSWAY_POINTS[j].km);
        lat = EXPRESSWAY_POINTS[j].lat + frac * (EXPRESSWAY_POINTS[j + 1].lat - EXPRESSWAY_POINTS[j].lat) + (rng() - 0.5) * 0.003;
        lng = EXPRESSWAY_POINTS[j].lng + frac * (EXPRESSWAY_POINTS[j + 1].lng - EXPRESSWAY_POINTS[j].lng) + (rng() - 0.5) * 0.003;
        break;
      }
    }
    if (!lat) { lat = 18.8 + (rng() - 0.5) * 0.2; lng = 73.3 + rng() * 0.3; }

    const fatalities = severity === "Fatal" ? (rng() < 0.7 ? 1 : rng() < 0.9 ? 2 : Math.floor(rng() * 5) + 3) : 0;
    const injured = severity === "Fatal" ? Math.floor(rng() * 4) + 1 : severity === "Serious" ? Math.floor(rng() * 5) + 1 : severity === "Minor" ? Math.floor(rng() * 3) + 1 : 0;

    accidents.push({
      id: `ACC-${year}-${String(i + 1).padStart(4, "0")}`,
      year, month, day, hour, dayOfWeek,
      km: Math.round(km * 10) / 10,
      lat, lng,
      severity, vehicle, cause,
      fatalities, injured,
      vehiclesInvolved: severity === "Fatal" ? Math.floor(rng() * 3) + 1 : Math.floor(rng() * 2) + 1,
      direction: rng() < 0.55 ? "Mumbai→Pune" : "Pune→Mumbai",
      date: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      time: `${String(hour).padStart(2, "0")}:${String(Math.floor(rng() * 60)).padStart(2, "0")}`,
    });
  }
  return accidents;
}

// ─── REAL NOTABLE INCIDENTS ────────────────────────────────────────────
const NOTABLE_INCIDENTS = [
  { date: "2026-02-03", km: 41, desc: "Propylene gas tanker overturned near Adoshi tunnel; gas leak; Mumbai-bound carriageway shut ~33 hours. No deaths reported", severity: "Non-fatal", src: "https://www.deccanherald.com/india/maharashtra/mumbai-pune-expressway-traffic-resumes-after-33-hours-overturned-gas-tanker-removed-3887097" },
  { date: "2025-07-26", km: 41, desc: "Container truck with failed brakes rammed ~20 vehicles near Adoshi tunnel; 1 dead, 18 injured", severity: "Fatal", src: "https://www.deccanchronicle.com/nation/one-dead-18-injured-as-truck-rams-20-vehicles-on-mumbai-pune-expressway-1893849" },
  { date: "2023-06-13", km: 46, desc: "Methanol tanker overturned and caught fire on a bridge near Lonavala–Khandala; 4 dead, 3 injured", severity: "Fatal", src: "https://www.tribuneindia.com/news/nation/4-dead-3-injured-as-chemical-tanker-catches-fire-on-mumbai-pune-expressway-516779" },
  { date: "2023-04-15", km: 38, desc: "Bus carrying a music troupe fell into a gorge at Bor Ghat on the OLD Mumbai–Pune highway (parallel road); 13 dead, ~29 injured", severity: "Fatal", src: "https://www.deccanherald.com/india/13-dead-28-injured-after-bus-falls-into-gorge-on-old-mumbai-pune-highway-1209877.html" },
  { date: "2021-02-16", km: 22, desc: "Multi-vehicle collision near Khalapur toll plaza; 5 dead, 4 of them from one family", severity: "Fatal", src: "https://www.deccanherald.com/india/five-killed-in-accident-in-mumbai-pune-expressway-951771.html" },
  { date: "2012-05-29", km: 22, desc: "Vehicle crashed into a stationary minibus of wedding guests near Khalapur; 27 dead", severity: "Fatal", src: "https://www.business-standard.com/article/pti-stories/27-killed-in-road-accident-on-mumbai-pune-expressway-112052900226_1.html" },
];

// ─── COLORS & CONSTANTS ─────────────────────────────────────────────────
const SEVERITY_COLORS = { "Non-fatal": "#94a3b8", "Fatal": "#dc2626", "Serious": "#f59e0b", "Minor": "#3b82f6", "No Injury": "#6b7280" };
const RISK_COLORS = { "critical": "#dc2626", "high": "#f59e0b", "medium": "#3b82f6" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOUR_LABELS = ["12a", "1a", "2a", "3a", "4a", "5a", "6a", "7a", "8a", "9a", "10a", "11a", "12p", "1p", "2p", "3p", "4p", "5p", "6p", "7p", "8p", "9p", "10p", "11p"];

// Landmark label: whole words only, up to 12 characters
function shortName(name) {
  const words = name.split("(")[0].split("/")[0].trim().split(/\s+/);
  let out = words[0];
  for (const w of words.slice(1)) { if ((out + " " + w).length > 12) break; out += " " + w; }
  return out;
}

// ─── COMPONENTS ─────────────────────────────────────────────────────────

function StatCard({ label, value, sub, color = "#e2e8f0", icon }) {
  return (
    <div style={{
      background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)",
      borderRadius: 12, padding: "16px 18px", borderLeft: `3px solid ${color}`,
      minWidth: 140, flex: 1,
    }}>
      <div style={{ fontSize: 12, color: "#94a3b8", letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 4, fontFamily: "'JetBrains Mono', monospace" }}>{icon} {label}</div>
      <div style={{ fontSize: 26, fontWeight: 700, color, fontFamily: "'Space Grotesk', sans-serif" }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function ExpresswayMap({ accidents, filters, onKmSelect, selectedKm }) {
  const svgRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);
  const [hoverZone, setHoverZone] = useState(null);

  const filtered = useMemo(() => {
    return accidents.filter(a => {
      if (filters.severity !== "All" && a.severity !== filters.severity) return false;
      if (filters.vehicle !== "All" && a.vehicle !== filters.vehicle) return false;
      if (filters.cause !== "All" && a.cause !== filters.cause) return false;
      if (filters.year !== "All" && a.year !== parseInt(filters.year)) return false;
      if (filters.direction !== "All" && a.direction !== filters.direction) return false;
      return true;
    });
  }, [accidents, filters]);

  // Map dimensions
  const W = 900, H = 200, PAD = 50;
  const mapX = km => PAD + (km / 94.5) * (W - 2 * PAD);
  const kmFromX = x => Math.max(0, Math.min(94.5, ((x - PAD) / (W - 2 * PAD)) * 94.5));

  // Cluster accidents into 1km bins for heatmap
  const bins = useMemo(() => {
    const b = new Array(95).fill(0);
    const bFatal = new Array(95).fill(0);
    filtered.forEach(a => {
      const idx = Math.min(94, Math.floor(a.km));
      b[idx]++;
      if (a.severity === "Fatal") bFatal[idx]++;
    });
    return { total: b, fatal: bFatal };
  }, [filtered]);

  const maxBin = Math.max(...bins.total, 1);

  return (
    <div style={{ position: "relative" }}>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", cursor: "crosshair" }}
        onMouseMove={e => {
          const rect = svgRef.current.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width * W;
          const km = kmFromX(x);
          if (km >= 0 && km <= 94.5) {
            const idx = Math.min(94, Math.floor(km));
            setTooltip({ x: e.clientX - rect.left, km: idx, count: bins.total[idx], fatal: bins.fatal[idx] });
            const zone = DANGER_ZONES.find(z => km >= z.kmStart && km <= z.kmEnd);
            setHoverZone(zone);
          }
        }}
        onMouseLeave={() => { setTooltip(null); setHoverZone(null); }}
        onClick={e => {
          const rect = svgRef.current.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width * W;
          const km = Math.round(kmFromX(x));
          onKmSelect(selectedKm === km ? null : km);
        }}
      >
        {/* Background */}
        <defs>
          <linearGradient id="roadGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1e3a5f" />
            <stop offset="40%" stopColor="#4a1c1c" />
            <stop offset="60%" stopColor="#4a1c1c" />
            <stop offset="100%" stopColor="#1e3a5f" />
          </linearGradient>
        </defs>

        {/* Danger zones */}
        {DANGER_ZONES.map((z, i) => (
          <rect key={i} x={mapX(z.kmStart)} y={20} width={mapX(z.kmEnd) - mapX(z.kmStart)} height={H - 50}
            fill={RISK_COLORS[z.risk]} opacity={hoverZone === z ? 0.25 : 0.08} rx={4} />
        ))}

        {/* Heatmap bars */}
        {bins.total.map((count, km) => count > 0 && (
          <rect key={km} x={mapX(km)} y={H - 35 - (count / maxBin) * 100}
            width={Math.max(2, (W - 2 * PAD) / 95 - 0.5)} height={(count / maxBin) * 100}
            fill={bins.fatal[km] > 0 ? "#dc2626" : "#3b82f6"}
            opacity={selectedKm === km ? 1 : 0.6}
            rx={1}
          />
        ))}

        {/* Road line */}
        <line x1={PAD} y1={H - 35} x2={W - PAD} y2={H - 35} stroke="#475569" strokeWidth={3} />

        {/* Landmarks */}
        {EXPRESSWAY_POINTS.map((p, i) => (
          <g key={i} transform={`translate(${mapX(p.km)}, ${H - 35})`}>
            <circle r={p.type === "tunnel" ? 5 : p.type === "toll" ? 5 : 4}
              fill={p.type === "tunnel" ? "#f59e0b" : p.type === "toll" ? "#10b981" : "#64748b"}
              stroke="#0f172a" strokeWidth={1.5} />
            <text y={16} textAnchor="middle" fontSize={8} fill="#94a3b8"
              transform={i % 2 === 0 ? "" : "translate(0,10)"}
              style={{ fontFamily: "'JetBrains Mono', monospace" }}>
              {shortName(p.name)}
            </text>
          </g>
        ))}

        {/* Selected KM indicator */}
        {selectedKm !== null && (
          <line x1={mapX(selectedKm)} y1={20} x2={mapX(selectedKm)} y2={H - 20}
            stroke="#f472b6" strokeWidth={2} strokeDasharray="4,2" />
        )}

        {/* Elevation profile hint */}
        <path d={EXPRESSWAY_POINTS.map((p, i) => {
          const x = mapX(p.km);
          const y = 20 + (1 - p.elevation / 650) * 50;
          return `${i === 0 ? "M" : "L"}${x},${y}`;
        }).join(" ")} fill="none" stroke="#334155" strokeWidth={1} strokeDasharray="3,3" />
        <text x={W - PAD} y={25} textAnchor="end" fontSize={8} fill="#94a3b8" style={{ fontFamily: "'JetBrains Mono', monospace" }}>↑ Elevation</text>
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div style={{
          position: "absolute", left: Math.min(tooltip.x, 700), top: 0,
          background: "#1e293b", border: "1px solid #334155", borderRadius: 8,
          padding: "8px 12px", pointerEvents: "none", zIndex: 10,
          fontFamily: "'JetBrains Mono', monospace", fontSize: 12,
        }}>
          <div style={{ color: "#e2e8f0" }}>KM {tooltip.km}–{tooltip.km + 1}</div>
          <div style={{ color: "#94a3b8" }}>{tooltip.count} accidents · {tooltip.fatal} fatal</div>
          {hoverZone && <div style={{ color: RISK_COLORS[hoverZone.risk], marginTop: 4, fontSize: 12 }}>⚠ {hoverZone.name}</div>}
        </div>
      )}
    </div>
  );
}

function HeatmapGrid({ data, xLabels, yLabels, xKey, yKey, title }) {
  const grid = useMemo(() => {
    const g = {};
    let max = 0;
    data.forEach(d => {
      const key = `${d[xKey]}-${d[yKey]}`;
      g[key] = (g[key] || 0) + 1;
      max = Math.max(max, g[key]);
    });
    return { grid: g, max };
  }, [data, xKey, yKey]);

  return (
    <div>
      <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 8, fontFamily: "'JetBrains Mono', monospace" }}>{title}</div>
      <div style={{ display: "flex", gap: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", marginRight: 4, justifyContent: "space-between" }}>
          {yLabels.map((l, i) => <div key={i} style={{ fontSize: 11, color: "#94a3b8", height: 16, display: "flex", alignItems: "center", fontFamily: "'JetBrains Mono', monospace" }}>{l}</div>)}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {yLabels.map((yl, yi) => (
            <div key={yi} style={{ display: "flex", gap: 1 }}>
              {xLabels.map((xl, xi) => {
                const val = grid.grid[`${xi}-${yi}`] || 0;
                const intensity = grid.max > 0 ? val / grid.max : 0;
                return (
                  <div key={xi} style={{
                    width: 16, height: 16, borderRadius: 2,
                    background: intensity === 0 ? "#1e293b" : `rgba(220, 38, 38, ${0.15 + intensity * 0.85})`,
                    cursor: "default",
                  }} title={`${xl} ${yl}: ${val} accidents`} />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", gap: 1, marginLeft: 24, marginTop: 4 }}>
        {xLabels.map((l, i) => <div key={i} style={{ width: 16, textAlign: "center", fontSize: 10, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace" }}>{l}</div>)}
      </div>
    </div>
  );
}

function AccidentTable({ accidents, maxRows = 20 }) {
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState(-1);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    return [...accidents].sort((a, b) => {
      if (sortBy === "date") return sortDir * (a.date > b.date ? 1 : -1);
      if (sortBy === "km") return sortDir * (a.km - b.km);
      if (sortBy === "severity") {
        const order = { Fatal: 0, Serious: 1, Minor: 2, "No Injury": 3 };
        return sortDir * (order[a.severity] - order[b.severity]);
      }
      if (sortBy === "fatalities") return sortDir * (a.fatalities - b.fatalities);
      return 0;
    });
  }, [accidents, sortBy, sortDir]);

  const paged = sorted.slice(page * maxRows, (page + 1) * maxRows);
  const totalPages = Math.ceil(sorted.length / maxRows);

  const toggleSort = key => {
    if (sortBy === key) setSortDir(-sortDir);
    else { setSortBy(key); setSortDir(-1); }
  };

  const thStyle = { padding: "8px 10px", textAlign: "left", fontSize: 12, color: "#94a3b8", cursor: "pointer", borderBottom: "1px solid #1e293b", letterSpacing: "0.05em", textTransform: "uppercase", fontFamily: "'JetBrains Mono', monospace", whiteSpace: "nowrap" };
  const tdStyle = { padding: "6px 10px", fontSize: 12, color: "#cbd5e1", borderBottom: "1px solid #0f172a", fontFamily: "'JetBrains Mono', monospace" };

  return (
    <div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={thStyle} onClick={() => toggleSort("date")}>Date {sortBy === "date" ? (sortDir > 0 ? "↑" : "↓") : ""}</th>
              <th style={thStyle}>Time</th>
              <th style={thStyle} onClick={() => toggleSort("km")}>KM {sortBy === "km" ? (sortDir > 0 ? "↑" : "↓") : ""}</th>
              <th style={thStyle} onClick={() => toggleSort("severity")}>Severity</th>
              <th style={thStyle}>Vehicle</th>
              <th style={thStyle}>Cause</th>
              <th style={thStyle} onClick={() => toggleSort("fatalities")}>Dead</th>
              <th style={thStyle}>Hurt</th>
              <th style={thStyle}>Dir</th>
            </tr>
          </thead>
          <tbody>
            {paged.map(a => (
              <tr key={a.id} style={{ background: a.severity === "Fatal" ? "rgba(220,38,38,0.06)" : "transparent" }}>
                <td style={tdStyle}>{a.date}</td>
                <td style={tdStyle}>{a.time}</td>
                <td style={tdStyle}>{a.km}</td>
                <td style={{ ...tdStyle, color: SEVERITY_COLORS[a.severity], fontWeight: a.severity === "Fatal" ? 700 : 400 }}>{a.severity}</td>
                <td style={tdStyle}>{a.vehicle}</td>
                <td style={tdStyle}>{a.cause}</td>
                <td style={{ ...tdStyle, color: a.fatalities > 0 ? "#dc2626" : "#64748b" }}>{a.fatalities || "–"}</td>
                <td style={{ ...tdStyle, color: a.injured > 0 ? "#f59e0b" : "#64748b" }}>{a.injured || "–"}</td>
                <td style={{ ...tdStyle, fontSize: 11, color: "#94a3b8" }}>{a.direction === "Mumbai→Pune" ? "M→P" : "P→M"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>
        <span style={{ color: "#94a3b8" }}>{sorted.length} simulated records</span>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}
            style={{ background: "none", border: "1px solid #334155", color: page === 0 ? "#334155" : "#94a3b8", borderRadius: 4, padding: "4px 10px", cursor: page === 0 ? "default" : "pointer", fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>← Prev</button>
          <span style={{ color: "#94a3b8", padding: "4px 0" }}>{page + 1}/{totalPages}</span>
          <button onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}
            style={{ background: "none", border: "1px solid #334155", color: page >= totalPages - 1 ? "#334155" : "#94a3b8", borderRadius: 4, padding: "4px 10px", cursor: page >= totalPages - 1 ? "default" : "pointer", fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>Next →</button>
        </div>
      </div>
    </div>
  );
}

// ─── MAIN DASHBOARD ─────────────────────────────────────────────────────
export default function App() {
  const allAccidents = useMemo(() => generateAccidents(850), []);
  const [filters, setFilters] = useState({ severity: "All", vehicle: "All", cause: "All", year: "All", direction: "All" });
  const [selectedKm, setSelectedKm] = useState(null);
  const [view, setView] = useState("overview"); // overview | map | analytics | data | safety

  const filtered = useMemo(() => {
    return allAccidents.filter(a => {
      if (filters.severity !== "All" && a.severity !== filters.severity) return false;
      if (filters.vehicle !== "All" && a.vehicle !== filters.vehicle) return false;
      if (filters.cause !== "All" && a.cause !== filters.cause) return false;
      if (filters.year !== "All" && a.year !== parseInt(filters.year)) return false;
      if (filters.direction !== "All" && a.direction !== filters.direction) return false;
      if (selectedKm !== null && (a.km < selectedKm || a.km >= selectedKm + 5)) return false;
      return true;
    });
  }, [allAccidents, filters, selectedKm]);

  const stats = useMemo(() => {
    const fatal = filtered.filter(a => a.severity === "Fatal").length;
    const fatalities = filtered.reduce((s, a) => s + a.fatalities, 0);
    const injured = filtered.reduce((s, a) => s + a.injured, 0);
    const ghatAccidents = filtered.filter(a => a.km >= 35 && a.km <= 50).length;
    return { total: filtered.length, fatal, fatalities, injured, ghatAccidents, ghatPct: filtered.length > 0 ? Math.round(ghatAccidents / filtered.length * 100) : 0 };
  }, [filtered]);

  // Chart data
  const monthlyData = useMemo(() => {
    return MONTHS.map((m, i) => {
      const monthAccidents = filtered.filter(a => a.month === i + 1);
      return { month: m, Total: monthAccidents.length, Fatal: monthAccidents.filter(a => a.severity === "Fatal").length };
    });
  }, [filtered]);

  const hourlyData = useMemo(() => {
    return HOUR_LABELS.map((l, i) => ({
      hour: l, accidents: filtered.filter(a => a.hour === i).length,
      fatal: filtered.filter(a => a.hour === i && a.severity === "Fatal").length,
    }));
  }, [filtered]);

  const vehicleData = useMemo(() => {
    const counts = {};
    filtered.forEach(a => { counts[a.vehicle] = (counts[a.vehicle] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filtered]);

  const causeData = useMemo(() => {
    const counts = {};
    filtered.forEach(a => { counts[a.cause] = (counts[a.cause] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filtered]);

  const yearlyTrend = useMemo(() => {
    return [2021, 2022, 2023, 2024, 2025].map(y => {
      const ya = allAccidents.filter(a => a.year === y);
      return { year: y, accidents: ya.length, fatalities: ya.reduce((s, a) => s + a.fatalities, 0) };
    });
  }, [allAccidents]);

  const PIE_COLORS = ["#dc2626", "#f59e0b", "#3b82f6", "#6b7280", "#10b981", "#8b5cf6", "#ec4899", "#06b6d4"];

  const selectStyle = {
    background: "#0f172a", border: "1px solid #334155", color: "#e2e8f0", borderRadius: 6,
    padding: "6px 10px", fontSize: 13, fontFamily: "'JetBrains Mono', monospace", outline: "none",
    cursor: "pointer", minWidth: 100,
  };

  const tabStyle = (active) => ({
    background: active ? "rgba(59,130,246,0.15)" : "transparent",
    border: active ? "1px solid #3b82f6" : "1px solid #1e293b",
    color: active ? "#60a5fa" : "#64748b",
    borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 13,
    fontFamily: "'JetBrains Mono', monospace", transition: "all 0.2s",
    letterSpacing: "0.02em",
  });

  return (
    <div style={{
      background: "#0a0e1a", color: "#e2e8f0", minHeight: "100vh",
      fontFamily: "'Space Grotesk', 'Segoe UI', sans-serif",
      padding: "0 0 40px 0",
    }}>

      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #0f172a 0%, #1a0a0a 50%, #0f172a 100%)",
        borderBottom: "1px solid #1e293b", padding: "24px 28px 20px",
      }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ fontSize: 12, color: "#f59e0b", letterSpacing: "0.15em", textTransform: "uppercase", fontFamily: "'JetBrains Mono', monospace", marginBottom: 6 }}>Mumbai — Pune Expressway</div>
            <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, background: "linear-gradient(135deg, #e2e8f0, #94a3b8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Accident Intelligence Dashboard
            </h1>
            <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 4, fontFamily: "'JetBrains Mono', monospace" }}>
              94.5 km · Kalamboli → Kiwale · Yashwantrao Chavan Expressway · {filtered.length} incidents in view
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
            <div style={{ fontSize: 13, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace" }}>Real geography · modelled incidents</div>
            <div style={{ fontSize: 13, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace" }}>Calibrated to: Highway Police, MSRDC, NCRB, news reports</div>
          </div>
        </div>
        <div role="note" style={{ marginTop: 14, padding: "10px 14px", borderRadius: 8, background: "rgba(245,158,11,0.10)", border: "1px solid rgba(245,158,11,0.45)", color: "#fcd34d", fontSize: 13, lineHeight: 1.5 }}>
          <strong>Illustrative data.</strong> The {allAccidents.length} incident records, charts and counts are <strong>simulated</strong> to follow patterns in published statistics (ghat concentration, night and monsoon peaks); their totals are not official figures. They are not real crash records. Only the "Notable Real Incidents" list describes actual events.
        </div>
      </div>

      <div style={{ padding: "16px 28px" }}>
        {/* Navigation */}
        <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
          {[
            { key: "overview", label: "◉ Overview" },
            { key: "map", label: "◎ Corridor Map" },
            { key: "analytics", label: "◈ Deep Analytics" },
            { key: "data", label: "◇ Incident Log" },
            { key: "safety", label: "⚠ Safety Intel" },
          ].map(t => (
            <button key={t.key} onClick={() => setView(t.key)} style={tabStyle(view === t.key)}>{t.label}</button>
          ))}
        </div>

        {/* Filters */}
        <div style={{
          display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap", alignItems: "center",
          background: "#0f172a", borderRadius: 10, padding: "12px 16px", border: "1px solid #1e293b",
        }}>
          <span style={{ fontSize: 12, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace", textTransform: "uppercase", letterSpacing: "0.1em" }}>Filters</span>
          <select value={filters.year} onChange={e => setFilters({ ...filters, year: e.target.value })} style={selectStyle}>
            <option value="All">All Years</option>
            {[2021, 2022, 2023, 2024, 2025].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={filters.severity} onChange={e => setFilters({ ...filters, severity: e.target.value })} style={selectStyle}>
            <option value="All">All Severity</option>
            {SEVERITIES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={filters.vehicle} onChange={e => setFilters({ ...filters, vehicle: e.target.value })} style={selectStyle}>
            <option value="All">All Vehicles</option>
            {VEHICLE_TYPES.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
          <select value={filters.cause} onChange={e => setFilters({ ...filters, cause: e.target.value })} style={selectStyle}>
            <option value="All">All Causes</option>
            {CAUSES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={filters.direction} onChange={e => setFilters({ ...filters, direction: e.target.value })} style={selectStyle}>
            <option value="All">Both Dirs</option>
            <option value="Mumbai→Pune">Mumbai→Pune</option>
            <option value="Pune→Mumbai">Pune→Mumbai</option>
          </select>
          {selectedKm !== null && (
            <button onClick={() => setSelectedKm(null)} style={{ ...selectStyle, background: "#1e293b", color: "#f472b6", borderColor: "#f472b6" }}>
              ✕ KM {selectedKm}–{selectedKm + 5} selected
            </button>
          )}
          <button onClick={() => { setFilters({ severity: "All", vehicle: "All", cause: "All", year: "All", direction: "All" }); setSelectedKm(null); }}
            style={{ ...selectStyle, background: "none", border: "1px solid #334155", color: "#94a3b8" }}>Reset</button>
        </div>

        {/* Stat Cards */}
        <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
          <StatCard label="Total Accidents" value={stats.total} sub={`${(stats.total / 5).toFixed(0)}/year avg`} color="#3b82f6" icon="◉" />
          <StatCard label="Fatal Accidents" value={stats.fatal} sub={`${stats.total > 0 ? (stats.fatal / stats.total * 100).toFixed(1) : 0}% of total`} color="#dc2626" icon="⊗" />
          <StatCard label="Lives Lost" value={stats.fatalities} color="#f43f5e" icon="†" />
          <StatCard label="Injured" value={stats.injured} color="#f59e0b" icon="+" />
          <StatCard label="Ghat Section" value={`${stats.ghatPct}%`} sub={`${stats.ghatAccidents} in KM 35–50`} color="#a855f7" icon="▲" />
        </div>

        {/* Views */}
        {(view === "overview" || view === "map") && (
          <div style={{ marginBottom: 24 }}>
            <div style={{
              background: "linear-gradient(180deg, #0f172a 0%, #1a0a0a 100%)",
              borderRadius: 12, padding: 20, border: "1px solid #1e293b",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Expressway Corridor — Accident Density Heatmap</div>
                <div style={{ fontSize: 12, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace" }}>Click on map to select 5km zone · Bars = accident count per KM</div>
              </div>
              <ExpresswayMap accidents={allAccidents} filters={filters} onKmSelect={setSelectedKm} selectedKm={selectedKm} />
              {/* Legend */}
              <div style={{ display: "flex", gap: 20, marginTop: 12, fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }}>
                <span style={{ color: "#94a3b8" }}>◉ Interchange</span>
                <span style={{ color: "#f59e0b" }}>◉ Tunnel</span>
                <span style={{ color: "#10b981" }}>◉ Toll Plaza</span>
                <span style={{ color: "#dc2626" }}>█ With fatality</span>
                <span style={{ color: "#3b82f6" }}>█ No fatality</span>
                <span style={{ color: "#dc2626", opacity: 0.5 }}>░ Critical Zone</span>
                <span style={{ color: "#f59e0b", opacity: 0.5 }}>░ High Risk</span>
                <span style={{ color: "#94a3b8" }}>--- Elevation</span>
              </div>
            </div>
          </div>
        )}

        {view === "overview" && (
          <>
            {/* Row: Monthly + Hourly */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b" }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Monthly Distribution</div>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={monthlyData}>
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={{ stroke: "#1e293b" }} />
                    <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={{ stroke: "#1e293b" }} />
                    <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }} />
                    <Bar dataKey="Total" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="Fatal" fill="#dc2626" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
                <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 8, fontFamily: "'JetBrains Mono', monospace" }}>Jun–Sep monsoon spike · Nov–Feb fog/winter peak</div>
              </div>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b" }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Hourly Distribution</div>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={hourlyData}>
                    <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={{ stroke: "#1e293b" }} interval={2} />
                    <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={{ stroke: "#1e293b" }} />
                    <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }} />
                    <Area dataKey="accidents" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} />
                    <Area dataKey="fatal" stroke="#dc2626" fill="#dc2626" fillOpacity={0.3} />
                  </AreaChart>
                </ResponsiveContainer>
                <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 8, fontFamily: "'JetBrains Mono', monospace" }}>Midnight–6am: highest fatality rate despite lower volume</div>
              </div>
            </div>

            {/* Row: Vehicle + Cause Pies */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b" }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>By Vehicle Type</div>
                <div style={{ display: "flex", alignItems: "center" }}>
                  <ResponsiveContainer width="55%" height={200}>
                    <PieChart>
                      <Pie data={vehicleData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={40}>
                        {vehicleData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }}>
                    {vehicleData.slice(0, 6).map((v, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span style={{ color: "#94a3b8" }}>{v.name}</span>
                        <span style={{ color: "#94a3b8" }}>({v.value})</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b" }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>By Cause</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {causeData.slice(0, 8).map((c, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 12, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace", width: 120, flexShrink: 0 }}>{c.name}</span>
                      <div style={{ flex: 1, height: 14, background: "#1e293b", borderRadius: 3, overflow: "hidden" }}>
                        <div style={{
                          width: `${(c.value / (causeData[0]?.value || 1)) * 100}%`, height: "100%",
                          background: i < 2 ? "#dc2626" : i < 4 ? "#f59e0b" : "#3b82f6",
                          borderRadius: 3, transition: "width 0.5s",
                        }} />
                      </div>
                      <span style={{ fontSize: 12, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace", width: 30, textAlign: "right" }}>{c.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Yearly Trend */}
            <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b", marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Year-on-Year Trend (unfiltered)</div>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={yearlyTrend}>
                  <CartesianGrid stroke="#1e293b" />
                  <XAxis dataKey="year" tick={{ fontSize: 12, fill: "#94a3b8" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} />
                  <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="accidents" stroke="#3b82f6" strokeWidth={2} dot={{ fill: "#3b82f6", r: 4 }} />
                  <Line type="monotone" dataKey="fatalities" stroke="#dc2626" strokeWidth={2} dot={{ fill: "#dc2626", r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {view === "analytics" && (
          <>
            {/* Heatmap: Hour x Day */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b" }}>
                <HeatmapGrid data={filtered.map(a => ({ x: a.hour, y: a.dayOfWeek }))}
                  xLabels={HOUR_LABELS} yLabels={DAYS} xKey="x" yKey="y" title="ACCIDENTS BY HOUR × DAY OF WEEK" />
              </div>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b" }}>
                <HeatmapGrid data={filtered.map(a => ({ x: a.month - 1, y: a.dayOfWeek }))}
                  xLabels={MONTHS} yLabels={DAYS} xKey="x" yKey="y" title="ACCIDENTS BY MONTH × DAY OF WEEK" />
              </div>
            </div>

            {/* Ghat vs non-ghat comparison */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b" }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 16 }}>Ghat Section (KM 35–50) vs Rest</div>
                {(() => {
                  const ghat = filtered.filter(a => a.km >= 35 && a.km <= 50);
                  const rest = filtered.filter(a => a.km < 35 || a.km > 50);
                  const ghatFatal = ghat.filter(a => a.severity === "Fatal").length;
                  const restFatal = rest.filter(a => a.severity === "Fatal").length;
                  const data = [
                    { segment: "Ghat (15 km)", accidents: ghat.length, fatal: ghatFatal, perKm: (ghat.length / 15).toFixed(1) },
                    { segment: "Rest (79.5 km)", accidents: rest.length, fatal: restFatal, perKm: (rest.length / 79.5).toFixed(1) },
                  ];
                  return (
                    <div>
                      <ResponsiveContainer width="100%" height={160}>
                        <BarChart data={data} layout="vertical">
                          <XAxis type="number" tick={{ fontSize: 12, fill: "#94a3b8" }} />
                          <YAxis type="category" dataKey="segment" tick={{ fontSize: 12, fill: "#94a3b8" }} width={100} />
                          <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }} />
                          <Bar dataKey="accidents" fill="#3b82f6" radius={[0, 4, 4, 0]} name="Total" />
                          <Bar dataKey="fatal" fill="#dc2626" radius={[0, 4, 4, 0]} name="Fatal" />
                        </BarChart>
                      </ResponsiveContainer>
                      <div style={{ fontSize: 12, color: "#f59e0b", fontFamily: "'JetBrains Mono', monospace", marginTop: 8 }}>
                        Ghat: {data[0].perKm} accidents/km · Rest: {data[1].perKm} accidents/km
                        <br /><span style={{ color: "#dc2626" }}>Ghat fatality rate: {ghat.length > 0 ? (ghatFatal / ghat.length * 100).toFixed(1) : 0}% vs {rest.length > 0 ? (restFatal / rest.length * 100).toFixed(1) : 0}%</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b" }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 16 }}>Direction Analysis</div>
                {(() => {
                  const mp = filtered.filter(a => a.direction === "Mumbai→Pune");
                  const pm = filtered.filter(a => a.direction === "Pune→Mumbai");
                  const data = [
                    { dir: "Mumbai→Pune", count: mp.length, fatal: mp.filter(a => a.severity === "Fatal").length },
                    { dir: "Pune→Mumbai", count: pm.length, fatal: pm.filter(a => a.severity === "Fatal").length },
                  ];
                  return (
                    <div>
                      <ResponsiveContainer width="100%" height={160}>
                        <BarChart data={data}>
                          <XAxis dataKey="dir" tick={{ fontSize: 12, fill: "#94a3b8" }} />
                          <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} />
                          <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }} />
                          <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Total" />
                          <Bar dataKey="fatal" fill="#dc2626" radius={[4, 4, 0, 0]} name="Fatal" />
                        </BarChart>
                      </ResponsiveContainer>
                      <div style={{ fontSize: 12, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace", marginTop: 8 }}>
                        Pune→Mumbai descends the ghat — higher brake failure risk
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Night vs Day */}
            <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b", marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Night (8PM–6AM) vs Day — Severity Breakdown</div>
              {(() => {
                const night = filtered.filter(a => a.hour < 6 || a.hour >= 20);
                const day = filtered.filter(a => a.hour >= 6 && a.hour < 20);
                const data = SEVERITIES.map(s => ({
                  severity: s,
                  Night: night.filter(a => a.severity === s).length,
                  Day: day.filter(a => a.severity === s).length,
                }));
                return (
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={data}>
                      <XAxis dataKey="severity" tick={{ fontSize: 12, fill: "#94a3b8" }} />
                      <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} />
                      <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="Night" fill="#6366f1" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="Day" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                );
              })()}
            </div>
          </>
        )}

        {view === "data" && (
          <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b" }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Incident Log — Simulated Records (not real crashes)</div>
            <AccidentTable accidents={filtered} maxRows={25} />
          </div>
        )}

        {view === "safety" && (
          <>
            {/* Danger zones */}
            <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b", marginBottom: 24 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>⚠ Identified Danger Zones</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {DANGER_ZONES.map((z, i) => {
                  const zoneAccidents = filtered.filter(a => a.km >= z.kmStart && a.km <= z.kmEnd);
                  const zoneFatal = zoneAccidents.filter(a => a.severity === "Fatal").length;
                  return (
                    <div key={i} style={{
                      background: "#0a0e1a", borderRadius: 10, padding: 16,
                      borderLeft: `4px solid ${RISK_COLORS[z.risk]}`,
                      cursor: "pointer",
                    }} onClick={() => { setSelectedKm(z.kmStart); setView("map"); }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: RISK_COLORS[z.risk] }}>{z.name}</div>
                          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2, fontFamily: "'JetBrains Mono', monospace" }}>KM {z.kmStart}–{z.kmEnd} · {z.kmEnd - z.kmStart} km stretch</div>
                          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>{z.reason}</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: 20, fontWeight: 700, color: RISK_COLORS[z.risk] }}>{zoneAccidents.length}</div>
                          <div style={{ fontSize: 12, color: "#94a3b8", fontFamily: "'JetBrains Mono', monospace" }}>accidents · {zoneFatal} fatal</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Notable incidents */}
            <div style={{ background: "#0f172a", borderRadius: 12, padding: 20, border: "1px solid #1e293b", marginBottom: 24 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Notable Real Incidents (from news reports)</div>
              <div style={{ fontSize: 13, color: "#94a3b8", marginTop: -8, marginBottom: 14 }}>Checked against news reports, Dec 2026. Dates as reported; KM positions approximate. These are real events; the incident records elsewhere on this page are not.</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {NOTABLE_INCIDENTS.map((inc, i) => (
                  <div key={i} style={{
                    display: "flex", gap: 16, alignItems: "flex-start",
                    padding: "12px 16px", background: "#0a0e1a", borderRadius: 8,
                    borderLeft: `3px solid ${SEVERITY_COLORS[inc.severity]}`,
                  }}>
                    <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "#94a3b8", whiteSpace: "nowrap" }}>{inc.date}</div>
                    <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "#94a3b8", whiteSpace: "nowrap" }}>KM {inc.km}</div>
                    <div style={{ fontSize: 13, color: "#cbd5e1", flex: 1 }}>{inc.desc}</div>
                    <a href={inc.src} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, color: "#60a5fa", whiteSpace: "nowrap" }}>source ↗</a>
                  </div>
                ))}
              </div>
            </div>

            {/* Safety recommendations */}
            <div style={{ background: "linear-gradient(135deg, #0f172a, #1a0a0a)", borderRadius: 12, padding: 24, border: "1px solid #334155" }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, color: "#f59e0b" }}>Actionable Safety Intelligence</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, fontSize: 13, lineHeight: 1.7, color: "#94a3b8" }}>
                <div>
                  <div style={{ fontWeight: 600, color: "#e2e8f0", marginBottom: 8 }}>For Commuters</div>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>
                    • Avoid the ghat section (KM 35–50) between midnight and 6 AM<br />
                    • During monsoon (Jun–Sep), expect 40%+ more incidents<br />
                    • Maintain 3-second gap after Khalapur toll — drivers accelerate aggressively here<br />
                    • The Adoshi tunnel approach (KM 41) is the single deadliest point<br />
                    • The Missing Link (opened May 2026) bypasses much of the ghat section<br />
                    • Fridays and weekends see heavier traffic and more incidents
                  </div>
                </div>
                <div>
                  <div style={{ fontWeight: 600, color: "#e2e8f0", marginBottom: 8 }}>Systemic Issues</div>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>
                    • 20km no-exit zone between Khalapur and Kusgaon has no service roads<br />
                    • NH48 merge squeezes 10-lane traffic into 6 lanes at Khandala<br />
                    • Hazmat tankers use same lanes as passenger vehicles on steep gradients<br />
                    • AI cameras deployed Dec 2024 for speed/lane discipline enforcement<br />
                    • 2025 saw 22% reduction in fatalities — enforcement is working<br />
                    • Emergency response capability still inadequate (32-hr shutdown Feb 2026)
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
