import { solve, type Coefficients, type Constraint } from "yalps";
import {
  CROPS, CROPS_PER_BASE, DISHES, EDIBLE_PER_GOLD, ENGRAVES, GIANT_MULTIPLIER, HOE, INGREDIENTS,
  NPC_ASK, PRICE_CHANGE_DAYS, SKILLS, STACK, STAMINA_PER_GATHER,
  type CropId, type EngraveId, type SkillId,
} from "./data.ts";

export type ItemInput = {
  owned: number;
  bid: number | null; // 매입최고가 (64개): 다른 유저의 매입 주문에 바로 팔 때
  ask: number | null; // 판매최저가 (64개): 살 때 내는 가격, 직접 등록해 팔 때의 가격
  maxBuy: number | null; // 살(직접 수급이면 캘) 수 있는 최대 개수, null = 제한 없음
  sell: boolean; // 남으면 판매할지
  selfSupply: boolean; // 직접 수급: 돈은 안 들지만 팔 수 있으면 판매가만큼의 가치로 따짐. 보유분 먼저 쓰고 모자란 만큼 직접 구함
};

export type Inputs = {
  skills: Record<SkillId, number>;
  hoe: number; // 1~15
  engraves: Record<EngraveId, number>;
  potBonus: boolean; // 한 번에 3세트 이상 판매해 '한 솥 가득'을 적용
  priceIncludesMoney: boolean; // 입력한 시세에 '돈 좀 벌어볼까?'가 이미 반영됨
  extraMultiplier: number;
  sellMode: "bid" | "ask";
  seasonDays: number;
  staminaPerDay: number; // 세레니티에서 씨앗 캐는 데 하루에 쓰는 스태미나 (채집 1번 = 5)
  goldDust: number | null; // null = 충분함
  normalBulkOnly: boolean; // 노멀 황금 요리는 식용 금 가루 없이 13개 단위(대량 제작)로만
  seeds: Record<CropId, number>;
  bases: Record<CropId, number>;
  prices: Record<string, number | null>; // 황금 요리 현재 시세, null = 만들지 않음
  items: Record<string, ItemInput>;
};

const zeroCrops = (): Record<CropId, number> => ({ tomato: 0, onion: 0, garlic: 0 });

export function defaultInputs(): Inputs {
  return {
    skills: { money: 0, pot: 0, fireHoe: 0, gift: 0, harvest: 0, giant: 0 },
    hoe: 1,
    engraves: { seedLuck: 0, cropBox: 0, roulette: 0, goldFind: 0 },
    potBonus: true,
    priceIncludesMoney: false,
    extraMultiplier: 1,
    sellMode: "bid",
    seasonDays: seasonInfo(new Date()).daysLeft,
    staminaPerDay: 3000,
    goldDust: null,
    normalBulkOnly: true,
    seeds: zeroCrops(),
    bases: zeroCrops(),
    prices: Object.fromEntries(DISHES.map((d) => [d.name, null])),
    items: Object.fromEntries(
      INGREDIENTS.map((n) => [n, { owned: 0, bid: null, ask: NPC_ASK[n] ?? null, maxBuy: null, sell: true, selfSupply: false }]),
    ),
  };
}

const pct = (v: number) => v / 100;

/** 씨앗 1개를 마을 경작지에 심어 수확할 때 나오는 작물 수의 기대값 */
export function cropYield(crop: CropId, skills: Inputs["skills"]): number {
  const avg = CROPS.find((c) => c.id === crop)!.avgDrop;
  const giant = pct(SKILLS.giant.pct[skills.giant]);
  const h = SKILLS.harvest;
  // 대왕 작물은 일반 수확을 대체하고 7배를 드롭한다고 가정
  return avg * (1 - giant + giant * GIANT_MULTIPLIER) + pct(h.pct[skills.harvest]) * h.n[skills.harvest];
}

/** 세레니티에서 씨앗을 캘 때의 기대값 (채집 1회 기준과 씨앗 1개 기준) */
export function gatherStats(inp: Inputs) {
  const s = inp.skills;
  const e = inp.engraves;
  const lv = Math.min(Math.max(inp.hoe, 1), 15) - 1;
  const seedsPerGather =
    HOE.seedDrop[lv] +
    pct(SKILLS.gift.pct[s.gift]) * SKILLS.gift.n[s.gift] +
    pct(ENGRAVES.seedLuck.pct[e.seedLuck]) * ENGRAVES.seedLuck.seeds +
    pct(ENGRAVES.cropBox.pct[e.cropBox]) * ENGRAVES.cropBox.seeds +
    pct(ENGRAVES.roulette.pct[e.roulette]) * ENGRAVES.roulette.seeds;
  const basesPerGather = pct(SKILLS.fireHoe.pct[s.fireHoe]) * SKILLS.fireHoe.n[s.fireHoe];
  const goldPerGather = pct(HOE.goldPct[lv] + ENGRAVES.goldFind.pct[e.goldFind]);
  return {
    seedsPerGather,
    basesPerSeed: basesPerGather / seedsPerGather,
    goldPerSeed: goldPerGather / seedsPerGather,
  };
}

/** 입력한 황금 요리 시세에 곱해 실제 받는 금액을 만드는 배율 (스킬은 곱연산) */
export function saleMultiplier(inp: Inputs): number {
  const money = inp.priceIncludesMoney ? 0 : SKILLS.money.pct[inp.skills.money];
  const pot = inp.potBonus ? SKILLS.pot.pct[inp.skills.pot] : 0;
  return (1 + pct(money)) * (1 + pct(pot)) * inp.extraMultiplier;
}

export function sellUnit(inp: Inputs, name: string): number | null {
  const it = inp.items[name];
  const p = inp.sellMode === "bid" ? it.bid : it.ask;
  return it.sell && p !== null ? p / STACK : null;
}

/**
 * 1개를 더 구하는 비용. 살 수 없으면 null.
 * 직접 수급은 돈이 들지 않지만, 요리에 쓰면 그만큼 못 파므로 판매가(남으면 판매 체크 시)를 비용으로 본다
 */
export function buyUnit(inp: Inputs, name: string): number | null {
  const it = inp.items[name];
  if (it.selfSupply) return sellUnit(inp, name) ?? 0;
  return it.ask === null ? null : it.ask / STACK;
}

export type DishPlan = {
  name: string;
  count: number;
  unitRevenue: number;
  revenue: number;
  goldBulk: number; // 금 가루를 바로 쓰는 대량 제작 횟수
  edible: number; // 남는 개수는 식용 금 가루로 1개씩
  goldDust: number; // 필요한 금 가루 (식용은 10개 단위로 올림)
};

export type ItemPlan = {
  name: string;
  used: number;
  owned: number;
  fromOwned: number;
  buy: number;
  gather: number; // 직접 수급할 개수
  gatherValue: number; // 직접 수급한 재료를 팔았다면 받았을 금액 (요리에 쓴 기회비용)
  buyCost: number;
  leftover: number;
  sellQty: number;
  sellIncome: number;
  shortage: number; // 살 수 없는데 모자라는 양
};

export type CropPlan = {
  crop: CropId;
  name: string;
  yieldPerSeed: number;
  basesNeeded: number;
  ownedBasesUsed: number;
  ownedSeedsUsed: number;
  collect: number;
  bonusBases: number;
};

export type Result = {
  status: string;
  multiplier: number;
  dishes: DishPlan[];
  items: ItemPlan[];
  crops: CropPlan[];
  totals: {
    revenue: number;
    buyCost: number;
    sellIncome: number;
    net: number;
    gatherValue: number; // 요리에 쓴 직접 수급 재료를 팔았다면 받았을 금액
    sellAllBaseline: number; // 아무것도 만들지 않고 판매 체크한 재료를 모두 팔 때
    collect: number;
    collectCap: number; // 이번 시즌에 캘 수 있는 씨앗 (기대값)
    gatherCap: number; // 이번 시즌 채집 가능 횟수
    seedsPerGather: number;
    gathers: number;
    stamina: number;
    goldNeeded: number;
    goldGained: number;
  };
};

/** 수익이 가장 큰 황금 요리 조합을 정수 선형계획으로 찾는다 */
export function recommend(inp: Inputs): Result {
  const M = saleMultiplier(inp);
  const g = gatherStats(inp);
  // 스킬·각인은 채집 1번마다 터지므로, 스태미나 → 채집 횟수 → 씨앗 순서로 한도를 만든다
  const gatherCap = Math.max(0, (inp.staminaPerDay * inp.seasonDays) / STAMINA_PER_GATHER);
  const collectCap = gatherCap * g.seedsPerGather;
  const yields = Object.fromEntries(CROPS.map((c) => [c.id, cropYield(c.id, inp.skills)])) as Record<CropId, number>;

  const dishes = DISHES.filter((d) => (inp.prices[d.name] ?? 0) > 0);
  const variables = new Map<string, Coefficients>();
  const constraints = new Map<string, Constraint>();

  // 대량 제작 단위로만 만드는 요리는 변수 1 = 요리 bulk개 (금 가루 1개)
  const unit = (d: (typeof DISHES)[number]) => (inp.normalBulkOnly && d.tier === "노멀" ? d.bulk : 1);
  for (const d of dishes) {
    const k = unit(d);
    const c: Record<string, number> = { profit: inp.prices[d.name]! * M * k, gold: k / d.bulk };
    for (const [crop, n] of Object.entries(d.bases)) c[`base:${crop}`] = n * k;
    for (const [item, n] of Object.entries(d.items)) c[`item:${item}`] = n * k;
    variables.set(`dish:${d.name}`, c);
  }
  for (const name of INGREDIENTS) {
    const it = inp.items[name];
    const s = sellUnit(inp, name);
    const b = buyUnit(inp, name);
    if (it.owned > 0) {
      variables.set(`own:${name}`, { profit: -(s ?? 0), [`item:${name}`]: -1, [`cap:${name}`]: 1 });
      constraints.set(`cap:${name}`, { max: it.owned });
    }
    if (b !== null) {
      // 직접 수급은 같은 가치면 보유분을 먼저 쓰도록 아주 작은 비용을 더함
      variables.set(`buy:${name}`, { profit: -(b + (it.selfSupply ? 1e-3 : 0)), [`item:${name}`]: -1, [`buycap:${name}`]: 1 });
      if (it.maxBuy !== null) constraints.set(`buycap:${name}`, { max: it.maxBuy });
    }
    constraints.set(`item:${name}`, { max: 0 });
  }
  for (const c of CROPS) {
    const perSeed = yields[c.id] / CROPS_PER_BASE;
    if (inp.seeds[c.id] > 0) {
      variables.set(`seed:${c.id}`, { [`base:${c.id}`]: -perSeed, [`seedcap:${c.id}`]: 1 });
      constraints.set(`seedcap:${c.id}`, { max: inp.seeds[c.id] });
    }
    // 같은 결과면 보유 씨앗을 먼저 쓰도록 캐는 씨앗에 아주 작은 비용
    variables.set(`collect:${c.id}`, {
      profit: -1e-3, [`base:${c.id}`]: -(perSeed + g.basesPerSeed), collect: 1, gold: -g.goldPerSeed,
    });
    constraints.set(`base:${c.id}`, { max: inp.bases[c.id] });
  }
  constraints.set("collect", { max: collectCap });
  if (inp.goldDust !== null) constraints.set("gold", { max: inp.goldDust });

  const sol = solve(
    { direction: "maximize", objective: "profit", constraints, variables, integers: dishes.map((d) => `dish:${d.name}`) },
    { timeout: 3000 },
  );
  const val = new Map(sol.variables);
  const v = (k: string) => val.get(k) ?? 0;
  const ok = sol.status === "optimal" || (sol.status === "timedout" && !Number.isNaN(sol.result));

  const counts = Object.fromEntries(dishes.map((d) => [d.name, ok ? Math.round(v(`dish:${d.name}`)) * unit(d) : 0]));

  const dishPlans: DishPlan[] = dishes
    .filter((d) => counts[d.name] > 0)
    .map((d) => {
      const count = counts[d.name];
      const unitRevenue = inp.prices[d.name]! * M;
      const goldBulk = Math.floor(count / d.bulk);
      const edible = count - goldBulk * d.bulk;
      return {
        name: d.name, count, unitRevenue, revenue: unitRevenue * count,
        goldBulk, edible, goldDust: goldBulk + Math.ceil(edible / EDIBLE_PER_GOLD),
      };
    });

  const itemPlans: ItemPlan[] = INGREDIENTS.map((name) => {
    const it = inp.items[name];
    const used = dishes.reduce((sum, d) => sum + counts[d.name] * (d.items[name] ?? 0), 0);
    const s = sellUnit(inp, name);
    const b = buyUnit(inp, name);
    const cap = b === null ? 0 : (it.maxBuy ?? Infinity);
    let buy: number;
    let fromOwned: number;
    if (!it.selfSupply && b !== null && s !== null && b < s) {
      // 사는 값이 파는 값보다 싸면 필요한 만큼 사고 보유분은 판다
      buy = Math.min(used, cap);
      fromOwned = Math.min(it.owned, used - buy);
    } else {
      fromOwned = Math.min(it.owned, used);
      buy = Math.min(used - fromOwned, cap);
    }
    const leftover = it.owned - fromOwned;
    const sellQty = s === null ? 0 : leftover;
    const gather = it.selfSupply ? buy : 0;
    if (it.selfSupply) buy = 0;
    return {
      name, used, owned: it.owned, fromOwned, buy, gather, gatherValue: gather * (b ?? 0), buyCost: buy * (b ?? 0), leftover,
      sellQty, sellIncome: sellQty * (s ?? 0), shortage: used - fromOwned - buy - gather,
    };
  });

  const cropPlans: CropPlan[] = CROPS.map((c) => {
    const basesNeeded = dishes.reduce((sum, d) => sum + counts[d.name] * (d.bases[c.id] ?? 0), 0);
    const collect = Math.ceil(v(`collect:${c.id}`) - 1e-6);
    return {
      crop: c.id, name: c.name, yieldPerSeed: yields[c.id], basesNeeded,
      ownedBasesUsed: Math.min(inp.bases[c.id], basesNeeded),
      ownedSeedsUsed: Math.ceil(v(`seed:${c.id}`) - 1e-6),
      collect,
      bonusBases: collect * g.basesPerSeed,
    };
  });

  const revenue = dishPlans.reduce((s, d) => s + d.revenue, 0);
  const buyCost = itemPlans.reduce((s, i) => s + i.buyCost, 0);
  const sellIncome = itemPlans.reduce((s, i) => s + i.sellIncome, 0);
  const collect = cropPlans.reduce((s, c) => s + c.collect, 0);
  const gathers = collect / g.seedsPerGather;
  return {
    status: sol.status,
    multiplier: M,
    dishes: dishPlans,
    items: itemPlans,
    crops: cropPlans,
    totals: {
      revenue, buyCost, sellIncome, net: revenue - buyCost + sellIncome,
      gatherValue: itemPlans.reduce((s, i) => s + i.gatherValue, 0),
      sellAllBaseline: INGREDIENTS.reduce((s, n) => s + inp.items[n].owned * (sellUnit(inp, n) ?? 0), 0),
      collect, collectCap, gatherCap, seedsPerGather: g.seedsPerGather, gathers, stamina: gathers * STAMINA_PER_GATHER,
      goldNeeded: dishPlans.reduce((s, d) => s + d.goldDust, 0),
      goldGained: collect * g.goldPerSeed,
    },
  };
}

/** 요리 하나만 볼 때의 개당 지표 (재료를 전부 산다고 가정한 순이익 포함, 직접 수급 재료는 판매가로) */
export function dishMetrics(inp: Inputs) {
  const M = saleMultiplier(inp);
  return DISHES.map((d) => {
    const price = inp.prices[d.name];
    const seeds = Object.entries(d.bases).reduce(
      (s, [crop, n]) => s + (n * CROPS_PER_BASE) / cropYield(crop as CropId, inp.skills), 0,
    );
    const units = Object.entries(d.items).map(([n, q]) => (buyUnit(inp, n) ?? NaN) * q);
    const itemCost = units.some(Number.isNaN) ? null : units.reduce((a, b) => a + b, 0);
    const revenue = price ? price * M : null;
    return {
      dish: d,
      position: price ? (price - d.min) / (d.max - d.min) : null,
      revenue,
      seeds,
      revenuePerSeed: revenue === null ? null : revenue / seeds,
      itemCost,
      profitIfBought: revenue === null || itemCost === null ? null : revenue - itemCost,
    };
  });
}

/** 지금 속한 요리 시세 시즌 (변동일 오전 3시 기준) */
export function seasonInfo(now: Date) {
  const at3 = (offset: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 3);
    return PRICE_CHANGE_DAYS.includes(d.getDate()) ? d : null;
  };
  let start: Date | null = null;
  let end: Date | null = null;
  for (let i = 0; !start; i--) { const d = at3(i); if (d && d <= now) start = d; }
  for (let i = 0; !end; i++) { const d = at3(i); if (d && d > now) end = d; }
  return { start, end, daysLeft: Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 86_400_000)) };
}
