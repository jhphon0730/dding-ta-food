import { solve, type Coefficients, type Constraint } from "yalps";
import {
  ABILITY_STONES_PER_SP, CONTRACTS_PER_ENGRAVE_LEVEL, CROPS, CROPS_PER_BASE, DISHES, EDIBLE_PER_GOLD, ENGRAVE_GOLD,
  ENGRAVE_STONES, ENGRAVES, GIANT_MULTIPLIER, HOE, HOE_ENHANCE, INGREDIENTS, NPC_ASK, PRICE_CHANGE_DAYS, SKILLS, STACK,
  STAMINA_PER_GATHER, type CropId, type EngraveId, type EngraveStoneId, type SkillId,
} from "./data.ts";
import { BEAN_LUCK, COFFEE_SKILLS, DEW_FIND, FLORIST_SKILLS, coffeePlan, defaultSideline, floristPlan, type SidelineInputs } from "./barista.ts";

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
  upgradePrices: UpgradePrices;
  farmPlots: number; // 경작지 탭: 심을 수 있는 칸 수
  farmDish: string; // 경작지 탭: 오늘 할 요리
} & SidelineInputs; // 커피·향장품 탭 (barista.ts)

/** 업그레이드 재료 1개 가격 (G). null = 모름. 루비는 거래 불가라 가격이 없고 개수만 따로 센다 */
export type UpgradePrices = {
  lifeLow: number | null; // 하급 라이프스톤
  lifeMid: number | null;
  lifeHigh: number | null;
  contract: number | null; // 번영의 영혼 계약서
  abilityStone: number | null; // 어빌리티 스톤
  stones: Record<UpgradeEngraveId, Record<EngraveStoneId, number | null>>; // 각인석은 각인 종류마다 가격이 다름
};

/** 업그레이드 탭에서 다루는 각인: 요리(씨앗·금 가루) + 커피·플로리스트 */
export const UPGRADE_ENGRAVES = { ...ENGRAVES, beanLuck: BEAN_LUCK, dewFind: DEW_FIND };
export type UpgradeEngraveId = keyof typeof UPGRADE_ENGRAVES;

const zeroCrops = (): Record<CropId, number> => ({ tomato: 0, onion: 0, garlic: 0 });

export function defaultInputs(): Inputs {
  return {
    skills: { money: 0, pot: 0, fireHoe: 0, gift: 0, harvest: 0, seedBack: 0, giant: 0 },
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
    upgradePrices: {
      lifeLow: null, lifeMid: null, lifeHigh: null, contract: null,
      abilityStone: 11_250, // 코룸·리프톤·세렌트 주괴 로니 매도가 합 (docs/old/cooking-data.md 8.0)
      stones: Object.fromEntries(Object.keys(UPGRADE_ENGRAVES).map((id) => [id, { rough: null, neat: null, fine: null }])) as UpgradePrices["stones"],
    },
    farmPlots: 400,
    farmDish: "토마토 라자냐",
    ...defaultSideline(),
  };
}

const pct = (v: number) => v / 100;

/** 경작지 1칸을 한 번 수확할 때 나오는 작물 수의 평균과 분산 (칸마다 독립시행) */
export function harvestOnce(crop: CropId, skills: Inputs["skills"]) {
  const [min, max] = CROPS.find((c) => c.id === crop)!.drop;
  // min~max가 같은 확률로 나올 때 [평균, 제곱의 평균]
  const uniform = (a: number, b: number) => { const m = (a + b) / 2; return [m, m * m + ((b - a + 1) ** 2 - 1) / 12]; };
  const [avg, sq] = uniform(min, max);
  // 대왕 작물은 드롭 범위 자체가 7배(토마토 1~3 → 7~21)가 되고, 풍년 추가분에는 7배가 붙지 않는다 (공식 답변, 2026-12-21)
  const [giantAvg, giantSq] = uniform(min * GIANT_MULTIPLIER, max * GIANT_MULTIPLIER);
  const giant = pct(SKILLS.giant.pct[skills.giant]);
  const p = pct(SKILLS.harvest.pct[skills.harvest]);
  const n = SKILLS.harvest.n[skills.harvest];
  const drop = avg * (1 - giant) + giantAvg * giant;
  return { mean: drop + p * n, variance: sq * (1 - giant) + giantSq * giant - drop ** 2 + p * (1 - p) * n * n };
}

/** 씨앗 1개를 마을 경작지에 심어 수확할 때 나오는 작물 수의 기대값 (씨앗은 덤이야로 돌아오는 씨앗까지 다시 심은 값) */
export function cropYield(crop: CropId, skills: Inputs["skills"]): number {
  const once = harvestOnce(crop, skills).mean;
  // 수확마다 씨앗이 p개 돌아와 다시 심으면 씨앗 1개로 1 + p + p² + … = 1 ÷ (1 − p)번 수확.
  // shortcut: 돌아오는 씨앗을 수확한 작물과 같은 종류로 봄, 종류가 랜덤이라고 확인되면 작물 간 배분으로 바꿀 것
  const back = pct(SKILLS.seedBack.pct[skills.seedBack]) * SKILLS.seedBack.n[skills.seedBack];
  return once / (1 - back);
}

/**
 * 경작지 칸을 요리의 베이스 비율에 맞게 작물별로 나눈다 (수확 1회, 평균 수확량 기준).
 * 요리가 딱 떨어지는 만큼만 심고, 요리 1개분이 안 되는 칸은 spare로 남긴다
 */
export function farmPlan(inp: Inputs) {
  const dish = DISHES.find((d) => d.name === inp.farmDish)!;
  const crops = CROPS.filter((c) => dish.bases[c.id]).map((c) => {
    const { mean, variance } = harvestOnce(c.id, inp.skills);
    return { ...c, mean, variance, perDish: dish.bases[c.id]!, plotsPerDish: (dish.bases[c.id]! * CROPS_PER_BASE) / mean };
  });
  const plotsFor = (count: number) => crops.map((c) => Math.ceil(count * c.plotsPerDish - 1e-9));
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  let count = Math.floor(inp.farmPlots / sum(crops.map((c) => c.plotsPerDish)) + 1e-9);
  while (sum(plotsFor(count)) > inp.farmPlots) count--; // 작물마다 올림한 칸 때문에 넘치면 하나 줄임
  const plots = plotsFor(count);
  return {
    count,
    spare: inp.farmPlots - sum(plots),
    minPlots: sum(plotsFor(1)),
    crops: crops.map((c, i) => {
      const sd = Math.sqrt(plots[i] * c.variance);
      return {
        id: c.id, name: c.name, baseDrop: (c.drop[0] + c.drop[1]) / 2, mean: c.mean, plots: plots[i], bases: count * c.perDish,
        // 평균 ± 표준편차: 세 번 수확하면 두 번쯤 이 안에 들어온다
        low: Math.max(0, (plots[i] * c.mean - sd) / CROPS_PER_BASE), high: (plots[i] * c.mean + sd) / CROPS_PER_BASE,
      };
    }),
  };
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
    goldPerGather,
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
  goldDust: number; // 앞 요리에서 남은 식용 분량을 쓰고 새로 필요한 금 가루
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
  const integers = CROPS.map((c) => `collect:${c.id}`);

  // 대량 제작 단위로만 만드는 요리는 변수 1 = 요리 bulk개 (금 가루 1개)
  const unit = (d: (typeof DISHES)[number]) => (inp.normalBulkOnly && d.tier === "노멀" ? d.bulk : 1);
  for (const d of dishes) {
    const k = unit(d);
    const c: Record<string, number> = { profit: inp.prices[d.name]! * M * k };
    integers.push(`dish:${d.name}`);
    if (inp.goldDust !== null) {
      // 식용 단위로 합산. 노멀 13개를 한 묶음으로 만들 때만 3개를 절약한다.
      c.edible = k === d.bulk ? EDIBLE_PER_GOLD : k;
      if (k === 1 && d.bulk > EDIBLE_PER_GOLD) {
        const bulk = `bulk:${d.name}`;
        c[bulk] = -1;
        variables.set(bulk, { [bulk]: d.bulk, edible: EDIBLE_PER_GOLD - d.bulk });
        constraints.set(bulk, { max: 0 });
        integers.push(bulk);
      }
    }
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
  if (inp.goldDust !== null) {
    // 채집 기대량을 더한 뒤에도 금 가루는 온전한 1개 단위로만 쓴다.
    variables.set("dust", { gold: 1, edible: -EDIBLE_PER_GOLD });
    integers.push("dust");
    constraints.set("edible", { max: 0 });
    constraints.set("gold", { max: inp.goldDust });
  }

  const sol = solve(
    { direction: "maximize", objective: "profit", constraints, variables, integers },
    { timeout: 3000 },
  );
  const val = new Map(sol.variables);
  const v = (k: string) => val.get(k) ?? 0;
  const ok = sol.status === "optimal" || (sol.status === "timedout" && !Number.isNaN(sol.result));

  const counts = Object.fromEntries(dishes.map((d) => [d.name, ok ? Math.round(v(`dish:${d.name}`)) * unit(d) : 0]));

  let edibleLeft = 0;
  const dishPlans: DishPlan[] = dishes
    .filter((d) => counts[d.name] > 0)
    .map((d) => {
      const count = counts[d.name];
      const unitRevenue = inp.prices[d.name]! * M;
      const goldBulk = Math.floor(count / d.bulk);
      const edible = count - goldBulk * d.bulk;
      const converted = Math.ceil((edible - edibleLeft) / EDIBLE_PER_GOLD);
      edibleLeft += converted * EDIBLE_PER_GOLD - edible;
      return {
        name: d.name, count, unitRevenue, revenue: unitRevenue * count,
        goldBulk, edible, goldDust: goldBulk + converted,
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
    const collect = Math.round(v(`collect:${c.id}`));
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

export type Upgrade = {
  kind: "강화" | "각인" | "전문가";
  name: string;
  pct: number; // 1회 성공 확률 %
  onceCost: number | null; // 1회 비용 (G, 루비 제외). 가격 모르는 재료가 있으면 null
  cost: number | null; // 성공까지 기대 비용 (G) = 1회 비용 ÷ 확률 (실패하면 재료만 사라지므로)
  rubies: number; // 성공까지 기대 루비 = 1회 루비 ÷ 확률 (거래 불가라 G 비용에 넣지 않음)
  missing: string[]; // 가격을 넣어야 하는 재료
  sp: number; // 필요 스킬 포인트 (G로 바꿀 수 없어 비용에 넣지 않음)
  detail: string; // 1회 재료
  gainPerDay: number; // 하루 순수익 증가 (기대값) = 씨앗·판매가 증가분 + 금 가루 증가분 + 커피·플로리스트 증가분
  coffeePerDay: number; // 그중 커피 하루 수익 증가
  floristPerDay: number; // 그중 플로리스트 하루 수익 증가
  goldPerDay: number; // 하루 금 가루 증가 (기대값)
  goldDishesPerDay: number; // 늘어난 금 가루로 더 만드는 황금 요리 (goldDish 기준)
  goldDish: string | null; // 금 가루 가치를 매기는 요리 = 지금 추천에서 가장 많이 만드는 요리
  paybackDays: number | null; // 원금 회수 일수. 비용을 모르거나 수익이 늘지 않으면 null
};

type Part = [qty: number, price: number | null, label: string];
function priced(parts: Part[]) {
  let cost = 0;
  const missing: string[] = [];
  for (const [q, p, label] of parts) {
    if (q <= 0) continue;
    if (p === null) missing.push(label);
    else cost += q * p;
  }
  return { cost, missing, detail: parts.filter(([q]) => q > 0).map(([q, , l]) => (l === "골드" ? `${q.toLocaleString("ko-KR")} G` : `${l} ${q}`)).join(", ") };
}

/**
 * 괭이 강화·각인·전문가 스킬을 각각 1단계만 올려 recommend()를 다시 돌리고, 늘어난 하루 순수익으로 원금 회수 기간을 구한다.
 * 실패하면 재료만 사라지고 단계는 그대로(사용자 확인, 2026-12-08). 그래서 기대 비용 = 1회 비용 ÷ 확률
 *
 * 금 가루는 귀속·거래 불가라 보유량을 빼고(제한 없음으로) 돌리고, 확률 증가분은 따로 더한다:
 * 하루 채집 횟수 × 늘어난 금 가루 확률 × 금 가루 1개로 만드는 개수(대량 제작) × 지금 가장 많이 만드는 황금 요리 1개 받는 금액
 */
export function upgradeOptions(inp: Inputs): Upgrade[] {
  const up = inp.upgradePrices;
  const flat = { ...structuredClone(inp), goldDust: null };
  const baseResult = recommend(flat);
  const base = baseResult.totals.net;
  const top = baseResult.dishes.reduce<DishPlan | null>((a, d) => (!a || d.count > a.count ? d : a), null);
  const topBulk = top ? DISHES.find((d) => d.name === top.name)!.bulk : 0;
  const gathersPerDay = inp.staminaPerDay / STAMINA_PER_GATHER;
  const baseGold = gatherStats(flat).goldPerGather;
  const baseCoffee = coffeePlan(flat).total;
  const baseFlorist = floristPlan(flat).total;
  const out: Upgrade[] = [];
  type Base = Omit<Upgrade, "gainPerDay" | "paybackDays" | "cost" | "onceCost" | "rubies" | "goldPerDay" | "goldDishesPerDay" | "goldDish" | "coffeePerDay" | "floristPerDay">;
  const add = (u: Base, once: { cost: number; missing: string[] }, ruby: number, edit: (s: Inputs) => void) => {
    const next = structuredClone(flat);
    edit(next);
    const goldPerDay = gathersPerDay * (gatherStats(next).goldPerGather - baseGold);
    const goldDishesPerDay = goldPerDay * topBulk;
    // 커피·플로리스트는 이미 하루 수익이라 그대로 더한다 (괭이 강화의 두더지 확률 등)
    const coffeePerDay = coffeePlan(next).total - baseCoffee;
    const floristPerDay = floristPlan(next).total - baseFlorist;
    const gainPerDay = (inp.seasonDays > 0 ? (recommend(next).totals.net - base) / inp.seasonDays : 0) + goldDishesPerDay * (top?.unitRevenue ?? 0)
      + coffeePerDay + floristPerDay;
    const onceCost = once.missing.length ? null : once.cost;
    const cost = onceCost === null ? null : (onceCost * 100) / u.pct;
    out.push({
      ...u, onceCost, cost, rubies: (ruby * 100) / u.pct, gainPerDay, coffeePerDay, floristPerDay, goldPerDay, goldDishesPerDay, goldDish: top?.name ?? null,
      paybackDays: cost !== null && gainPerDay > 0.5 ? cost / gainPerDay : null,
    });
  };

  if (inp.hoe < HOE.seedDrop.length) {
    const i = inp.hoe; // i번째 = (i+1)강으로 올리는 비용
    const h = HOE_ENHANCE;
    const p = priced([
      [h.low[i], up.lifeLow, "하급 라이프스톤"], [h.mid[i], up.lifeMid, "중급 라이프스톤"], [h.high[i], up.lifeHigh, "상급 라이프스톤"],
      [h.ruby[i], 0, "루비"], [h.gold[i], 1, "골드"],
    ]);
    add({ kind: "강화", name: `세이지 괭이 ${i}강 → ${i + 1}강`, pct: h.pct[i], missing: p.missing, sp: 0, detail: p.detail }, p, h.ruby[i],
      (s) => { s.hoe = i + 1; });
  }

  const engraveLevel = (s: Inputs, id: UpgradeEngraveId) =>
    id === "beanLuck" ? s.barista.beanLuck : id === "dewFind" ? s.florist.dewFind : s.engraves[id];
  for (const id of Object.keys(UPGRADE_ENGRAVES) as UpgradeEngraveId[]) {
    const e = UPGRADE_ENGRAVES[id];
    const cur = engraveLevel(inp, id);
    const lv = cur + 1; // 1단계씩만
    if (lv < e.pct.length && e.minHoe[lv - 1] <= inp.hoe) {
      // 각인석 3종 중 기대 G 비용이 가장 싼 것, 같으면 기대 루비가 적은 것.
      // 가격을 모두 아는 게 없으면 정교한 각인석 기준으로 빠진 가격을 보여 준다
      const tries = (Object.keys(ENGRAVE_STONES) as EngraveStoneId[]).map((st) => {
        const stone = ENGRAVE_STONES[st];
        const p = priced([
          [1, up.stones[id][st], `${e.name} ${stone.name}`], [lv * CONTRACTS_PER_ENGRAVE_LEVEL, up.contract, "번영의 영혼 계약서"],
          [stone.ruby, 0, "루비"], [ENGRAVE_GOLD[e.grade][st], 1, "골드"],
        ]);
        return { ...p, pct: stone.pct, ruby: stone.ruby, expected: p.missing.length ? Infinity : (p.cost * 100) / stone.pct };
      });
      const best = tries.sort((a, b) =>
        a.expected === b.expected || Math.abs(a.expected - b.expected) < 0.5 ? a.ruby / a.pct - b.ruby / b.pct : a.expected - b.expected)[0];
      add({ kind: "각인", name: `${e.name} ${cur ? `${cur} → ` : ""}${lv}레벨`, pct: best.pct, missing: best.missing, sp: 0, detail: best.detail }, best, best.ruby,
        (s) => {
          if (id === "beanLuck") s.barista.beanLuck = lv;
          else if (id === "dewFind") s.florist.dewFind = lv;
          else s.engraves[id] = lv;
        });
    }
  }

  for (const id of Object.keys(SKILLS) as SkillId[]) {
    const sk = SKILLS[id];
    const lv = inp.skills[id];
    if (lv >= sk.sp.length) continue;
    const sp = sk.sp[lv];
    const p = priced([[sp * ABILITY_STONES_PER_SP, up.abilityStone, "어빌리티 스톤"], [sk.gold[lv], 1, "골드"]]);
    add({ kind: "전문가", name: `${sk.name} LV${lv} → LV${lv + 1}`, pct: 100, missing: p.missing, sp, detail: p.detail }, p, 0, (s) => {
      s.skills[id] = lv + 1;
      // 시세에 이미 '돈 좀 벌어볼까?'가 들어가 있으면 오른 비율만큼 시세를 올린다
      if (id === "money" && s.priceIncludesMoney) {
        const r = (1 + SKILLS.money.pct[lv + 1] / 100) / (1 + SKILLS.money.pct[lv] / 100);
        for (const k of Object.keys(s.prices)) if (s.prices[k] !== null) s.prices[k] = s.prices[k]! * r;
      }
    });
  }

  // 커피·플로리스트 스킬 (계산에 효과가 있는 것만)
  const sideSkills = [
    ...Object.entries(COFFEE_SKILLS).map(([k, sk]) => ({ sk, lv: inp.barista[k as keyof Inputs["barista"]], set: (s: Inputs, v: number) => { s.barista[k as keyof Inputs["barista"]] = v; } })),
    ...Object.entries(FLORIST_SKILLS).map(([k, sk]) => ({ sk, lv: inp.florist[k as keyof Inputs["florist"]], set: (s: Inputs, v: number) => { s.florist[k as keyof Inputs["florist"]] = v; } })),
  ];
  for (const { sk, lv, set } of sideSkills) {
    if (lv >= sk.sp.length) continue;
    const sp = sk.sp[lv];
    const p = priced([[sp * ABILITY_STONES_PER_SP, up.abilityStone, "어빌리티 스톤"], [sk.gold[lv], 1, "골드"]]);
    add({ kind: "전문가", name: `${sk.name} LV${lv} → LV${lv + 1}`, pct: 100, missing: p.missing, sp, detail: p.detail }, p, 0, (s) => set(s, lv + 1));
  }

  // 회수 기간이 짧은 순, 회수 불가·비용 모름은 뒤로 (하루 수익 큰 순)
  return out.sort((a, b) => (a.paybackDays ?? Infinity) - (b.paybackDays ?? Infinity) || b.gainPerDay - a.gainPerDay);
}

/**
 * 씨앗은 덤이야 레벨별 하루 기대값. 하루에 캐는 씨앗(스태미나 ÷ 5 × 채집 1번 씨앗)을 전부 마을에 심고 수확하며,
 * 돌아온 씨앗도 다시 심는다고 본다: 덤 씨앗 = 하루 씨앗 × p ÷ (1 − p), 수확 횟수 = 하루 씨앗 ÷ (1 − p).
 * 하루 수익 + = 그 레벨로 추천을 다시 계산한 순수익 − 스킬 없을 때 순수익, ÷ 채집 일수 (업그레이드 탭과 같은 방식)
 */
export function seedBackTable(inp: Inputs) {
  const flat = { ...structuredClone(inp), goldDust: null }; // 금 가루는 업그레이드 탭처럼 보유량을 보지 않음
  const seedsPerDay = (inp.staminaPerDay / STAMINA_PER_GATHER) * gatherStats(inp).seedsPerGather;
  const netAt = (lv: number) => recommend({ ...flat, skills: { ...flat.skills, seedBack: lv } }).totals.net;
  const base = netAt(0);
  const sk = SKILLS.seedBack;
  return {
    seedsPerDay,
    rows: sk.pct.map((p, lv) => {
      const back = (p / 100) * sk.n[lv];
      return {
        lv, pct: p,
        extraSeeds: (seedsPerDay * back) / (1 - back),
        harvests: seedsPerDay / (1 - back),
        gainPerDay: lv === 0 || inp.seasonDays <= 0 ? 0 : (netAt(lv) - base) / inp.seasonDays,
      };
    }),
  };
}
