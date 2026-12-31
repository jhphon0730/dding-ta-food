// 바리스타(커피)·플로리스트(향장품) 데이터와 하루 수익 계산. 출처: docs/old/barista-florist-data.md
import type { Inputs } from "./calc.ts";
import { STAMINA_PER_GATHER } from "./data.ts";

// ── 데이터 ──────────────────────────────────────────────

/** 세이지 괭이 강화(1~15)별 세레니티 두더지 등장 확률 % */
export const MOLE_PCT = [0, 0, 0, 0, 0, 0, 1, 1, 3, 3, 4, 4, 8, 8, 10];
export const BEANS_PER_MOLE = 3.5; // 2~5개 평균
// 세이지 괭이 각인. minHoe[i] = 레벨 i+1에 필요한 최소 괭이 강화
export const BEAN_LUCK = { name: "원두 행운", grade: "Epic", pct: [0, 25, 50, 75, 100], beans: 2, minHoe: [5, 7, 9, 11] };
export const DEW_FIND = { name: "이슬 탐색", grade: "Epic", pct: [0, 0.1, 0.4, 0.7, 1], minHoe: [7, 9, 11, 13] };
export const INSTANT = { powder: 10, price: 20_000 }; // 커피 가루 10개 → 인스턴트 커피 1개

/** v = 레벨별 값 (index = 레벨). sp·gold[i] = 레벨 i+1로 올리는 스킬 포인트·골드 */
export const COFFEE_SKILLS = {
  price: { // 판매가 +%
    name: "커피값이 밥값", v: [0, 1, 2, 3, 4, 5, 6, 10, 15, 30, 50],
    sp: [1, 2, 5, 7, 10, 15, 25, 30, 40, 50], gold: [10e3, 25e3, 50e3, 250e3, 500e3, 700e3, 1e6, 2e6, 5e6, 7e6],
  },
  slots: { name: "오늘 좀 한가하네?", v: [1, 2, 3, 4, 5, 6], sp: [7, 15, 20, 30, 40], gold: [10e3, 300e3, 1e6, 2e6, 4e6] }, // 손님 1명당 하루 잔수
  pro: { name: "프로 바리스타", v: [0, 1, 2, 3], sp: [56, 96, 136], gold: [3e6, 5e6, 10e6] }, // 해금된 손님 등급 (0 = 샐리만)
};
export const FLORIST_SKILLS = {
  intro: { name: "플로리스트 입문", v: [0, 1, 2, 3, 4], sp: [1, 20, 30, 50], gold: [5e3, 1e6, 2.5e6, 5e6] }, // 이슬 드롭 %
  scent: { name: "향기를 다루는 사람", v: [10, 9, 8, 7, 6, 5], sp: [1, 10, 30, 50, 70], gold: [5e3, 1e6, 3e6, 5e6, 7e6] }, // 꽃 1송이당 주입 횟수
  beauty: { // 향장품 판매가 +%
    name: "아름다움의 극치", v: [0, 1, 2, 3, 4, 5, 6, 10, 15, 30, 50],
    sp: [1, 3, 5, 7, 10, 15, 20, 30, 50, 90], gold: [10e3, 30e3, 50e3, 300e3, 500e3, 1e6, 2e6, 3e6, 5e6, 9e6],
  },
};

export const GRADES = [
  { name: "레어", customer: "샐리", powder: 3, cubes: 2, milk: 0, bunmal: 3 },
  { name: "에픽", customer: "빈센트", powder: 8, cubes: 4, milk: 2, bunmal: 8 },
  { name: "전설", customer: "웬디", powder: 12, cubes: 6, milk: 4, bunmal: 12 },
  { name: "신화", customer: "아이비", powder: 16, cubes: 8, milk: 6, bunmal: 16 },
];

/** 믹서기 결과 1개에 드는 원재료 */
export const MIXER: Record<string, [string, number]> = {
  "뜨거운 큐브": ["마그마 블록", 4], "차가운 큐브": ["얼음", 4],
  "검정 분말": ["먹물 주머니", 4], "초코 분말": ["코코아 콩", 16], "순백 분말": ["뼛가루", 8],
  "눈꽃 분말": ["사탕수수", 8], "숯 분말": ["숯", 4], "버섯 분말": ["갈색 버섯", 4],
  "돌 분말": ["돌", 16], "녹색 분말": ["대나무", 16],
};
/** 컵 3개에 드는 재료 */
export const CUPS: Record<string, Record<string, number>> = {
  머그컵: { "네더 석영": 16, 모닥불: 1 },
  유리컵: { 모래: 16, 모닥불: 1 },
};
export const MILK = "우유 양동이"; // 1개 → 스팀 우유 2개

type Coffee = { name: string; grade: number; cup: string; cube: string; bunmal: string; price: number; extra?: [string, number] };
const c = (name: string, grade: number, hot: boolean, bunmal: string, price: number, extra?: [string, number]): Coffee =>
  ({ name, grade, cup: hot ? "머그컵" : "유리컵", cube: hot ? "뜨거운 큐브" : "차가운 큐브", bunmal: `${bunmal} 분말`, price, extra });

/** 손님에게 파는 기본 판매가 ('커피값이 밥값' 미적용) */
export const COFFEES: Coffee[] = [
  c("블랙 커피", 0, true, "검정", 40_888), c("카페 모카", 0, true, "초코", 30_666), c("화이트 모카", 0, true, "순백", 25_555),
  c("드립 커피", 0, false, "눈꽃", 35_777), c("콜드 브루", 0, false, "숯", 51_110), c("아메리카노", 0, false, "버섯", 45_999),
  c("플랫 마끼아또", 1, true, "순백", 73_471), c("머쉬룸 마끼아또", 1, true, "버섯", 81_457), c("코코아 마끼아또", 1, true, "초코", 49_513),
  c("돌체 라떼", 1, false, "돌", 60_694), c("그린티 라떼", 1, false, "녹색", 39_930), c("우드 라떼", 1, false, "숯", 91_040),
  c("플라워 카푸치노", 2, true, "눈꽃", 59_096, ["양귀비", 2]), c("썬더 카푸치노", 2, true, "숯", 113_401, ["피뢰침", 1]),
  c("가든 카푸치노", 2, true, "녹색", 71_874, ["짙은 참나무 잎", 4]), c("스톤 블렌디드", 2, false, "돌", 102_221, ["심층암", 4]),
  c("쿠키 블렌디드", 2, false, "초코", 84_652, ["쿠키", 1]), c("다크 블렌디드", 2, false, "검정", 124_582, ["흑요석", 1]),
  c("그린트리 프라페", 3, false, "녹색", 89_443, ["키 작은 잔디", 4]), c("체리 블라썸 프라페", 3, false, "순백", 71_874, ["벚나무 원목", 4]),
  c("프로즌 스노우 프라페", 3, false, "눈꽃", 145_665, ["섬록암", 4]), c("실버문 아인슈페너", 3, true, "돌", 107_012, ["철 문", 1]),
  c("오로라 아인슈페너", 3, true, "검정", 160_998, ["자수정 블록", 2]), c("골든 아인슈페너", 3, true, "버섯", 130_332, ["황금 당근", 4]),
];

export const STARS = [
  { name: "★", pct: 70, flower: 50_000, cosmetic: 108_000, netherWart: 32, fungus: 8, herb: 6 },
  { name: "★★", pct: 27, flower: 125_000, cosmetic: 270_000, netherWart: 48, fungus: 16, herb: 8 },
  { name: "★★★", pct: 3, flower: 500_000, cosmetic: 1_080_000, netherWart: 64, fungus: 24, herb: 12 },
];
/** 이슬 5종이 각 20%라 꽃·향장품도 5종이 고르게 나온다 */
export const COSMETICS = [
  { name: "아쿠아네타 앰플", flower: "아쿠아네타", dew: "촉촉한 이슬", fungus: "뒤틀린 균", herb: "데이지", extra: ["유리병", 1] },
  { name: "루밀리아 디퓨저", flower: "루밀리아", dew: "신비로운 이슬", fungus: "뒤틀린 균", herb: "수레국화", extra: ["막대기", 2] },
  { name: "솔라리스티 캔들", flower: "솔라리스티", dew: "따스한 이슬", fungus: "진홍빛 균", herb: "민들레", extra: ["초", 1] },
  { name: "벨라로제 퍼퓸", flower: "벨라로제", dew: "매혹적인 이슬", fungus: "진홍빛 균", herb: "양귀비", extra: ["자홍색 염료", 1] },
  { name: "크리스텔라 오일", flower: "크리스텔라", dew: "투명한 이슬", fungus: "뒤틀린 균", herb: "선애기별꽃", extra: ["유리병", 1] },
] as const;
/** 보유 꽃 입력 칸의 키. 예: "아쿠아네타 ★★" */
export const flowerKey = (flower: string, star: number) => `${flower} ${STARS[star].name}`;
export const NETHER_WART_BLOCK = "네더 사마귀 블록";

const uniq = (a: string[]) => [...new Set(a)];
export const COFFEE_MATERIALS = uniq([
  ...Object.values(MIXER).map(([m]) => m), ...Object.values(CUPS).flatMap(Object.keys), MILK,
  ...COFFEES.flatMap((x) => (x.extra ? [x.extra[0]] : [])),
]);
export const FLORIST_MATERIALS = uniq([NETHER_WART_BLOCK, ...COSMETICS.flatMap((x) => [x.fungus, x.herb, x.extra[0]])]);
/** NPC가 파는 값이 있는 것만 기본값을 넣고, 나머지는 0 (직접 캐면 0) */
export const MATERIAL_DEFAULTS: Record<string, number> = Object.fromEntries(
  uniq([...COFFEE_MATERIALS, ...FLORIST_MATERIALS]).map((n) => [n, n === "자홍색 염료" ? 50 : 0]),
);

// ── 계산 ──────────────────────────────────────────────

export type SidelineInputs = {
  barista: { price: number; slots: number; pro: number; beanLuck: number };
  florist: { intro: number; scent: number; beauty: number; dewFind: number };
  materials: Record<string, number>; // 부재료 1개 가격 (G)
  dewOwned: number; // 보유한 향기로운 이슬 (아직 종류를 안 정한 것)
  dewTyped: Record<string, number>; // 종류가 정해진 이슬 (키: COSMETICS의 dew)
  flowers: Record<string, number>; // 향장품으로 만들 꽃 개수 (키: flowerKey)
};

export function defaultSideline(): SidelineInputs {
  return {
    barista: { price: 0, slots: 0, pro: 0, beanLuck: 0 },
    florist: { intro: 0, scent: 0, beauty: 0, dewFind: 0 },
    materials: { ...MATERIAL_DEFAULTS },
    dewOwned: 0,
    dewTyped: Object.fromEntries(COSMETICS.map((x) => [x.dew, 0])),
    flowers: Object.fromEntries(COSMETICS.flatMap((x) => STARS.map((_, i) => [flowerKey(x.flower, i), 0]))),
  };
}

/** normalizeInputs용: 레벨 칸과 그 최대값 */
export const SIDELINE_LEVELS = {
  barista: { price: 10, slots: 5, pro: 3, beanLuck: 4 },
  florist: { intro: 4, scent: 5, beauty: 10, dewFind: 4 },
} as const;

const gathersPerDay = (inp: Inputs) => inp.staminaPerDay / STAMINA_PER_GATHER;
const cost = (inp: Inputs, recipe: Record<string, number>) =>
  Object.entries(recipe).reduce((s, [m, n]) => s + n * (inp.materials[m] ?? 0), 0);

/** 커피 1잔의 원재료 (커피 가루 제외) */
export function coffeeRecipe(x: Coffee): Record<string, number> {
  const g = GRADES[x.grade];
  const r: Record<string, number> = {};
  const add = (m: string, n: number) => { if (n) r[m] = (r[m] ?? 0) + n; };
  for (const [m, n] of Object.entries(CUPS[x.cup])) add(m, n / 3);
  add(MIXER[x.cube][0], MIXER[x.cube][1] * g.cubes);
  add(MIXER[x.bunmal][0], MIXER[x.bunmal][1] * g.bunmal);
  add(MILK, g.milk / 2);
  if (x.extra) add(x.extra[0], x.extra[1]);
  return r;
}

export function coffeePlan(inp: Inputs) {
  const b = inp.barista;
  const gathers = gathersPerDay(inp);
  const molePct = MOLE_PCT[Math.min(Math.max(inp.hoe, 1), 15) - 1];
  const beansPerMole = BEANS_PER_MOLE + (BEAN_LUCK.pct[b.beanLuck] / 100) * BEAN_LUCK.beans;
  const powder = gathers * (molePct / 100) * beansPerMole; // 원두 1 = 커피 가루 1
  const powderValue = INSTANT.price / INSTANT.powder; // 남는 가루는 인스턴트 커피로 판다
  const mult = 1 + COFFEE_SKILLS.price.v[b.price] / 100;
  const slots = COFFEE_SKILLS.slots.v[b.slots];

  const coffees = COFFEES.map((x) => {
    const price = x.price * mult;
    const material = cost(inp, coffeeRecipe(x));
    const powder = GRADES[x.grade].powder;
    // 같은 가루를 인스턴트 커피로 팔 때보다 얼마나 더 버는지. 0 이하면 그 주문은 건너뛴다
    const margin = price - material - powder * powderValue;
    return { ...x, powder, sellPrice: price, material, profit: price - material, margin, sell: margin > 0 };
  });

  // 주문은 등급 안 6종 중 랜덤이라 1잔의 기대값으로 본다
  const grades = GRADES.map((g, i) => {
    const list = coffees.filter((x) => x.grade === i);
    const value = list.reduce((s, x) => s + Math.max(0, x.margin), 0) / list.length;
    const powderPerCup = list.reduce((s, x) => s + (x.sell ? x.powder : 0), 0) / list.length;
    return { ...g, unlocked: i <= b.pro, value, powderPerCup, cups: 0 };
  });

  // 가루가 모자라면 가루 1개당 더 버는 등급부터 채운다
  let left = powder;
  for (const g of grades.filter((g) => g.unlocked && g.value > 0).sort((a, z) => z.value / z.powderPerCup - a.value / a.powderPerCup)) {
    g.cups = Math.min(slots, left / g.powderPerCup);
    left -= g.cups * g.powderPerCup;
  }
  const instant = left / INSTANT.powder;
  const customerRevenue = grades.reduce((s, g) => s + g.cups * g.value, 0) + (powder - left) * powderValue;
  return {
    gathers, molePct, beansPerMole, powder, slots, mult, coffees, grades, instant,
    instantRevenue: instant * INSTANT.price, customerRevenue,
    total: customerRevenue + instant * INSTANT.price,
  };
}

export function cosmeticRecipe(x: (typeof COSMETICS)[number], star: number): Record<string, number> {
  const s = STARS[star];
  return { [NETHER_WART_BLOCK]: s.netherWart, [x.fungus]: s.fungus, [x.herb]: s.herb, [x.extra[0]]: x.extra[1] as number };
}

export function floristPlan(inp: Inputs) {
  const f = inp.florist;
  const gathers = gathersPerDay(inp);
  const dewPct = FLORIST_SKILLS.intro.v[f.intro] + (f.intro > 0 ? DEW_FIND.pct[f.dewFind] : 0); // 입문을 배워야 이슬이 나옴
  const dew = gathers * (dewPct / 100);
  const injections = FLORIST_SKILLS.scent.v[f.scent];
  const flowers = dew / injections; // 꽃 1송이 = 씨앗 1개 = 수확 꽃 1개
  const mult = 1 + FLORIST_SKILLS.beauty.v[f.beauty] / 100;

  const rows = COSMETICS.map((x) => ({
    ...x,
    stars: STARS.map((s, i) => {
      const material = cost(inp, cosmeticRecipe(x, i));
      const net = s.cosmetic * mult - material;
      return { flower: s.flower, cosmetic: s.cosmetic * mult, material, net, make: net > s.flower, best: Math.max(net, s.flower) };
    }),
  }));
  // 꽃 1개의 기대값: 별 확률 × 5종 평균 (더 나은 쪽: 향장품 또는 꽃 그대로)
  const perFlower = STARS.reduce((s, st, i) => s + (st.pct / 100) * rows.reduce((t, r) => t + r.stars[i].best, 0) / rows.length, 0);
  const rawPerFlower = STARS.reduce((s, st) => s + (st.pct / 100) * st.flower, 0);
  return { gathers, dewPct, dew, injections, flowers, mult, rows, perFlower, rawPerFlower, total: flowers * perFlower };
}

/**
 * 보유한 이슬로 만들 향장품의 기대 수익 (재료비 뺀 값). 향기로운 이슬은 5종으로 20%씩 갈리고, 종류가 정해진 이슬은 그 꽃에만 쓴다.
 * flowers = 이슬 ÷ 주입 횟수, now = 종류마다 남는 자투리를 뺀, 지금 바로 피울 수 있는 꽃의 평균
 */
export function dewPlan(inp: Inputs) {
  const { injections, rows } = floristPlan(inp);
  const share = 1 / COSMETICS.length;
  const types = rows.map((x) => {
    const typed = inp.dewTyped[x.dew];
    // 이 종류 이슬 개수를 주입 횟수로 나눈 나머지의 확률 분포. 향기로운 이슬 2,000개면 이미 고르게 퍼져 더 돌려도 같다
    let rest: number[] = Array.from({ length: injections }, (_, r) => (r === typed % injections ? 1 : 0));
    for (let i = Math.min(inp.dewOwned, 2000); i > 0; i--) {
      rest = rest.map((p, r) => p * (1 - share) + rest[(r + injections - 1) % injections] * share);
    }
    const dew = typed + inp.dewOwned * share;
    const perFlower = STARS.reduce((s, st, i) => s + (st.pct / 100) * x.stars[i].best, 0);
    const flowers = dew / injections;
    const now = Math.max(0, (dew - rest.reduce((s, p, r) => s + p * r, 0)) / injections);
    return { dew: x.dew, flower: x.flower, flowers, total: flowers * perFlower, now, nowTotal: now * perFlower };
  });
  const sum = (k: "flowers" | "total" | "now" | "nowTotal") => types.reduce((s, t) => s + t[k], 0);
  return { injections, types, flowers: sum("flowers"), total: sum("total"), now: sum("now"), nowTotal: sum("nowTotal") };
}

/** 입력한 꽃을 모두 향장품으로 만들 때 필요한 재료 수와 수익 */
export function cosmeticBatch(inp: Inputs) {
  const materials: Record<string, number> = {};
  const total = { count: 0, revenue: 0, material: 0, net: 0, raw: 0 }; // raw = 꽃 그대로 팔 때
  const rows = floristPlan(inp).rows.map((x) => {
    let net = 0;
    x.stars.forEach((s, i) => {
      const n = inp.flowers[flowerKey(x.flower, i)];
      if (!n) return;
      for (const [m, q] of Object.entries(cosmeticRecipe(x, i))) materials[m] = (materials[m] ?? 0) + q * n;
      net += s.net * n;
      total.count += n;
      total.revenue += s.cosmetic * n;
      total.material += s.material * n;
      total.raw += s.flower * n;
    });
    total.net += net;
    return { name: x.name, flower: x.flower, net };
  });
  return { rows, materials, total };
}
