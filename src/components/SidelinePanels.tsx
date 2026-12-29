import { coffeePlan, cosmeticBatch, dewPlan, floristPlan, flowerKey, BEAN_LUCK, COFFEE_MATERIALS, COFFEE_SKILLS, DEW_FIND, FLORIST_MATERIALS, FLORIST_SKILLS, GRADES, INSTANT, STARS } from "@/lib/barista";
import { STAMINA_PER_GATHER } from "@/lib/data";
import { useEffect, useMemo, useState } from "react";
import { FLEA_FEE, defaultFleaItems, fleaSale, normalizeFleaItems, withFee, type FleaItem } from "@/lib/flea";
import { HOW_COFFEE, HOW_FLORIST } from "./HowItWorks";
import { LevelCard, MiniField, StatCard, type Update } from "./InputPanels";
import { BOX, Box, Label, Note, NumberInput, Segmented, Select, Table, fmt, stacks } from "./ui";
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

/** 보유한 이슬 개수 → 향장품 기대 수익 */
function DewBox({ inp, update }: Props) {
  const d = useMemo(() => dewPlan(inp), [inp]);
  const { scent, beauty } = inp.florist;
  return (
    <Box title="보유 이슬 기대 수익" className="xl:col-span-2" right="아래 플로리스트 스킬 반영">
      <div className="grid items-start gap-x-6 xl:grid-cols-2">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2 px-5 pb-2">
            <Label tone={scent ? "success" : "default"}>{FLORIST_SKILLS.scent.name} {scent ? `LV${scent}` : "미습득"} · 꽃 1송이 = 이슬 {d.injections}개</Label>
            <Label tone={beauty ? "success" : "default"}>{FLORIST_SKILLS.beauty.name} {beauty ? `LV${beauty}` : "미습득"} · 판매가 +{FLORIST_SKILLS.beauty.v[beauty]}%</Label>
          </div>
          <Table head={["이슬", "보유 (개)", "지금 피울 꽃", "기대 수익"]}>
            <tr>
              <td>
                <div className="font-semibold">향기로운 이슬</div>
                <div className="text-[11px] text-muted">종류를 안 정한 이슬 · 아래 5종에 20%씩</div>
              </td>
              <td>
                <NumberInput label="향기로운 이슬 개수" className="w-20" placeholder="0" value={inp.dewOwned || null}
                  onChange={(v) => update((s) => { s.dewOwned = Math.floor(v ?? 0); })} />
              </td>
              <td /><td />
            </tr>
            {d.types.map((t) => (
              <tr key={t.dew} className="whitespace-nowrap">
                <td>
                  <div className="font-semibold">{t.dew}</div>
                  <div className="text-[11px] text-muted">{t.flower}</div>
                </td>
                <td>
                  <NumberInput label={`${t.dew} 개수`} className="w-20" placeholder="0" value={inp.dewTyped[t.dew] || null}
                    onChange={(v) => update((s) => { s.dewTyped[t.dew] = Math.floor(v ?? 0); })} />
                </td>
                <td>{t.now.toFixed(1)}송이</td>
                <td className={t.total > 0 ? "text-success" : "text-muted"}>{fmt(t.total)}</td>
              </tr>
            ))}
          </Table>
        </div>
        <div className="min-w-0">
          <Total label="향장품 기대 수익 (재료비 뺀 값)" value={d.total}>
            꽃 {d.flowers.toFixed(1)}송이{d.flowers > 0 && <> × 1송이 평균 {fmt(d.total / d.flowers)} G</>}
            {d.flowers > 0 && <div>지금 바로 피울 수 있는 꽃은 평균 {d.now.toFixed(1)}송이 = {fmt(d.nowTotal)} G</div>}
          </Total>
          <Note>
            1송이 평균은 별 확률({STARS.map((s) => `${s.name} ${s.pct}%`).join(" · ")})로 계산합니다. 같은 종류의 이슬끼리만 한 꽃에 쓰여서
            지금 바로 피울 수 있는 꽃은 더 적습니다. 기대 수익은 남은 이슬도 다음에 모은 이슬과 합쳐 다 쓴다고 본 값입니다.
          </Note>
        </div>
      </div>
    </Box>
  );
}

/** 가진 꽃의 종류·별·개수 → 향장품 재료 수와 수익 */
function CosmeticBox({ inp, update }: Props) {
  const b = useMemo(() => cosmeticBatch(inp), [inp]);
  const lv = inp.florist.beauty;
  const materials = Object.entries(b.materials);
  return (
    <Box title="향장품 제작 계산" className="xl:col-span-2"
      right={`${FLORIST_SKILLS.beauty.name} ${lv ? `LV${lv} · 판매가 +${FLORIST_SKILLS.beauty.v[lv]}%` : "미습득"}`}>
      <div className="grid items-start gap-x-6 xl:grid-cols-2">
        <div className="min-w-0">
          <Table head={["꽃 → 향장품", ...STARS.map((s) => `${s.name} (개)`), "순수익"]}>
            {b.rows.map((r) => (
              <tr key={r.flower}>
                <td className="whitespace-nowrap">
                  <div className="font-semibold">{r.flower}</div>
                  <div className="text-[11px] text-muted">{r.name}</div>
                </td>
                {STARS.map((s, i) => {
                  const k = flowerKey(r.flower, i);
                  return (
                    <td key={k}>
                      <NumberInput label={`${k} 개수`} className="w-16" placeholder="0" value={inp.flowers[k] || null}
                        onChange={(v) => update((d) => { d.flowers[k] = Math.floor(v ?? 0); })} />
                    </td>
                  );
                })}
                <td className={r.net < 0 ? "text-danger" : r.net > 0 ? "text-success" : "text-muted"}>{fmt(r.net)}</td>
              </tr>
            ))}
          </Table>
          <Note>가진 꽃을 종류와 별에 맞춰 개수로 넣으세요. 꽃 1개로 같은 별의 향장품 1개를 만듭니다.</Note>
        </div>
        <div className="min-w-0">
          <Total label={`향장품 ${fmt(b.total.count)}개 순수익`} value={b.total.net}>
            판매가 {fmt(b.total.revenue)} G − 재료비 {fmt(b.total.material)} G · 꽃 그대로 팔면 {fmt(b.total.raw)} G
          </Total>
          {materials.length > 0 && (
            <Table head={["필요한 재료", "개수", "재료비 (G)"]}>
              {materials.map(([m, n]) => (
                <tr key={m} className="whitespace-nowrap">
                  <td className="font-semibold">{m}</td>
                  <td>{fmt(n)}개{n >= 64 && <div className="text-[11px] text-muted">{stacks(n)}</div>}</td>
                  <td>{fmt(n * inp.materials[m])}</td>
                </tr>
              ))}
            </Table>
          )}
          <Note>재료비는 아래 ‘부재료 가격’에 넣은 값으로 계산합니다. 0이면 직접 캐는 재료로 봅니다.</Note>
        </div>
      </div>
    </Box>
  );
}

export function FloristPanel({ inp, update }: Props) {
  const p = useMemo(() => floristPlan(inp), [inp]);
  const f = inp.florist;
  const set = (k: keyof Inputs["florist"]) => (v: number) => update((s) => { s.florist[k] = v; });
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <DewBox inp={inp} update={update} />
      <CosmeticBox inp={inp} update={update} />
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

/** 플리마켓: 1상자(54셋)·64개(1셋)·96개(1.5셋)·개당 가격 중 하나를 넣으면 나머지를 계산한다 */
const FLEA_SIZES = [
  { n: BOX, label: "1상자 (54셋)" },
  { n: 64, label: "64개 (1셋)" },
  { n: 96, label: "96개 (1.5셋)" },
  { n: 1, label: "개당" },
];

export function FleaPanel() {
  return (
    <div className="grid gap-4">
      <FleaPriceBox />
      <FleaStockBox />
    </div>
  );
}

function FleaPriceBox() {
  // 마지막으로 입력한 칸만 기억하고, 다른 칸은 그 값에서 비례로 계산 (입력한 칸이 반올림으로 바뀌지 않게)
  const [src, setSrc] = useState<{ n: number; price: number | null }>({ n: 64, price: null });
  const unit = src.price === null ? null : src.price / src.n;
  const shown = (n: number) => (n === src.n ? src.price : unit === null ? null : n === 1 ? Math.round(unit * 100) / 100 : Math.round(unit * n));
  return (
    <Box title="플리마켓 가격 계산" right="1상자 = 54셋 = 3,456개" className="max-w-3xl">
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-4">
        {FLEA_SIZES.map(({ n, label }) => (
          <MiniField key={n} label={n === src.n && src.price !== null ? `${label} · 입력한 값` : label}>
            <NumberInput label={`${label} 가격`} className="w-full" placeholder="가격 (G)"
              step={n === 1 ? 0.01 : 1} value={shown(n)} onChange={(v) => setSrc({ n, price: v })} />
            {(n === 64 || n === 96) && unit !== null && (
              <span className="mt-1 block text-right text-xs text-muted">수수료 포함 <b className="font-mono text-success">{fmt(withFee(unit * n))}</b></span>
            )}
          </MiniField>
        ))}
      </div>
      <Note>아무 칸에나 가격을 넣으면 나머지 칸이 같은 개당 가격으로 계산됩니다. 예: 1상자 가격을 넣으면 64개·96개를 얼마에 올려야 그 값이 되는지 나옵니다. 1상자 = 64개짜리 54번 = 96개짜리 36번 거래. 상자·64·96개는 1 G 단위로, 개당은 소수 둘째 자리까지 반올림합니다. ‘수수료 포함’ 가격에 올리면 수수료 {FLEA_FEE * 100}%를 떼고도 위 가격이 금고에 들어옵니다 (가격 ÷ {1 - FLEA_FEE}, 1 G 단위 올림).</Note>
    </Box>
  );
}

const FLEA_KEY = "ddingta-flea-v1";

function loadFlea() {
  try {
    return normalizeFleaItems(JSON.parse(localStorage.getItem(FLEA_KEY) ?? "null"));
  } catch {
    return defaultFleaItems();
  }
}

/** 물건별 1회 거래 개수·가격·총 재고 → 재고를 다 팔았을 때 판매 수익과 수수료 뺀 수익 */
function FleaStockBox() {
  // localStorage는 브라우저에만 있으므로 마운트 후 읽는다 (null = 아직 안 읽음, 그 전엔 저장하지 않음)
  const [items, setItems] = useState<FleaItem[] | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setItems(loadFlea()), []);
  useEffect(() => { if (items) localStorage.setItem(FLEA_KEY, JSON.stringify(items)); }, [items]);
  if (!items) return null;

  const set = (i: number, patch: Partial<FleaItem>) => setItems(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const sales = items.map(fleaSale);
  const sum = (k: "gross" | "net") => sales.reduce((a, s) => a + s[k], 0);
  return (
    <Box title="재고 다 팔면 얼마?" right={`수수료 ${FLEA_FEE * 100}%`}>
      <Table
        head={["물건", "1회 거래 개수", "1회 거래 가격 (G)", "총 재고 (개)", "거래 횟수", "예상 판매 수익", "수수료 제외 수익", ""]}
        foot={
          <tr className="whitespace-nowrap">
            <td>합계</td><td /><td /><td /><td />
            <td>{fmt(sum("gross"))} G</td>
            <td className="text-success">{fmt(sum("net"))} G</td>
            <td />
          </tr>
        }
      >
        {items.map((it, i) => {
          const s = sales[i];
          return (
            <tr key={i} className="whitespace-nowrap">
              <td>
                <input aria-label="물건 이름" placeholder="예: 유리" value={it.name} onChange={(e) => set(i, { name: e.target.value })}
                  className="w-28 rounded-lg border border-line bg-field px-2.5 py-1.5 focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/20" />
              </td>
              <td>
                <Segmented label="1회 거래 개수" className="ml-auto w-28" value={String(it.size)} onChange={(v) => set(i, { size: Number(v) })}
                  options={[["64", "64개"], ["96", "96개"]] as const} />
              </td>
              <td><NumberInput label="1회 거래 가격" className="w-28" placeholder="가격" value={it.price} onChange={(v) => set(i, { price: v })} /></td>
              <td>
                <NumberInput label="총 재고" className="w-28" value={it.stock} onChange={(v) => set(i, { stock: Math.floor(v ?? 0) })} />
                <div className="mt-0.5 text-[11px] text-muted">{stacks(it.stock)}</div>
              </td>
              <td>
                {fmt(s.trades)}회
                {s.left > 0 && <div className="text-[11px] text-muted">남는 {fmt(s.left)}개</div>}
              </td>
              <td>{fmt(s.gross)} G</td>
              <td className="text-success">{fmt(s.net)} G</td>
              <td>
                <button type="button" aria-label="물건 삭제" className="text-muted hover:text-fg"
                  onClick={() => setItems(items.length > 1 ? items.filter((_, j) => j !== i) : defaultFleaItems())}>✕</button>
              </td>
            </tr>
          );
        })}
      </Table>
      <div className="px-4 pb-3">
        <button type="button" className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-fg"
          onClick={() => setItems([...items, ...defaultFleaItems()])}>+ 물건 추가</button>
      </div>
      <Note>
        거래 횟수 = 총 재고 ÷ 1회 거래 개수 (나머지는 한 번 거래를 못 채워 빼고 셈). 예상 판매 수익 = 거래 횟수 × 1회 거래 가격,
        수수료 제외 수익 = 판매 수익 × {100 - FLEA_FEE * 100}% (거래마다 {FLEA_FEE * 100}%를 떼고 금고에 들어옴). 입력한 물건 목록은 이 브라우저에 저장됩니다.
      </Note>
    </Box>
  );
}
