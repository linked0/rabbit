import type { Txt } from "./std";

// The table, diagram and code under each scenario on the Jayverse map. It started on the Security tab, and jay asked for it
// on every tab (2026-12-22: "I want to apply the changes on security tab on scenarios table to all the scenarios").
// The data is split into one file per tab group in ./exhibits, and the map loads a group's file when one of its tabs opens,
// so the text doesn't weigh on the page until someone looks at it.
// **This is a public page.** Nothing about our own live services goes here.

/// What the table describes, which picks its heading:
/// incident: a real event, told only as its source tells it. "What went wrong".
/// shown: the scenario itself makes this failure happen (most demos do). "What goes wrong here".
/// risk: a design, or a demo where nothing fails. Rows name roles, never a real company. "What could go wrong".
export type JvExhibitKind = "incident" | "shown" | "risk";
export type JvMistake = { who: Txt; what: Txt };
/// A message in the diagram. from === to means it happens inside that lane.
/// bad = where the attack or mistake works; stop = where the check stops it. Every stop comes after the others.
export type JvFlowMsg = { from: number; to: number; text: Txt; kind: "plain" | "bad" | "stop" };
export type JvExhibit = {
  kind: JvExhibitKind;
  mistakes: JvMistake[];
  more?: { text: Txt; url: string }[];
  diagram: { lanes: Txt[]; msgs: JvFlowMsg[] };
  code: { note: Txt; bad: string; good: string };
};
export type JvExhibits = Record<string, JvExhibit>;

export const EXHIBIT_HEAD: Record<JvExhibitKind, Txt> = {
  incident: { ko: "무엇을 놓쳤나", en: "What went wrong" },
  shown: { ko: "여기서 무엇이 잘못되나", en: "What goes wrong here" },
  risk: { ko: "무엇이 잘못될 수 있나", en: "What could go wrong" },
};

export const T = (ko: string, en: string): Txt => ({ ko, en });
export const m = (from: number, to: number, kind: JvFlowMsg["kind"], ko: string, en: string): JvFlowMsg => ({ from, to, kind, text: { ko, en } });

/// The tab groups, named by their colour on the tab row. Each has one data file, and the tabs in a group are numbered from 1.
export type ExhibitGroup = "blue" | "green" | "orange" | "yellow" | "red";
export const GROUP_OF_TAB: Record<string, ExhibitGroup> = {
  uma: "blue", team: "blue", human: "blue", compare2: "blue", "flow-mpp": "blue", "flow-acp": "blue", pickle: "blue",
  jkrw: "green", "bridge-swap": "green", "hook-trap": "green", "combo-vault": "green", "weekend-price": "green", cre: "green", "tokyo-tap": "green",
  issuer: "orange", jbacked: "orange", otc: "orange", connector: "orange", "won-abroad": "orange",
  proof: "yellow", security: "yellow",
  duet: "red", "on-call": "red", "model-mix": "red", "project-flow": "red",
};

const LOADERS: Record<ExhibitGroup, () => Promise<JvExhibits>> = {
  blue: () => import("./exhibits/blue").then((x) => x.EXHIBITS),
  green: () => import("./exhibits/green").then((x) => x.EXHIBITS),
  orange: () => import("./exhibits/orange").then((x) => x.EXHIBITS),
  yellow: () => import("./exhibits/yellow").then((x) => x.EXHIBITS),
  red: () => import("./exhibits/red").then((x) => x.EXHIBITS),
};
export const loadExhibits = (g: ExhibitGroup): Promise<JvExhibits> => LOADERS[g]();
export const EXHIBIT_GROUPS = Object.keys(LOADERS) as ExhibitGroup[];
