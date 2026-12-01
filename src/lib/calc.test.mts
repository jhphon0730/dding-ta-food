// 실행: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { cropYield, defaultInputs, recommend, saleMultiplier, seasonInfo, type Inputs } from "./calc.ts";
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
      evil: "<script>",
    },
  });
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
  assert.ok(r.totals.collect <= r.totals.collectCap + CROPS.length); // 올림 오차
  console.log(r.dishes.map((d) => `${d.name} ${d.count}`).join(", "), "| 순수익", Math.round(r.totals.net));
});
