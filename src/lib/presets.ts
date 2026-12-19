import type { CableType, CableWork, LineFeature, LineKind, PedType, PipeRole, PointFeature, PointKind, Tool, VaultType } from "./types";
import { isAerialOp, isCableType } from "./types";
import { LINE_KINDS, POINT_KINDS } from "./types";
import { cableEntries, reportedFeet, strandSplit } from "./geo";

export const LINE_WIDTH = 3;
export const DROP_WIDTH = 1.5;

export function lineWidth(kind: LineKind): number {
  if (kind === "drop") return DROP_WIDTH;
  if (kind === "road") return 12;
  return LINE_WIDTH;
}

export const LINE_INK_COLORS = ["#ffffff", "#facc15", "#fb923c", "#f87171", "#f472b6", "#38bdf8", "#4ade80", "#c084fc", "#a1a1aa"];
export const LINE_INK_WEIGHTS = [1.5, 3, 6];

export function lineWeightOf(line: { kind: LineKind; weight?: number }): number {
  if (line.kind !== "line") return lineWidth(line.kind);
  return LINE_INK_WEIGHTS.includes(Number(line.weight)) ? Number(line.weight) : LINE_WIDTH;
}

export function linePaint(line: { kind: LineKind; aerialMode?: string; stroke?: string }): string {
  if (line.kind === "line") return /^#[0-9a-f]{6}$/i.test(line.stroke ?? "") ? (line.stroke as string) : "#ffffff";
  if (line.kind === "aerial-new" && line.aerialMode === "work") return OVERLASH_PRESET.color;
  return linePreset(line.kind).color;
}

export function labelPaint(line: { kind: LineKind; aerialMode?: string; stroke?: string }): string {
  if (line.kind === "drop") return "#a16207";
  return linePaint(line);
}

export function lineOpacity(kind: LineKind): number {
  return kind === "road" ? 0.5 : 1;
}

export function canResize(kind: PointKind): boolean {
  return kind === "pedestal" || kind === "vault" || kind === "mdu" || kind === "pole";
}

export function objectScale(kind: PointKind, size: string | undefined): number {
  const step = size === "big" ? "big" : size === "med" ? "med" : "std";
  if (kind === "pedestal") {
    if (step === "big") return 1.6;
    if (step === "med") return 1.3;
    return 1;
  }
  if (kind === "vault") {
    if (step === "big") return 1.6;
    if (step === "std") return 0.77;
    return 1;
  }
  return step === "big" ? 1.6 : 1;
}

export const PED_TYPES: { id: Exclude<PedType, "">; letter: string; legend: string }[] = [
  { id: "s", letter: "S", legend: "small ped" },
  { id: "m", letter: "M", legend: "Medium LE ped" },
  { id: "l", letter: "L", legend: "Large amp ped" },
  { id: "dh", letter: "DH", legend: "Doghouse ped" },
  { id: "dd", letter: "DD", legend: "double door node ped" },
];

export function isPedType(value: unknown): value is Exclude<PedType, ""> {
  return PED_TYPES.some((type) => type.id === value);
}

export function pedLegend(type: Exclude<PedType, "">): string {
  return PED_TYPES.find((item) => item.id === type)?.legend ?? "ped";
}

/** Typed peds are smaller than the plain 22px square. Rotation is 0–7, in 45° steps. */
export function pedestalBody(type: PedType): { w: number; h: number } {
  if (type === "l") return { w: 26, h: 20 };
  if (type === "dh" || type === "dd") return { w: 36, h: 20 };
  if (type === "s" || type === "m") return { w: 17, h: 17 };
  return { w: 22, h: 22 };
}

export function pedestalDir(value: unknown): number {
  if (value === true) return 2;
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return ((Math.round(n) % 8) + 8) % 8;
}

export function pedestalPixels(type: PedType, dir: number): { w: number; h: number } {
  const body = pedestalBody(type);
  if (!pedestalRotates(type)) return body;
  const rad = (pedestalDir(dir) * Math.PI) / 4;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  return {
    w: Math.max(body.w, Math.ceil(body.w * c + body.h * s) + 2),
    h: Math.max(body.h, Math.ceil(body.w * s + body.h * c) + 2),
  };
}

export function pedestalColor(type: PedType): { fill: string; ink: string } {
  if (type === "m") return { fill: "#4f46e5", ink: "#ffffff" };
  if (type === "l") return { fill: "#a16207", ink: "#ffffff" };
  if (type === "dh") return { fill: "#0891b2", ink: "#ffffff" };
  if (type === "dd") return { fill: "#c026d3", ink: "#ffffff" };
  return { fill: "#f4f4f5", ink: "#111113" };
}

export function pedestalRotates(type: PedType): boolean {
  return type === "l" || type === "dh" || type === "dd";
}

export const VAULT_TYPES: { id: Exclude<VaultType, "">; legend: string }[] = [
  { id: "s", legend: "flower pot vault" },
];

export function isVaultType(value: unknown): value is Exclude<VaultType, ""> {
  return value === "s";
}

export function vaultPixels(): { w: number; h: number } {
  return { w: 16, h: 16 };
}

export function vaultColor(type: VaultType): { fill: string; ink: string } {
  if (type === "s") return { fill: "#a3e635", ink: "#111113" };
  return { fill: "#f4f4f5", ink: "#111113" };
}

export function pointIconScale(kind: PointKind): number {
  if (kind === "passing") return 0.22;
  if (kind === "pin") return 0.56;
  if (kind === "pole" || kind === "pedestal" || kind === "vault") return 0.8;
  return 0.34;
}

export interface LinePreset {
  id: LineKind;
  label: string;
  short: string;
  fullLabel: string;
  color: string;
  kmlColor: string;
}

export interface PointPreset {
  id: PointKind;
  label: string;
  short: string;
  fullLabel: string;
}

export const LINE_PRESETS: LinePreset[] = [
  {
    id: "ug-new",
    label: "UG New",
    short: "UG",
    fullLabel: "Underground — New",
    color: "#22c55e",
    kmlColor: "ff5ec522",
  },
  {
    id: "ug-pull",
    label: "UG Pull",
    short: "Pull",
    fullLabel: "Underground — Pull Through",
    color: "#2563eb",
    kmlColor: "ffeb6325",
  },
  {
    id: "aerial-new",
    label: "Aerial",
    short: "Aer",
    fullLabel: "Aerial",
    color: "#ea580c",
    kmlColor: "ff0c58ea",
  },
  {
    id: "drop",
    label: "Drop",
    short: "Drop",
    fullLabel: "Drop",
    color: "#f5d90a",
    kmlColor: "ff0ad9f5",
  },
];

export const CONDUIT_PRESETS: LinePreset[] = [
  {
    id: "in-4",
    label: "4 in",
    short: "4 in",
    fullLabel: "4 in",
    color: "#a855f7",
    kmlColor: "fff755a8",
  },
  {
    id: "in-2",
    label: "2 in",
    short: "2 in",
    fullLabel: "2 in",
    color: "#14b8a6",
    kmlColor: "ffa6b814",
  },
  {
    id: "in-075",
    label: "3/4 in",
    short: "3/4",
    fullLabel: "3/4 in",
    color: "#ef4444",
    kmlColor: "ff4444ef",
  },
];

export const GENERIC_LINE: LinePreset = {
  id: "line",
  label: "Line",
  short: "Line",
  fullLabel: "Line",
  color: "#ffffff",
  kmlColor: "ffffffff",
};

export const ROAD_PRESET: LinePreset = {
  id: "road",
  label: "Road",
  short: "Road",
  fullLabel: "Road",
  color: "#c4c4cc",
  kmlColor: "80ccc4c4",
};

export const OVERLASH_PRESET: LinePreset = {
  id: "aerial-overlash",
  label: "Overlash",
  short: "Ovl",
  fullLabel: "Aerial — Overlash",
  color: "#db2777",
  kmlColor: "ff7727db",
};

export const AERIAL_SWATCH = "linear-gradient(90deg, #ea580c 0%, #ea580c 42%, #db2777 58%, #db2777 100%)";

export function alignCableWork(count: number, raw: CableWork[] | undefined): CableWork[] {
  return Array.from({ length: count }, (_, index) => {
    const item = raw?.[index];
    return {
      op: item && isAerialOp(item.op) ? item.op : "",
      existing: item ? item.existing !== false : true,
      wreck: item?.wreck === true,
    };
  });
}

export const ALL_LINE_PRESETS: LinePreset[] = [
  ...LINE_PRESETS.filter((preset) => preset.id !== "drop"),
  OVERLASH_PRESET,
  ...LINE_PRESETS.filter((preset) => preset.id === "drop"),
  ...CONDUIT_PRESETS,
  GENERIC_LINE,
  ROAD_PRESET,
];

export const POINT_PRESETS: PointPreset[] = [
  { id: "pedestal", label: "Ped", short: "P", fullLabel: "Pedestals" },
  { id: "vault", label: "Vault", short: "V", fullLabel: "Vaults" },
  { id: "mdu", label: "MDU", short: "MDU", fullLabel: "MDU Boxes" },
  { id: "pole", label: "Pole", short: "Pole", fullLabel: "Poles" },
  { id: "passing", label: "Pass", short: "Pass", fullLabel: "Passings" },
];

export const PIN_PRESET: PointPreset = {
  id: "pin",
  label: "Pin",
  short: "Pin",
  fullLabel: "Pins",
};

export const ALL_POINT_PRESETS: PointPreset[] = [...POINT_PRESETS, PIN_PRESET];

export function defaultPointName(kind: PointKind): string {
  if (kind === "pedestal") return "ped";
  if (kind === "mdu") return "MDU";
  if (kind === "pole") return "pole";
  return "";
}

export function isSnapTarget(kind: PointKind): boolean {
  return kind === "pedestal" || kind === "vault" || kind === "mdu" || kind === "pole";
}

export function snapTargetLabel(kind: PointKind, name: string): string {
  const trimmed = name.trim();
  if (trimmed) return trimmed;
  if (kind === "pedestal") return "ped";
  if (kind === "mdu") return "MDU";
  if (kind === "pole") return "pole";
  if (kind === "vault") return "vault";
  return "object";
}

export function pointLabelColor(kind: PointKind): string {
  if (kind === "passing") return "#facc15";
  if (kind === "mdu") return "#e8eaee";
  return "#f4f4f5";
}

export function emptyFootage(): Record<LineKind, number> {
  return {
    "ug-new": 0,
    "ug-pull": 0,
    "aerial-new": 0,
    "aerial-overlash": 0,
    drop: 0,
    "in-4": 0,
    "in-2": 0,
    "in-075": 0,
    line: 0,
    road: 0,
  };
}

export function emptyCounts(): Record<PointKind, number> {
  return {
    pedestal: 0,
    vault: 0,
    mdu: 0,
    pole: 0,
    passing: 0,
    pin: 0,
  };
}

export function isLineKind(value: string): value is LineKind {
  return (LINE_KINDS as string[]).includes(value);
}

export function isPointKind(value: string): value is PointKind {
  return (POINT_KINDS as string[]).includes(value);
}

export function allowedCables(kind: LineKind | undefined): CableType[] {
  const drop: CableType[] = ["rg6", "rg11", "rock", "flex"];
  const coax: CableType[] = ["625", "875", "fiber"];
  if (kind === "road") return [];
  if (kind === "drop") return drop;
  if (kind === "ug-pull") return [...coax, ...drop];
  if (kind === "aerial-new") return [...coax, "strand", "coax"];
  return coax;
}

export function allowsEmpty(kind: LineKind | undefined): boolean {
  return kind !== "drop" && kind !== "aerial-new" && kind !== "road";
}

export function pipeAccount(kind: LineKind | undefined): boolean {
  return kind === "ug-new" || kind === "in-4" || kind === "in-2" || kind === "in-075";
}

export function joinsAtEnds(kind: LineKind | undefined): boolean {
  return kind === "ug-new" || kind === "ug-pull" || kind === "drop";
}

export function isPipeRole(value: unknown): value is PipeRole {
  return value === "ug" || value === "width" || value === "share";
}

export function alignPipeRoles(cables: CableType[], roles: PipeRole[] | undefined): PipeRole[] {
  return cables.map((_, index) => {
    const role = roles?.[index];
    if (isPipeRole(role)) return role;
    return index === 0 ? "ug" : "share";
  });
}

const CABLE_LABEL: Record<CableType, string> = {
  "625": ".625",
  "875": ".875",
  fiber: "Fiber",
  strand: "Strand",
  coax: "Coax",
  rg6: "rg6",
  rg11: "rg11",
  rock: "rock drop",
  flex: "flex",
};

export function cableChoices(kind: LineKind): { id: CableType; label: string }[] {
  return allowedCables(kind).map((id) => ({ id, label: CABLE_LABEL[id] }));
}

function addAerialCable(
  entry: { cable: CableType; count: string },
  feet: number,
  ae: { "625": number; "875": number },
  fiber: Map<string, number>,
) {
  if (entry.cable === "fiber") {
    const count = entry.count.trim();
    fiber.set(count, (fiber.get(count) ?? 0) + feet);
    return;
  }
  if (entry.cable === "coax" || entry.cable === "strand") return;
  if (entry.cable === "625" || entry.cable === "875") ae[entry.cable] += feet;
}

function aerialPairs(line: LineFeature): { work: CableWork; entry: { cable: CableType; count: string } }[] {
  if (line.parallel) {
    const works = alignCableWork(2, line.cableWork);
    return [line.slot1, line.slot2].flatMap((slot, index) => {
      if (!isCableType(slot) || (slot !== "625" && slot !== "875" && slot !== "fiber" && slot !== "strand" && slot !== "coax")) return [];
      const work = works[index];
      if (!work) return [];
      return [{ work, entry: { cable: slot, count: index === 0 ? line.fiberCount : line.fiberCount2 } }];
    });
  }
  const entries = cableEntries(line);
  return alignCableWork(entries.length, line.cableWork).flatMap((work, index) => {
    const entry = entries[index];
    return entry ? [{ work, entry }] : [];
  });
}

export function plantTotals(
  lines: LineFeature[],
  points: Pick<PointFeature, "kind" | "riser" | "anchors" | "hideLegend" | "pedType" | "vaultType" | "newAttach" | "makeReady">[],
) {
  const footage = emptyFootage();
  const removeFootage = emptyFootage();
  let addPipe = 0;
  let pullOccupied = 0;
  let delash = 0;
  let lash = 0;
  let strand = 0;
  let strandCable = 0;
  let wreck = 0;
  const ug = { "625": 0, "875": 0 };
  const ae = { "625": 0, "875": 0 };
  const other = { "625": 0, "875": 0 };
  const fiber = new Map<string, number>();
  const dropFeet: Record<"rg6" | "rg11" | "rock" | "flex", number> = {
    rg6: 0,
    rg11: 0,
    rock: 0,
    flex: 0,
  };
  for (const line of lines) {
    if (!isLineKind(line.kind) || line.kind === "road" || line.kind === "line") continue;
    const hideSpan = line.hideSpan === true && (line.kind === "in-4" || line.kind === "in-2" || line.kind === "in-075");
    const spanFeet = line.hideLegend || hideSpan ? 0 : reportedFeet(line);
    const cableFeet = line.hideLegend ? 0 : reportedFeet(line);
    if (line.remove) {
      removeFootage[line.kind] += line.hideLegend ? 0 : reportedFeet(line);
      continue;
    }
    const entries = cableEntries(line);
    if (line.kind === "aerial-new") {
      const pairs = aerialPairs(line);
      if (line.aerialMode === "work") {
        const worked = pairs.filter((pair) => pair.entry.cable !== "strand");
        const chosen = worked.length === 0
          ? pairs.some((pair) => pair.entry.cable === "strand")
            ? []
            : (line.workOps ?? []).filter(isAerialOp)
          : worked.map((pair) => (isAerialOp(pair.work.op) ? pair.work.op : "re"));
        const ops = new Set(chosen);
        if (ops.has("de")) delash += spanFeet;
        if (ops.has("re")) lash += spanFeet;
        if (ops.has("ol")) footage["aerial-overlash"] += spanFeet;
        const marked = (line.cableWork ?? []).some((work) => work?.op === "de" && work?.wreck === true) || pairs.some((pair) => pair.entry.cable !== "strand" && pair.work.op === "de" && pair.work.wreck === true);
        if (marked) wreck += spanFeet;
        const strandCount = entries.filter((entry) => entry.cable === "strand").length;
        const split = strandSplit(strandCount, line.strandWreck === true);
        if (split.wrecks > 0) wreck += spanFeet * split.wrecks;
        if (split.news > 0) {
          strand += spanFeet * split.news;
          strandCable += spanFeet * split.news;
        }
        if (!line.hideCable) {
          for (const pair of pairs) {
            if (pair.entry.cable === "strand") continue;
            const op = isAerialOp(pair.work.op) ? pair.work.op : "re";
            if (op === "de" || (op === "ol" && pair.work.existing)) continue;
            addAerialCable(pair.entry, cableFeet, ae, fiber);
          }
        }
      } else {
        footage["aerial-new"] += spanFeet;
        strandCable += spanFeet;
        const split = strandSplit(entries.filter((entry) => entry.cable === "strand").length, line.strandWreck === true);
        if (split.wrecks > 0) wreck += spanFeet * split.wrecks;
        const bundle = entries.length >= 2 && entries.some((entry) => entry.cable === "fiber") && entries.some((entry) => entry.cable !== "fiber" && entry.cable !== "strand" && entry.cable !== "coax");
        if (bundle) footage["aerial-overlash"] += spanFeet;
        if (!line.hideCable) {
          for (const entry of entries) {
            if (entry.cable === "strand") continue;
            addAerialCable(entry, cableFeet, ae, fiber);
          }
        }
      }
    } else if (line.kind === "ug-pull") {
      const copies = Math.max(1, entries.length);
      const total = spanFeet * copies;
      if (line.occupied && entries.length > 1) pullOccupied += total;
      else footage[line.kind] += total;
    } else if (!line.parallel && pipeAccount(line.kind) && entries.length > 1) {
      for (const role of alignPipeRoles(entries.map((entry) => entry.cable), line.pipeRoles)) {
        if (role === "ug") footage[line.kind] += spanFeet;
        else if (role === "width") addPipe += spanFeet;
      }
    } else {
      footage[line.kind] += spanFeet;
      if (line.parallel && line.kind === "ug-new") addPipe += spanFeet;
    }
    if (line.kind === "aerial-new") continue;
    const bucket =
      line.kind === "ug-new" || line.kind === "ug-pull"
        ? ug
        : line.kind === "aerial-overlash"
          ? ae
          : other;
    for (const entry of entries) {
      if (entry.cable === "fiber") {
        const count = entry.count.trim();
        fiber.set(count, (fiber.get(count) ?? 0) + cableFeet);
      } else if (entry.cable === "625" || entry.cable === "875") bucket[entry.cable] += cableFeet;
      else if (entry.cable !== "strand" && entry.cable !== "coax") dropFeet[entry.cable] += cableFeet;
    }
  }
  const counts = emptyCounts();
  const pedCounts: Record<Exclude<PedType, "">, number> = { s: 0, m: 0, l: 0, dh: 0, dd: 0 };
  const vaultCounts: Record<Exclude<VaultType, "">, number> = { s: 0 };
  let risers = 0;
  let anchors = 0;
  let poleAttach = 0;
  let makeReady = 0;
  for (const point of points) {
    if (!isPointKind(point.kind)) continue;
    if (point.hideLegend) continue;
    if (point.kind === "pedestal" && isPedType(point.pedType)) {
      pedCounts[point.pedType] += 1;
    } else if (point.kind === "vault" && isVaultType(point.vaultType)) {
      vaultCounts[point.vaultType] += 1;
    } else {
      counts[point.kind] += 1;
    }
    if (point.kind === "pole" && point.riser) risers += 1;
    if (point.kind === "pole") anchors += point.anchors?.length ?? 0;
    if (point.kind === "pole" && point.newAttach) poleAttach += 1;
    if (point.kind === "pole") {
      const dollars = Number(String(point.makeReady ?? "").replace(/[^0-9.]/g, ""));
      if (Number.isFinite(dollars)) makeReady += dollars;
    }
  }
  const usedLines = ALL_LINE_PRESETS.filter((p) => footage[p.id] > 0);
  const removeLines = ALL_LINE_PRESETS.filter((p) => removeFootage[p.id] > 0);
  const usedPoints = ALL_POINT_PRESETS.filter((p) => counts[p.id] > 0);
  const peds = PED_TYPES.filter((type) => pedCounts[type.id] > 0).map((type) => ({
    id: type.id,
    label: type.legend,
    count: pedCounts[type.id],
  }));
  const vaults = VAULT_TYPES.filter((type) => vaultCounts[type.id] > 0).map((type) => ({
    id: type.id,
    label: type.legend,
    count: vaultCounts[type.id],
  }));
  const grand = usedLines.reduce((n, p) => n + footage[p.id], 0);
  const coaxRows = (
    group: "ug" | "AE" | "",
    bucket: { "625": number; "875": number },
  ) =>
    (["625", "875"] as const)
      .filter((id) => bucket[id] > 0)
      .map((id) => ({
        id: `${group || "other"}-${id}`,
        label: `${group ? `${group} ` : ""}${id === "625" ? ".625" : ".875"}`,
        feet: bucket[id],
      }));
  const fiberRows = [...fiber.entries()]
    .filter(([, feet]) => feet > 0)
    .sort(([a], [b]) => {
      const na = Number(a);
      const nb = Number(b);
      if (a === "") return 1;
      if (b === "") return -1;
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return a.localeCompare(b);
    })
    .map(([count, feet]) => ({
      id: count ? `fiber-${count}` : "fiber",
      label: count ? `Fiber ${count}ct` : "Fiber",
      feet,
    }));
  const dropRows = (["rg6", "rg11", "rock", "flex"] as const)
    .filter((id) => dropFeet[id] > 0)
    .map((id) => ({ id, label: CABLE_LABEL[id], feet: dropFeet[id] }));
  const cables = [
    ...coaxRows("ug", ug),
    ...coaxRows("AE", ae),
    ...coaxRows("", other),
    ...fiberRows,
    ...(strandCable > 0 ? [{ id: "strand", label: "Strand", feet: strandCable }] : []),
    ...dropRows,
  ];
  return { footage, removeFootage, counts, usedLines, removeLines, usedPoints, grand, addPipe, pullOccupied, delash, lash, strand, wreck, cables, risers, anchors, peds, vaults, poleAttach, makeReady };
}

export function linePreset(kind: LineKind): LinePreset {
  return ALL_LINE_PRESETS.find((p) => p.id === kind) ?? GENERIC_LINE;
}

export function pointPreset(kind: PointKind): PointPreset {
  return ALL_POINT_PRESETS.find((p) => p.id === kind) ?? POINT_PRESETS[0]!;
}

export function isLineTool(tool: Tool): tool is LineKind {
  return isLineKind(tool);
}

export function isPointTool(tool: Tool): tool is PointKind {
  return isPointKind(tool);
}

export function tintHex(hex: string, towardWhite: number): string {
  const { r, g, b } = hexToRgb(hex);
  const mix = (n: number) => Math.round(n + (255 - n) * towardWhite);
  const part = (n: number) => Math.min(255, Math.max(0, mix(n))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function hexToKmlColor(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const part = (n: number) => n.toString(16).padStart(2, "0");
  return `ff${part(b)}${part(g)}${part(r)}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace("#", "");
  return {
    r: Number.parseInt(h.slice(0, 2), 16) || 0,
    g: Number.parseInt(h.slice(2, 4), 16) || 0,
    b: Number.parseInt(h.slice(4, 6), 16) || 0,
  };
}

export function kmlColorToHex(kml: string): string {
  const s = kml.trim().toLowerCase();
  const padded = s.length === 6 ? `ff${s}` : s;
  if (padded.length < 8) return "#d4d4d8";
  const b = padded.slice(2, 4);
  const g = padded.slice(4, 6);
  const r = padded.slice(6, 8);
  return `#${r}${g}${b}`;
}

export function nearestLineKind(hex: string): LineKind {
  const c = hexToRgb(hex.startsWith("#") ? hex : kmlColorToHex(hex));
  let best: LineKind = "line";
  let bestD = Infinity;
  for (const p of ALL_LINE_PRESETS) {
    const q = hexToRgb(p.color);
    const d = (c.r - q.r) ** 2 + (c.g - q.g) ** 2 + (c.b - q.b) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p.id;
    }
  }
  return best;
}
