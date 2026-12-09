import { coffeePlan, floristPlan, BEAN_LUCK, COFFEE_MATERIALS, COFFEE_SKILLS, DEW_FIND, FLORIST_MATERIALS, FLORIST_SKILLS, GRADES, INSTANT, STARS } from "@/lib/barista";
import { STAMINA_PER_GATHER } from "@/lib/data";
import { useMemo, useState } from "react";
import { HOW_COFFEE, HOW_FLORIST } from "./HowItWorks";
import { LevelCard, MiniField, StatCard, type Update } from "./InputPanels";
import { Box, Label, Note, NumberInput, Select, Table, fmt } from "./ui";
import type { Inputs } from "@/lib/calc";

type Props = { inp: Inputs; update: Update };
const lvOptions = (n: number) => Array.from({ length: n }, (_, l) => ({ value: l, label: l === 0 ? "미습득" : `LV${l}` }));
const engraveOptions = ["없음", "I", "II", "III", "IV"].map((label, value) => ({ value, label })); // 전문가·도구 탭 각인과 같은 표기

/** 하루 스태미나·괭이 강화: 다른 탭과 같은 값을 쓴다 */
function GatherBox({ inp, update, children }: Props & { children: React.ReactNode }) {
  return (
    <Box title="채집" right="다른 탭과 같은 값">
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
        <StatCard icon="🌱" label="하루 세레니티 스태미나" hint={`채집 1번 = 5 · 하루 ${fmt(inp.staminaPerDay / STAMINA_PER_GATHER)}번`}>
          <NumberInput label="하루 스태미나" className="w-full" value={inp.staminaPerDay} onChange={(v) => update((s) => { s.staminaPerDay = v ?? 0; })} />
        </StatCard>
        <StatCard icon="⛏️" label="세이지 괭이 강화" hint="전문가·도구 탭과 같은 값">
          <Select label="세이지 괭이 강화" value={inp.hoe} onChange={(v) => update((s) => { s.hoe = v; })}
            options={Array.from({ length: 15 }, (_, i) => ({ value: i + 1, label: `${i + 1}강` }))} />
        </StatCard>
        {children}
      </div>
    </Box>
  );
}

function MaterialsBox({ inp, update, names }: Props & { names: string[] }) {
  return (
    <Box title="부재료 가격" right="1개 가격 (G) · 직접 캐면 0">
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 px-4 pb-4 sm:grid-cols-3">
        {names.map((n) => (
          <MiniField key={n} label={n}>
            <NumberInput label={`${n} 가격`} className="w-full" value={inp.materials[n] ?? 0} onChange={(v) => update((s) => { s.materials[n] = v ?? 0; })} />
          </MiniField>
        ))}
      </div>
      <Note>NPC가 파는 건 자홍색 염료(하니, 50 G)뿐입니다. 큐브·분말은 믹서기로 만든다고 보고 원재료 값으로 계산합니다.</Note>
    </Box>
  );
}

function Total({ label, value, children }: { label: string; value: number; children?: React.ReactNode }) {
  return (
    <div className="mx-4 mb-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-3">
      <div className="text-[11px] font-bold tracking-wider text-emerald-700">{label}</div>
      <div className="font-mono text-2xl font-bold">{fmt(value)} G</div>
      {children && <div className="mt-1 text-xs text-muted">{children}</div>}
    </div>
  );
}

export function CoffeePanel({ inp, update }: Props) {
  const p = useMemo(() => coffeePlan(inp), [inp]);
  const b = inp.barista;
  const set = (k: keyof Inputs["barista"]) => (v: number) => update((s) => { s.barista[k] = v; });
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <GatherBox inp={inp} update={update}>
          <StatCard icon="☕" label="하루 커피 가루" hint={`두더지 ${p.molePct}% × 원두 ${p.beansPerMole.toFixed(2)}개`}>
            <div className="font-mono text-lg font-bold">{p.powder.toFixed(1)}개</div>
          </StatCard>
        </GatherBox>
        <Box title="바리스타 스킬·각인" info={HOW_COFFEE}>
          <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
            <LevelCard title={COFFEE_SKILLS.price.name} hint="커피 판매가 증가 (인스턴트 제외)" level={b.price} max={10}
              effect={b.price ? `+${COFFEE_SKILLS.price.v[b.price]}%` : "미습득"}>
              <Select label={COFFEE_SKILLS.price.name} value={b.price} onChange={set("price")} options={lvOptions(11)} />
            </LevelCard>
            <LevelCard title={COFFEE_SKILLS.slots.name} hint="손님 1명당 하루 잔수" level={b.slots} max={5} effect={`${p.slots}잔`}>
              <Select label={COFFEE_SKILLS.slots.name} value={b.slots} onChange={set("slots")} options={lvOptions(6)} />
            </LevelCard>
            <LevelCard title={COFFEE_SKILLS.pro.name} hint="손님 해금" level={b.pro} max={3}
              effect={GRADES.slice(0, b.pro + 1).map((g) => g.customer).join("·")}>
              <Select label={COFFEE_SKILLS.pro.name} value={b.pro} onChange={set("pro")} options={lvOptions(4)} />
            </LevelCard>
            <LevelCard title={`각인: ${BEAN_LUCK.name}`} hint="두더지 처치 시 원두 2개 추가" level={b.beanLuck} max={4}
              effect={b.beanLuck ? `${BEAN_LUCK.pct[b.beanLuck]}% 확률` : "없음"}>
              <Select label={BEAN_LUCK.name} value={b.beanLuck} onChange={set("beanLuck")} options={engraveOptions} />
            </LevelCard>
          </div>
        </Box>
        <MaterialsBox inp={inp} update={update} names={COFFEE_MATERIALS} />
      </div>

      <div className="min-w-0 space-y-4">
        <Box title="하루 커피 수익" right={`판매가 ×${p.mult.toFixed(2)}`}>
          <Total label="하루 예상 수익 (재료비 뺀 값)" value={p.total}>
            손님 {fmt(p.customerRevenue)} G + 인스턴트 커피 {p.instant.toFixed(1)}개 {fmt(p.instantRevenue)} G
          </Total>
          <Table head={["손님", "하루 잔수", "1잔 기대 수익", "1잔 가루"]}>
            {p.grades.map((g) => (
              <tr key={g.customer} className={g.unlocked ? "" : "opacity-50"}>
                <td className="font-semibold whitespace-nowrap">{g.customer} <span className="text-[11px] text-muted">{g.name}</span></td>
                <td>{g.unlocked ? `${g.cups.toFixed(g.cups % 1 ? 1 : 0)} / ${p.slots}` : "미해금"}</td>
                <td>{fmt(g.value + g.powderPerCup * (INSTANT.price / INSTANT.powder))}</td>
                <td>{g.powderPerCup.toFixed(1)}</td>
              </tr>
            ))}
          </Table>
          <Note>1잔 기대 수익은 랜덤 주문 6종 평균(재료비를 뺀 값, 손해인 커피는 팔지 않음). 가루가 모자라면 잔수가 슬롯보다 적게 나옵니다.</Note>
        </Box>
        <Box title="커피별 수익" right="1잔 기준">
          <Table head={["커피", "판매가", "재료비", "가루", "인스턴트 대비"]}>
            {p.coffees.map((x) => (
              <tr key={x.name} className={x.grade > b.pro ? "opacity-50" : ""}>
                <td className="whitespace-nowrap">
                  <span className="font-semibold">{x.name}</span> <span className="text-[11px] text-muted">{GRADES[x.grade].customer}</span>
                  {!x.sell && <> <Label tone="attention">팔지 않음</Label></>}
                </td>
                <td>{fmt(x.sellPrice)}</td>
                <td>{fmt(x.material)}</td>
                <td>{x.powder}</td>
                <td className={x.sell ? "text-success" : "text-danger"}>{x.margin > 0 ? "+" : ""}{fmt(x.margin)}</td>
              </tr>
            ))}
          </Table>
          <Note>인스턴트 대비 = 판매가 − 재료비 − 가루 × 2,000 G. 같은 가루로 인스턴트 커피를 만들 때보다 더 버는 금액입니다.</Note>
        </Box>
      </div>
    </div>
  );
}

export function FloristPanel({ inp, update }: Props) {
  const p = useMemo(() => floristPlan(inp), [inp]);
  const f = inp.florist;
  const set = (k: keyof Inputs["florist"]) => (v: number) => update((s) => { s.florist[k] = v; });
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <GatherBox inp={inp} update={update}>
          <StatCard icon="💧" label="하루 향기로운 이슬" hint={`채집당 ${p.dewPct.toFixed(1)}% · 꽃 ${p.flowers.toFixed(2)}송이`}>
            <div className="font-mono text-lg font-bold">{p.dew.toFixed(1)}개</div>
          </StatCard>
        </GatherBox>
        <Box title="플로리스트 스킬·각인" info={HOW_FLORIST}>
          <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
            <LevelCard title={FLORIST_SKILLS.intro.name} hint="채집 시 향기로운 이슬 드롭" level={f.intro} max={4}
              effect={f.intro ? `${FLORIST_SKILLS.intro.v[f.intro]}%` : "미습득"}>
              <Select label={FLORIST_SKILLS.intro.name} value={f.intro} onChange={set("intro")} options={lvOptions(5)} />
            </LevelCard>
            <LevelCard title={FLORIST_SKILLS.scent.name} hint="꽃 1송이당 이슬 주입 횟수" level={f.scent} max={5} effect={`${p.injections}회`}>
              <Select label={FLORIST_SKILLS.scent.name} value={f.scent} onChange={set("scent")} options={lvOptions(6)} />
            </LevelCard>
            <LevelCard title={FLORIST_SKILLS.beauty.name} hint="향장품 판매가 증가" level={f.beauty} max={10}
              effect={f.beauty ? `+${FLORIST_SKILLS.beauty.v[f.beauty]}%` : "미습득"}>
              <Select label={FLORIST_SKILLS.beauty.name} value={f.beauty} onChange={set("beauty")} options={lvOptions(11)} />
            </LevelCard>
            <LevelCard title={`각인: ${DEW_FIND.name}`} hint="이슬 확률 추가" level={f.dewFind} max={4}
              effect={f.dewFind ? `+${DEW_FIND.pct[f.dewFind]}%` : "없음"}>
              <Select label={DEW_FIND.name} value={f.dewFind} onChange={set("dewFind")} options={engraveOptions} />
            </LevelCard>
          </div>
        </Box>
        <MaterialsBox inp={inp} update={update} names={FLORIST_MATERIALS} />
      </div>

      <div className="min-w-0 space-y-4">
        <Box title="하루 플로리스트 수익" right={`향장품 ×${p.mult.toFixed(2)}`}>
          <Total label="하루 예상 수익 (재료비 뺀 값)" value={p.total}>
            꽃 {p.flowers.toFixed(2)}송이 × 1송이 {fmt(p.perFlower)} G (꽃 그대로 팔면 {fmt(p.rawPerFlower)} G)
          </Total>
        </Box>
        <Box title="향장품 vs 꽃 그대로" right="1개 기준 · 재료비 뺀 값">
          <Table head={["향장품", ...STARS.map((s) => `${s.name} ${s.pct}%`)]}>
            {p.rows.map((r) => (
              <tr key={r.name}>
                <td className="font-semibold whitespace-nowrap">{r.name}</td>
                {r.stars.map((s, i) => (
                  <td key={i} className={s.make ? "text-success" : "text-muted"}>
                    {fmt(s.best)}
                    <div className="text-[11px]">{s.make ? `향장품 (재료 ${fmt(s.material)})` : "꽃 그대로"}</div>
                  </td>
                ))}
              </tr>
            ))}
          </Table>
          <Note>향장품 판매가 − 재료비가 꽃 판매가보다 낮으면 꽃 그대로 파는 쪽을 씁니다. 꽃: {STARS.map((s) => `${s.name} ${fmt(s.flower)}`).join(" · ")} G.</Note>
        </Box>
      </div>
    </div>
  );
}

/** 플리마켓: 64개(1셋)·96개(1.5셋)·개당 가격 중 하나를 넣으면 나머지를 계산한다 */
const FLEA_SIZES = [
  { n: 64, label: "64개 (1셋)" },
  { n: 96, label: "96개 (1.5셋)" },
  { n: 1, label: "개당" },
];

export function FleaPanel() {
  // 마지막으로 입력한 칸만 기억하고, 다른 칸은 그 값에서 비례로 계산 (입력한 칸이 반올림으로 바뀌지 않게)
  const [src, setSrc] = useState<{ n: number; price: number | null }>({ n: 64, price: null });
  const unit = src.price === null ? null : src.price / src.n;
  const shown = (n: number) => (n === src.n ? src.price : unit === null ? null : n === 1 ? Math.round(unit * 100) / 100 : Math.round(unit * n));
  return (
    <Box title="플리마켓 가격 계산" right="1셋 = 64개" className="max-w-2xl">
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
        {FLEA_SIZES.map(({ n, label }) => (
          <MiniField key={n} label={n === src.n && src.price !== null ? `${label} · 입력한 값` : label}>
            <NumberInput label={`${label} 가격`} className="w-full" placeholder="가격 (G)"
              step={n === 1 ? 0.01 : 1} value={shown(n)} onChange={(v) => setSrc({ n, price: v })} />
          </MiniField>
        ))}
      </div>
      <Note>아무 칸에나 가격을 넣으면 나머지 칸이 같은 개당 가격으로 계산됩니다. 96개 = 64개 가격 × 1.5. 64·96개는 1 G 단위로, 개당은 소수 둘째 자리까지 반올림합니다.</Note>
    </Box>
  );
}
