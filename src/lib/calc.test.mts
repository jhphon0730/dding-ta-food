// 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { cropYield, defaultInputs, farmPlan, harvestOnce, recommend, saleMultiplier, seasonInfo, seedBackTable, upgradeOptions, type Inputs } from "./calc.ts";
import { CROPS, CROPS_PER_BASE, DISHES } from "./data.ts";
import { exportInputs, normalizeInputs } from "./storage.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

// 사용자가 다른 AI와 계산할 때 쓴 상황 (2026-12-01)
function userScenario(): Inputs {
  const inp = defaultInputs();
  inp.skills = { ...inp.skills, money: 9, pot: 1, harvest: 7, giant: 4 };
  inp.hoe = 9;
  inp.seasonDays = 2;
  inp.seeds = { tomato: 104 * 64 + 10, onion: 144 * 64 + 46, garlic: 36 };
  inp.prices["삼색 아이스크림"] = 3033;
  inp.prices["토마토 파인애플 피자"] = 3288;
  inp.prices["토마토 라자냐"] = 4207;
  const set = (n: string, owned: number, bid: number | null, ask: number | null) => {
    inp.items[n] = { owned, bid, ask, maxBuy: null, sell: true, selfSupply: false };
  };
  set("당근 묶음", 0, 24000, 31000);
  set("호박 묶음", 0, 38500, 58000);
  set("수박 묶음", 0, 52000, 57000);
  set("설탕 큐브", 0, 33500, 41000);
  set("코코넛", 0, 33000, 32000);
  set("파인애플", 0, 33000, 33000);
  set("치즈 조각", 0, 13000, 11800);
  set("밀가루 반죽", 0, 20000, 31000);
  set("익힌 양 다리살", 14 * 64 + 4, 53500, 69000);
  set("스테이크", 3 * 64 + 14, null, 15000);
  set("익힌 소 등심", 7 * 64 + 47, null, 7500);
  return inp;
}

test("씨앗당 수확량은 사용자가 쓰던 값(2.9 / 2.25 / 3.55)과 같다", () => {
  const s = userScenario().skills;
  near(cropYield("tomato", s), 2.9);
  near(cropYield("onion", s), 2.25);
  near(cropYield("garlic", s), 3.55);
});

test("수확 1회 평균·분산은 나올 수 있는 모든 경우를 더한 값과 같다", () => {
  const s = userScenario().skills; // 대왕 5%, 풍년 10% × 3개
  for (const c of CROPS) {
    const [min, max] = c.drop;
    const cases: [value: number, p: number][] = [];
    for (const [a, b, p] of [[min, max, 0.95], [min * 7, max * 7, 0.05]]) {
      for (let v = a; v <= b; v++) for (const [bonus, q] of [[0, 0.9], [3, 0.1]]) cases.push([v + bonus, (p * q) / (b - a + 1)]);
    }
    const mean = cases.reduce((t, [v, p]) => t + v * p, 0);
    near(harvestOnce(c.id, s).mean, mean);
    near(harvestOnce(c.id, s).variance, cases.reduce((t, [v, p]) => t + (v - mean) ** 2 * p, 0));
  }
});

test("경작지: 요리가 딱 떨어지게 나누고 남는 칸은 요리 1개분보다 적다", () => {
  const inp = userScenario();
  // 라자냐 1개 = 8/2.9 + 8/2.25 + 8/3.55 = 8.57칸 → 400칸이면 46개
  const r = farmPlan(inp);
  assert.deepEqual([r.count, r.spare, ...r.crops.map((c) => c.plots)], [46, 5, 127, 164, 104]);
  assert.deepEqual(farmPlan({ ...inp, skills: { ...inp.skills, seedBack: 10 } }), r); // 덤 씨앗은 이번 수확량을 바꾸지 않음
  for (const d of DISHES) {
    for (let farmPlots = 0; farmPlots <= 500; farmPlots++) {
      const p = farmPlan({ ...inp, farmDish: d.name, farmPlots });
      assert.equal(p.crops.reduce((t, c) => t + c.plots, 0) + p.spare, farmPlots);
      assert.ok(p.count >= 0 && p.spare >= 0 && (p.count > 0) === (farmPlots >= p.minPlots), `${d.name} ${farmPlots}`);
      for (const c of p.crops) {
        const extra = c.plots * c.mean - c.bases * CROPS_PER_BASE; // 평균 수확에서 남는 작물은 1칸 수확분보다 적다
        assert.ok(extra > -1e-6 && extra < c.mean, `${d.name} ${farmPlots} ${c.name} ${extra}`);
      }
      assert.ok(p.spare < p.minPlots, `${d.name} ${farmPlots} 남는 칸 ${p.spare}`);
    }
  }
});

test("판매 배율은 스킬 곱연산", () => {
  near(saleMultiplier(userScenario()), 1.3 * 1.01);
});

test("시세 시즌은 변동일 오전 3시로 나뉜다", () => {
  const a = seasonInfo(new Date(2026, 11, 1, 10));
  assert.equal(a.end.getDate(), 3);
  assert.equal(a.daysLeft, 2);
  const b = seasonInfo(new Date(2026, 11, 30, 2));
  assert.equal(b.start.getDate(), 27);
  assert.equal(b.end.getDate(), 30);
  const c = seasonInfo(new Date(2026, 11, 31, 12));
  assert.equal(c.end.getMonth(), 0);
  assert.equal(c.end.getDate(), 1);
});

test("살 수 없는 재료만 있으면 보유량만큼만 만든다", () => {
  const inp = defaultInputs();
  inp.seasonDays = 1;
  inp.prices["토마토 라자냐"] = 4000;
  for (const n of Object.keys(DISHES[9].items)) inp.items[n] = { owned: 10, bid: null, ask: null, maxBuy: null, sell: false, selfSupply: false };
  const r = recommend(inp);
  assert.equal(r.status, "optimal");
  assert.deepEqual(r.dishes.map((d) => [d.name, d.count]), [["토마토 라자냐", 10]]);
  assert.equal(r.dishes[0].goldDust, 1); // 10개 = 대량 제작 1회
});

test("최대 구매 수량을 넘겨 사지 않는다", () => {
  const inp = userScenario();
  inp.items["스테이크"].maxBuy = 0;
  const r = recommend(inp);
  const pizza = r.dishes.find((d) => d.name === "토마토 파인애플 피자")?.count ?? 0;
  assert.ok(pizza <= inp.items["스테이크"].owned, `피자 ${pizza}`);
  assert.equal(r.items.find((i) => i.name === "스테이크")!.buy, 0);
});

test("직접 수급 재료는 재료비 없이 보유분을 먼저 쓰고 모자란 만큼 캔다", () => {
  const inp = defaultInputs();
  inp.seasonDays = 1;
  inp.hoe = 15; // 씨앗이 제약이 되지 않도록
  inp.prices["토마토 라자냐"] = 4000;
  const names = Object.keys(DISHES[9].items);
  for (const n of names) inp.items[n] = { owned: 10, bid: 6_400, ask: null, maxBuy: 40, sell: true, selfSupply: true };
  const r = recommend(inp);
  assert.equal(r.status, "optimal");
  // 보유 10 + 최대 수급 40 = 50개까지
  assert.deepEqual(r.dishes.map((d) => [d.name, d.count]), [["토마토 라자냐", 50]]);
  for (const n of names) {
    const i = r.items.find((x) => x.name === n)!;
    const need = 50 * DISHES[9].items[n];
    assert.equal(i.fromOwned, Math.min(10, need), n);
    assert.equal(i.gather, need - i.fromOwned, n);
    assert.equal(i.buy, 0, n);
    assert.equal(i.shortage, 0, n);
  }
  assert.equal(r.totals.buyCost, 0);
});

test("직접 수급 재료도 비싸게 팔리면 그 재료를 쓰는 요리보다 싼 재료 요리를 고른다", () => {
  const inp = defaultInputs();
  inp.staminaPerDay = 0; // 베이스는 보유분 10개씩만
  inp.bases = { tomato: 10, onion: 10, garlic: 10 };
  inp.prices["토마토 라자냐"] = 4500; // 더 비싸지만 양 다리살(개당 3,000원)이 들어감
  inp.prices["딥 크림 빠네"] = 4000;
  for (const d of [DISHES[9], DISHES[10]]) {
    for (const n of Object.keys(d.items)) inp.items[n] = { owned: 0, bid: null, ask: null, maxBuy: null, sell: true, selfSupply: true };
  }
  inp.items["익힌 양 다리살"].bid = 3_000 * 64;
  const r = recommend(inp);
  assert.deepEqual(r.dishes.map((d) => [d.name, d.count]), [["딥 크림 빠네", 10]]);
  assert.equal(r.items.find((i) => i.name === "익힌 양 다리살")!.used, 0);
});

test("노멀 13개 단위 설정이면 식용 금 가루 없이 13의 배수로만 만든다", () => {
  const make = (bulkOnly: boolean) => {
    const inp = defaultInputs();
    inp.normalBulkOnly = bulkOnly;
    inp.seasonDays = 1;
    const ice = DISHES.find((d) => d.name === "삼색 아이스크림")!;
    inp.prices[ice.name] = 3000;
    for (const n of Object.keys(ice.items)) inp.items[n] = { owned: 30, bid: null, ask: null, maxBuy: null, sell: false, selfSupply: false };
    return recommend(inp).dishes.find((d) => d.name === ice.name)!;
  };
  const on = make(true);
  assert.equal(on.count, 26); // 보유 30개로 13개 묶음 2번
  assert.equal(on.edible, 0);
  assert.equal(on.goldDust, 2);
  const off = make(false);
  assert.equal(off.count, 30); // 13 × 2 + 식용 4
  assert.equal(off.edible, 4);
  assert.equal(off.goldDust, 3);
});

function limitedPlan() {
  const inp = defaultInputs();
  inp.staminaPerDay = 0;
  inp.seasonDays = 1;
  inp.goldDust = 1;
  for (const item of Object.values(inp.items)) item.owned = 100;
  return inp;
}

test("노멀 낱개는 금 가루당 10개, 대량은 13개까지 제작한다", () => {
  const inp = limitedPlan();
  inp.normalBulkOnly = false;
  inp.prices["삼겹살 토마토 찌개"] = 1000;
  for (const [available, expected] of [[11, 10], [12, 10], [13, 13], [24, 23]]) {
    inp.bases.tomato = available * 2;
    inp.goldDust = available > 13 ? 2 : 1;
    const r = recommend(inp);
    assert.equal(r.dishes[0].count, expected);
    assert.equal(r.totals.goldNeeded, inp.goldDust);
  }
});

test("서로 다른 요리의 식용 금 가루를 합쳐 한 번만 올림한다", () => {
  const inp = limitedPlan();
  inp.bases = { tomato: 10, onion: 10, garlic: 10 };
  for (const [index, count] of [3, 4, 3].entries()) {
    const dish = DISHES[9 + index];
    inp.prices[dish.name] = 2000;
    const unique = ["익힌 양 다리살", "치즈 조각", "익힌 소 갈비살"][index];
    inp.items[unique].owned = count;
  }
  const r = recommend(inp);
  assert.deepEqual(r.dishes.map((d) => d.edible), [3, 4, 3]);
  assert.equal(r.totals.goldNeeded, 1);
  assert.equal(r.dishes.reduce((sum, d) => sum + d.goldDust, 0), 1);
});

test("라자냐 1개에 필요한 씨앗 14개를 스태미나 65로 추천하지 않는다", () => {
  const inp = limitedPlan();
  inp.prices["토마토 라자냐"] = 2000;
  for (const stamina of [65, 70]) {
    inp.staminaPerDay = stamina;
    const r = recommend(inp);
    assert.equal(r.dishes[0]?.count ?? 0, stamina === 65 ? 0 : 1);
    assert.ok(r.totals.stamina <= stamina);
  }
});

test("채집 한도는 스태미나 ÷ 5 = 채집 횟수 기준이고 스킬은 채집 1번마다 터진다", () => {
  const inp = defaultInputs();
  inp.hoe = 9; // 채집 1번 씨앗 5개
  inp.seasonDays = 1;
  inp.staminaPerDay = 3000;
  inp.skills.fireHoe = 10; // 15% 확률 베이스 7개
  inp.skills.gift = 10; // 10% 확률 씨앗 8개
  inp.prices["토마토 라자냐"] = 4000;
  for (const n of Object.keys(DISHES[9].items)) inp.items[n] = { owned: 100_000, bid: null, ask: null, maxBuy: null, sell: false, selfSupply: false };
  const r = recommend(inp);
  near(r.totals.gatherCap, 600);
  near(r.totals.seedsPerGather, 5.8);
  near(r.totals.collectCap, 600 * 5.8);
  assert.ok(r.totals.gathers <= 600 + 1e-6, `${r.totals.gathers}`);
  assert.ok(r.totals.stamina <= 3000 + 1e-6, `${r.totals.stamina}`);
  const bonus = r.crops.reduce((s, c) => s + c.bonusBases, 0);
  assert.ok(Math.abs(bonus - r.totals.gathers * 0.15 * 7) < 1e-6, `${bonus}`);
});

test("내보낸 파일을 다시 덮어씌우면 같은 값이 된다", () => {
  const inp = userScenario();
  inp.items["코코넛"].selfSupply = true;
  const back = normalizeInputs(JSON.parse(exportInputs(inp)));
  assert.deepEqual({ ...back, seasonDays: inp.seasonDays }, inp);
});

test("덮어씌울 파일의 잘못된 값은 버리고 기본값으로 채운다", () => {
  const d = defaultInputs();
  const back = normalizeInputs({
    inputs: {
      staminaPerDay: -5, hoe: 99, sellMode: "free", goldDust: "많음",
      skills: { money: 3, pot: 1.5, giant: 100 },
      prices: { "토마토 라자냐": 4000, "없는 요리": 1 },
      items: { "코코넛": { owned: 64, bid: "x", selfSupply: true }, "없는 재료": { owned: 1 } },
      evil: "<script>", farmPlots: 400.7, farmDish: "없는 요리",
    },
  });
  assert.equal(back.farmPlots, 400);
  assert.equal(back.farmDish, d.farmDish);
  assert.equal(back.staminaPerDay, d.staminaPerDay);
  assert.equal(back.hoe, d.hoe);
  assert.equal(back.sellMode, d.sellMode);
  assert.equal(back.goldDust, null);
  assert.deepEqual(back.skills, { ...d.skills, money: 3 });
  assert.equal(back.prices["토마토 라자냐"], 4000);
  assert.ok(!("없는 요리" in back.prices) && !("없는 재료" in back.items) && !("evil" in back));
  assert.deepEqual(back.items["코코넛"], { ...d.items["코코넛"], owned: 64, selfSupply: true });
  assert.deepEqual(normalizeInputs("garbage"), d);
  assert.deepEqual(normalizeInputs({ inputs: null }), d);
  assert.equal(normalizeInputs({ seedsPerDay: 2500 }).staminaPerDay, 2500); // 예전 저장값
});

test("추천 결과는 재료·씨앗 제약을 지킨다", () => {
  const inp = userScenario();
  const r = recommend(inp);
  assert.equal(r.status, "optimal");
  assert.ok(r.dishes.length > 0 && r.totals.net > 0);
  for (const i of r.items) {
    assert.equal(i.shortage, 0, i.name);
    assert.ok(i.fromOwned + i.buy + i.gather >= i.used, i.name);
  }
  for (const c of r.crops) {
    const made = ((c.ownedSeedsUsed + c.collect) * c.yieldPerSeed) / CROPS_PER_BASE + c.bonusBases;
    assert.ok(c.ownedBasesUsed + made >= c.basesNeeded - 1e-6, c.name);
    assert.ok(c.ownedSeedsUsed <= inp.seeds[c.crop], c.name);
  }
  assert.ok(r.totals.collect <= r.totals.collectCap + 1e-6);
  console.log(r.dishes.map((d) => `${d.name} ${d.count}`).join(", "), "| 순수익", Math.round(r.totals.net));
});

test("업그레이드 추천: 기대 비용 = 1회 비용 ÷ 확률, 회수 기간 짧은 순", () => {
  const inp = userScenario(); // 괭이 9강, 돈 좀 벌어볼까 LV9
  Object.assign(inp.upgradePrices, { lifeLow: 1000, lifeMid: 5000, lifeHigh: 20000, contract: 2000 });
  for (const id of Object.keys(inp.upgradePrices.stones) as (keyof typeof inp.upgradePrices.stones)[]) {
    inp.upgradePrices.stones[id] = { rough: 1, neat: 1, fine: 1 };
  }
  const t0 = Date.now();
  const ups = upgradeOptions(inp);
  console.log(`업그레이드 ${ups.length}개 ${Date.now() - t0}ms`);
  const hoe = ups.find((u) => u.kind === "강화")!;
  // 10강: 하급 8, 중급 4, 상급 3, 루비 10(거래 불가라 G에서 빠짐), 500,000 G, 10% → 기대 비용 = 1회 ÷ 10%
  near(hoe.onceCost!, 8 * 1000 + 4 * 5000 + 3 * 20000 + 500_000);
  near(hoe.cost!, hoe.onceCost! * 10);
  near(hoe.rubies, 100);
  const money = ups.find((u) => u.name.startsWith("돈 좀 벌어볼까?"))!;
  near(money.cost!, 15e6 + 100 * 2 * 11_250);
  assert.equal(money.sp, 100);
  assert.ok(money.gainPerDay > 0, "판매가가 오르면 수익이 늘어야 함");
  // 각인은 1단계씩만
  assert.deepEqual(ups.filter((u) => u.kind === "각인").map((u) => u.name).sort(),
    ["금 가루 탐색 1레벨", "농부 룰렛 1레벨", "씨앗 행운 1레벨", "원두 행운 1레벨", "이슬 탐색 1레벨", "작물 상자 1레벨"]);
  const days = ups.map((u) => u.paybackDays ?? Infinity);
  assert.deepEqual(days, [...days].sort((a, b) => a - b));
  // 가격을 모르면 비용 null, 회수 기간 null
  inp.upgradePrices.lifeLow = null;
  const h2 = upgradeOptions(inp).find((u) => u.kind === "강화")!;
  assert.equal(h2.cost, null);
  assert.equal(h2.paybackDays, null);
  assert.ok(h2.missing.includes("하급 라이프스톤"));
});

test("시세에 돈 좀 벌어볼까가 반영돼 있어도 다음 레벨의 수익 증가를 계산한다", () => {
  const inp = userScenario();
  inp.priceIncludesMoney = true;
  const money = upgradeOptions(inp).find((u) => u.name.startsWith("돈 좀 벌어볼까?"))!;
  assert.ok(money.gainPerDay > 0);
});

test("각인석은 각인 종류별 가격으로 기대 G가 싼 것, 같으면 기대 루비가 적은 것을 고른다", () => {
  const inp = userScenario(); // 괭이 9강 → 농부 룰렛(Rare) 5레벨 가능
  inp.engraves.roulette = 4;
  inp.upgradePrices.contract = 0;
  const roulette5 = () => upgradeOptions(inp).find((u) => u.name === "농부 룰렛 4 → 5레벨")!;
  // Rare 골드: 투박 100K(10%) → 1M, 단정 200K(20%) → 1M, 정교 300K(30%) → 1M. 각인석이 공짜면 모두 1M
  inp.upgradePrices.stones.roulette = { rough: 0, neat: 0, fine: 0 };
  let u = roulette5();
  near(u.cost!, 1_000_000);
  assert.equal(u.pct, 30); // 기대 루비: 투박 30, 단정 25, 정교 23.3 → 정교
  near(u.rubies, 700 / 30);
  // 정교한 각인석이 비싸면 단정한 각인석
  inp.upgradePrices.stones.roulette.fine = 300_000;
  u = roulette5();
  assert.equal(u.pct, 20);
  near(u.cost!, 1_000_000);
  // 다른 각인의 각인석 가격은 영향이 없다
  inp.upgradePrices.stones.seedLuck = { rough: 0, neat: 0, fine: 0 };
  assert.equal(roulette5().pct, 20);
  // 가격을 모르면 그 각인 이름으로 알려 준다
  inp.upgradePrices.stones.roulette = { rough: null, neat: null, fine: null };
  assert.ok(roulette5().missing.includes("농부 룰렛 정교한 각인석"));
});

test("금 가루는 보유량과 상관없이 늘어난 확률 × 가장 많이 만드는 황금 요리 가격으로 매긴다", () => {
  const inp = userScenario(); // 괭이 9강 (금 가루 6%), 하루 스태미나 3000 = 채집 600번
  inp.goldDust = 0; // 보유량은 무시해야 함
  const top = recommend({ ...inp, goldDust: null }).dishes.reduce((a, d) => (d.count > a.count ? d : a));
  const bulk = DISHES.find((d) => d.name === top.name)!.bulk;
  const gold = upgradeOptions(inp).find((u) => u.name === "금 가루 탐색 1레벨")!; // +1%
  near(gold.goldPerDay, 600 * 0.01);
  near(gold.goldDishesPerDay, 6 * bulk);
  assert.equal(gold.goldDish, top.name);
  near(gold.gainPerDay, 6 * bulk * top.unitRevenue); // 씨앗 수는 그대로라 금 가루 몫만
});

test("커피: 원두·가루와 손님 판매", async () => {
  const { coffeePlan, coffeeRecipe, COFFEES } = await import("./barista.ts");
  const inp = defaultInputs();
  inp.staminaPerDay = 3000; // 채집 600번
  inp.hoe = 15; // 두더지 10%
  inp.barista.beanLuck = 4; // 100% 원두 +2
  const p = coffeePlan(inp);
  near(p.powder, 600 * 0.1 * 5.5); // 330
  // 재료비 0이면 레어 6종 모두 인스턴트(가루 3 × 2,000 = 6,000)보다 낫다
  const rare = COFFEES.filter((x) => x.grade === 0);
  near(p.grades[0].value, rare.reduce((s, x) => s + x.price - 6000, 0) / 6);
  near(p.grades[0].cups, 1); // 샐리 1잔
  assert.equal(p.grades[1].cups, 0); // 빈센트 미해금
  near(p.total, p.grades[0].value + 330 * 2000);
  // 레시피: 블랙 커피 = 머그컵 1/3 + 뜨거운 큐브 2(마그마 8) + 검정 분말 3(먹물 12)
  const black = coffeeRecipe(COFFEES[0]);
  near(black["마그마 블록"], 8);
  near(black["먹물 주머니"], 12);
  near(black["네더 석영"], 16 / 3);
  // 가루가 모자라면 가루당 더 버는 등급부터, 잔수는 가루 한도까지
  inp.staminaPerDay = 50; // 채집 10번 → 가루 5.5
  inp.barista.pro = 3;
  inp.barista.slots = 5;
  const q = coffeePlan(inp);
  const used = q.grades.reduce((s, g) => s + g.cups * g.powderPerCup, 0);
  near(used, 5.5);
  near(q.instant, 0);
});

test("플로리스트: 이슬 → 꽃 → 향장품", async () => {
  const { floristPlan } = await import("./barista.ts");
  const inp = defaultInputs();
  inp.staminaPerDay = 3000;
  assert.equal(floristPlan(inp).flowers, 0); // 입문 전에는 이슬 없음
  inp.florist = { intro: 4, scent: 5, beauty: 0, dewFind: 4 }; // 5% · 주입 5회
  const f = floristPlan(inp);
  near(f.dew, 30);
  near(f.flowers, 6);
  // 재료비 0(자홍색 염료만 50): 향장품이 꽃보다 비싸서 모두 향장품
  const expected = 0.7 * 108_000 + 0.27 * 270_000 + 0.03 * 1_080_000 - 50 / 5;
  near(f.perFlower, expected);
  // 재료가 비싸면 꽃 그대로 판다
  inp.materials["네더 사마귀 블록"] = 10_000;
  assert.ok(floristPlan(inp).rows[0].stars[0].make === false);
  // 저장값 복원: 범위 밖 레벨은 기본값
  const back = normalizeInputs({ ...inp, florist: { intro: 9, scent: 5, beauty: 0, dewFind: 4 } });
  assert.equal(back.florist.intro, 0);
  assert.equal(back.materials["네더 사마귀 블록"], 10_000);
});

test("보유 이슬: 스킬을 반영한 기대 수익과 지금 피울 수 있는 꽃", async () => {
  const { dewPlan, floristPlan } = await import("./barista.ts");
  const inp = defaultInputs();
  assert.equal(dewPlan(inp).total, 0);
  inp.dewOwned = 100;
  near(dewPlan(inp).flowers, 10); // 기본 10회
  inp.florist = { intro: 0, scent: 5, beauty: 10, dewFind: 0 }; // 주입 5회, 판매가 +50%. 입문이 없어도 가진 이슬은 계산
  const d = dewPlan(inp);
  near(d.flowers, 20);
  near(d.total, 20 * ((0.7 * 108_000 + 0.27 * 270_000 + 0.03 * 1_080_000) * 1.5 - 50 / 5));
  near(d.total / d.flowers, floristPlan(inp).perFlower);
  // 지금 피울 수 있는 꽃 = 5종 × E[내림(X ÷ 5)], X ~ 이항분포(n, 20%)를 직접 더한 값과 같다
  for (const n of [0, 4, 5, 12, 100]) {
    let p = 0.8 ** n, expected = 0;
    for (let k = 0; k <= n; k++) { expected += p * Math.floor(k / 5); p *= ((n - k) / (k + 1)) * 0.25; }
    near(dewPlan({ ...inp, dewOwned: n }).now, 5 * expected);
  }
  near(dewPlan({ ...inp, dewOwned: 1e9 }).now, (1e9 - 5 * 2) / 5); // 큰 값도 바로 계산, 종류마다 평균 2개 남음
  // 종류가 정해진 이슬은 그 꽃에만 쓴다: 7개 → 1송이, 4개 → 0송이 (주입 5회)
  const typed = { ...inp, dewOwned: 0, dewTyped: { ...inp.dewTyped, "촉촉한 이슬": 7, "매혹적인 이슬": 4 } };
  const t = dewPlan(typed);
  assert.deepEqual(t.types.map((x) => x.now), [1, 0, 0, 0, 0]);
  near(t.flowers, 11 / 5);
  const star = (0.7 * 108_000 + 0.27 * 270_000 + 0.03 * 1_080_000) * 1.5;
  near(t.total, (7 / 5) * star + (4 / 5) * (star - 50)); // 염료 50 G는 벨라로제에만
  // 향기로운 이슬 1개를 더하면 20%로 매혹적인 이슬이 5개가 된다
  near(dewPlan({ ...typed, dewOwned: 1 }).now, 1.2);
  assert.equal(normalizeInputs({ dewTyped: { "촉촉한 이슬": 3.9, "없는 이슬": 5 } }).dewTyped["촉촉한 이슬"], 3);
  assert.equal(normalizeInputs({ dewOwned: 12.7 }).dewOwned, 12);
  assert.equal(normalizeInputs({ dewOwned: -3 }).dewOwned, 0);
});

test("향장품 제작: 꽃 종류·별·개수로 재료 수와 수익을 더한다", async () => {
  const { cosmeticBatch } = await import("./barista.ts");
  const inp = defaultInputs();
  assert.deepEqual(cosmeticBatch(inp).materials, {});
  inp.florist.beauty = 5; // +5%
  inp.materials["뒤틀린 균"] = 100;
  inp.flowers["아쿠아네타 ★"] = 3;
  inp.flowers["크리스텔라 ★★★"] = 2;
  const b = cosmeticBatch(inp);
  assert.deepEqual(b.materials, {
    "네더 사마귀 블록": 3 * 32 + 2 * 64, "뒤틀린 균": 3 * 8 + 2 * 24, 데이지: 3 * 6, 유리병: 3 + 2, 선애기별꽃: 2 * 12,
  });
  assert.equal(b.total.count, 5);
  near(b.total.revenue, (3 * 108_000 + 2 * 1_080_000) * 1.05);
  near(b.total.material, 72 * 100);
  near(b.total.net, b.total.revenue - b.total.material);
  assert.equal(b.total.raw, 3 * 50_000 + 2 * 500_000);
  const back = normalizeInputs({ flowers: { "아쿠아네타 ★": 2.5, "벨라로제 ★": -1, "없는 꽃 ★": 3 } });
  assert.deepEqual(back.flowers, { ...defaultInputs().flowers, "아쿠아네타 ★": 2 });
});

test("업그레이드: 커피·플로리스트 스킬·각인과 괭이 두더지 확률", async () => {
  const { coffeePlan, floristPlan } = await import("./barista.ts");
  const inp = defaultInputs();
  inp.staminaPerDay = 3000;
  inp.hoe = 8; // 두더지 1% → 9강 3%
  inp.florist.intro = 1;
  inp.upgradePrices = { ...inp.upgradePrices, lifeLow: 0, lifeMid: 0, lifeHigh: 0, contract: 0 };
  const ups = upgradeOptions(inp);
  const hoe = ups.find((u) => u.kind === "강화")!;
  const next = structuredClone(inp);
  next.hoe = 9;
  near(hoe.coffeePerDay, coffeePlan(next).total - coffeePlan(inp).total);
  assert.ok(hoe.coffeePerDay > 0);
  // 새 후보: 커피·플로리스트 스킬, 원두 행운·이슬 탐색 각인 (최소 강화 충족분)
  for (const name of ["커피값이 밥값 LV0 → LV1", "프로 바리스타 LV0 → LV1", "플로리스트 입문 LV1 → LV2", "아름다움의 극치 LV0 → LV1", "원두 행운 1레벨", "이슬 탐색 1레벨"]) {
    assert.ok(ups.some((u) => u.name === name), name);
  }
  const intro = ups.find((u) => u.name === "플로리스트 입문 LV1 → LV2")!;
  const f2 = structuredClone(inp);
  f2.florist.intro = 2;
  near(intro.floristPerDay, floristPlan(f2).total - floristPlan(inp).total);
  near(intro.gainPerDay, intro.floristPerDay); // 요리 수익은 그대로
  // 각인석 가격도 새 각인에 따로 있다
  assert.deepEqual(inp.upgradePrices.stones.beanLuck, { rough: null, neat: null, fine: null });
});

test("씨앗은 덤이야: 돌아온 씨앗을 다시 심어 씨앗 1개당 수확량 ÷ (1 − 확률)", () => {
  const s = defaultInputs().skills;
  const base = cropYield("tomato", s);
  near(cropYield("tomato", { ...s, seedBack: 10 }), base / 0.85); // LV10 15% (패치 후)
  near(cropYield("tomato", { ...s, seedBack: 8 }), base / 0.91); // LV8 9%
  // 업그레이드 후보에 들어가고, 씨앗이 모자란 상황에서는 수익이 는다
  const inp = userScenario();
  inp.skills.seedBack = 9;
  const up = upgradeOptions(inp).find((u) => u.name === "씨앗은 덤이야 LV9 → LV10")!;
  near(up.cost!, 7e6 + 150 * 2 * 11_250);
  assert.ok(up.gainPerDay > 0, "씨앗이 모자라면 덜 캐도 되므로 수익이 늘어야 함");
});

test("씨앗은 덤이야 하루 기대값: 캔 씨앗을 모두 심고 돌아온 씨앗도 다시 심음", () => {
  const inp = userScenario();
  const t = seedBackTable(inp);
  near(t.seedsPerDay, (inp.staminaPerDay / 5) * 5); // 9강 채집 1번 씨앗 5개
  const lv10 = t.rows[10];
  near(lv10.extraSeeds, t.seedsPerDay * 0.15 / 0.85);
  near(lv10.harvests, t.seedsPerDay + lv10.extraSeeds);
  assert.equal(t.rows[0].gainPerDay, 0);
  assert.ok(lv10.gainPerDay > t.rows[1].gainPerDay && t.rows[1].gainPerDay >= 0);
});

test("플리마켓: 수수료 포함 가격으로 팔면 한 상자 가격 이상이 남는다", async () => {
  const { withFee } = await import("./flea.ts");
  assert.equal(withFee(320_000 / 54), 6238); // 점토 1상자 32만 → 64개
  assert.equal(withFee(320_000 / 36), 9357); // 96개
  for (let g = 100; g <= 20_000; g += 100) assert.equal(withFee(g * 0.95), g); // 딱 떨어지면 1 G도 더 올리지 않음
});

test("플리마켓: 재고를 1회 거래 개수씩 팔고 수수료 5%를 뺀다", async () => {
  const { fleaSale, normalizeFleaItems } = await import("./flea.ts");
  const glass = fleaSale({ name: "유리", size: 96, price: 3300, stock: 8934 });
  assert.equal(glass.trades, 93); // 93 × 96 = 8,928
  assert.equal(glass.left, 6);
  assert.equal(glass.gross, 93 * 3300);
  assert.ok(Math.abs(glass.net - 93 * 3135) < 1e-6);
  assert.equal(fleaSale({ name: "자갈", size: 64, price: null, stock: 640 }).gross, 0);
  assert.deepEqual(normalizeFleaItems("bad"), [{ name: "", size: 64, price: null, stock: 0 }]);
});

test("크리스마스: 일일 체크는 오전 3시에 풀리고 특별 진행은 남는다", async () => {
  const { XMAS_BOX, XMAS_DAILY, XMAS_MUST, XMAS_SPECIAL, normalizeXmas } = await import("./christmas.ts");
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
  const saved = { ...normalizeXmas(null, at(16, 18)), daily: ["claw"], special: { "must-badge": 1, contest: 3, invest: 99, yeti: "x", 없음: 1 } };
  assert.deepEqual(normalizeXmas(saved, at(17, 2, 59)).daily, ["claw"]); // 새벽 3시 전은 아직 같은 날
  const next = normalizeXmas(saved, at(17, 3));
  assert.deepEqual(next.daily, []);
  assert.equal(next.special.contest, 3);
  assert.equal(next.special["must-badge"], 1); // 필수 획득 체크도 남음
  assert.equal(new Set([...XMAS_SPECIAL, ...XMAS_MUST].map((q) => q.id)).size, 16); // 같은 저장 칸을 쓰므로 id가 겹치면 안 됨
  assert.equal(next.special.invest, 1); // 목표를 넘지 않음
  assert.equal(next.special.yeti, 0);
  assert.ok(!("없음" in next.special));
  assert.deepEqual(normalizeXmas("bad", at(16, 18)).daily, []);
  assert.deepEqual([XMAS_DAILY.length, XMAS_SPECIAL.length], [10, 13]);
  assert.ok(Math.abs(XMAS_BOX.reduce((a, [, p]) => a + p, 0) - 100) < 1e-9); // 위키 확률표를 빠짐없이 옮겼는지
});
