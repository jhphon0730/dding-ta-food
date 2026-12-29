import { defaultInputs, type Inputs } from "./calc.ts";
import { SIDELINE_LEVELS } from "./barista.ts";
import { DISHES, ENGRAVES, HOE, SKILLS, type EngraveId, type SkillId } from "./data.ts";

export const EXPORT_APP = "ddingta-food-cal";

const okNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

/** 기본값과 같은 모양의 값만 받는다. 숫자는 0 이상, 기본값이 null인 칸은 숫자 또는 null */
function mergeLike(def: unknown, src: unknown): unknown {
  if (src === undefined) return def;
  if (def === null) return src === null || okNumber(src) ? src : def;
  if (typeof def === "object" && !Array.isArray(def)) {
    if (typeof src !== "object" || src === null || Array.isArray(src)) return def;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(def)) out[k] = mergeLike(v, (src as Record<string, unknown>)[k]);
    return out;
  }
  if (typeof def === "number") return okNumber(src) ? src : def;
  return typeof src === typeof def ? src : def;
}

const level = (v: number, max: number, min = 0) => Number.isInteger(v) && v >= min && v <= max;

/**
 * localStorage나 내보낸 파일에서 읽은 값을 안전한 Inputs로 바꾼다.
 * 모르는 칸은 버리고, 빠지거나 형식·범위가 틀린 칸은 기본값으로 채운다.
 */
export function normalizeInputs(raw: unknown): Inputs {
  const d = defaultInputs();
  if (typeof raw !== "object" || raw === null) return d;
  // 내보낸 파일은 { app, version, inputs } 형태
  const src = ("inputs" in raw ? (raw as { inputs: unknown }).inputs : raw) as Record<string, unknown> | null;
  if (typeof src !== "object" || src === null) return d;
  const out = mergeLike(d, src) as Inputs;

  // 예전 '하루 씨앗' 값은 하루 스태미나로 옮긴다
  if (src.staminaPerDay === undefined && okNumber(src.seedsPerDay)) out.staminaPerDay = src.seedsPerDay;
  if (out.sellMode !== "bid" && out.sellMode !== "ask") out.sellMode = d.sellMode;
  for (const id of Object.keys(SKILLS) as SkillId[]) {
    if (!level(out.skills[id], SKILLS[id].pct.length - 1)) out.skills[id] = d.skills[id];
  }
  for (const id of Object.keys(ENGRAVES) as EngraveId[]) {
    if (!level(out.engraves[id], ENGRAVES[id].pct.length - 1)) out.engraves[id] = d.engraves[id];
  }
  for (const [group, maxes] of Object.entries(SIDELINE_LEVELS) as [keyof typeof SIDELINE_LEVELS, Record<string, number>][]) {
    const o = out[group] as Record<string, number>;
    for (const [k, max] of Object.entries(maxes)) if (!level(o[k], max)) o[k] = (d[group] as Record<string, number>)[k];
  }
  if (!level(out.hoe, HOE.seedDrop.length, 1)) out.hoe = d.hoe;
  out.farmPlots = Math.floor(out.farmPlots);
  out.dewOwned = Math.floor(out.dewOwned);
  for (const o of [out.flowers, out.dewTyped]) for (const k of Object.keys(o)) o[k] = Math.floor(o[k]);
  if (!DISHES.some((x) => x.name === out.farmDish)) out.farmDish = d.farmDish;
  out.seasonDays = d.seasonDays; // 시즌 일수는 그날 날짜로 다시 계산
  return out;
}

export function exportInputs(inp: Inputs, now = new Date()) {
  return JSON.stringify({ app: EXPORT_APP, version: 1, exportedAt: now.toISOString(), inputs: inp }, null, 2);
}
