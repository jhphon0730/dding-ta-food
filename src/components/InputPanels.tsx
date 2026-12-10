import { UPGRADE_ENGRAVES, cropYield, gatherStats, saleMultiplier, seasonInfo, seedBackTable, upgradeOptions, type Inputs, type UpgradeEngraveId, type UpgradePrices } from "@/lib/calc";
import { CROPS, CROPS_PER_BASE, DISHES, ENGRAVE_STONES, ENGRAVES, HOE, INGREDIENT_GROUPS, SKILLS, STAMINA_PER_GATHER, type EngraveId, type EngraveStoneId, type SkillId } from "@/lib/data";
import { Fragment, useMemo, type ReactNode } from "react";
import { HOW_ITEMS, HOW_PRICES, HOW_SEEDS, HOW_SKILLS, HOW_UPGRADES } from "./HowItWorks";
import { Box, Checkbox, DishIcon, Empty, InfoTip, ItemIcon, Label, Note, NumberInput, Segmented, Select, StackInput, TIER_STYLE, Table, fmt, stacks } from "./ui";

export type Update = (fn: (draft: Inputs) => void) => void;
type Props = { inp: Inputs; update: Update };

const TIERS = ["노멀", "레어", "에픽"] as const;
const posTone = (pos: number) => (pos < 0 || pos > 1 ? "text-danger" : pos >= 0.8 ? "text-emerald-600" : pos >= 0.5 ? "text-amber-600" : "text-orange-600");

export function PricesPanel({ inp, update }: Props) {
  return (
    <Box title="황금 요리 시세" right="빈칸 = 만들지 않음" info={HOW_PRICES}>
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
        {TIERS.map((tier) => (
          <div key={tier} className="space-y-2">
            <div className={`text-xs font-bold ${TIER_STYLE[tier].text}`}>[{tier}]</div>
            {DISHES.filter((d) => d.tier === tier).map((d) => {
              const p = inp.prices[d.name];
              const pos = p ? (p - d.min) / (d.max - d.min) : null;
              return (
                <div
                  key={d.name}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition-colors ${
                    p ? TIER_STYLE[tier].tile : "border-line bg-white hover:bg-slate-50"
                  }`}
                >
                  <DishIcon name={d.name} tier={tier} />
                  <div className="text-xs font-bold break-keep">{d.name}</div>
                  <NumberInput
                    label={`황금 ${d.name} 시세`}
                    className="w-full text-center"
                    placeholder={`${fmt(d.min)}~${fmt(d.max)}`}
                    value={p}
                    onChange={(v) => update((s) => { s.prices[d.name] = v; })}
                  />
                  <div className="h-4 font-mono text-[11px] font-bold">
                    {pos !== null && (
                      <span className={posTone(pos)} title={pos < 0 || pos > 1 ? "위키 시세 범위를 벗어남" : undefined}>
                        {Math.round(pos * 100)}%
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </Box>
  );
}

export function ItemsPanel({ inp, update }: Props) {
  const usedBy = (item: string) => DISHES.filter((d) => d.items[item]);
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-line bg-card px-4 py-3">
        <InfoTip>{HOW_ITEMS}</InfoTip>
        <p className="text-xs leading-relaxed text-muted">
          가격은 모두 <b>64개(1셋)</b> 기준입니다. 매입최고가 = 다른 유저의 매입 주문에 바로 팔 때 받는 값,
          판매최저가 = 살 때 내는 값(직접 등록해 팔 때의 값). 판매최저가가 비어 있으면 살 수 없는 재료로 봅니다.
        </p>
      </div>
      {INGREDIENT_GROUPS.map((g) => (
        <Box key={g.name} title={g.name} right={`${g.items.length}종`}>
          <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
            {g.items.map((name) => {
              const it = inp.items[name];
              const set = (fn: (i: typeof it) => void) => update((s) => fn(s.items[name]));
              const needed = usedBy(name).some((d) => inp.prices[d.name]);
              return (
                <div
                  key={name}
                  className={`rounded-2xl border p-3 transition-colors ${needed ? "border-emerald-500/30 bg-emerald-500/[0.05]" : "border-line bg-white"}`}
                >
                  <div className="flex items-start gap-2.5">
                    <ItemIcon name={name} />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold">{name}</div>
                      <div className="truncate text-[11px] text-muted" title={usedBy(name).map((d) => d.name).join(", ")}>
                        {usedBy(name).map((d, i) => (
                          <span key={d.name} className={inp.prices[d.name] ? "font-semibold text-accent" : undefined}>{i > 0 && ", "}{d.name}</span>
                        ))}
                      </div>
                    </div>
                    <Checkbox label={`${name} 남으면 판매`} checked={it.sell} onChange={(v) => set((i) => { i.sell = v; })}>
                      <span className="text-[11px] font-semibold whitespace-nowrap text-muted">남으면 판매</span>
                    </Checkbox>
                  </div>
                  <Segmented
                    label={`${name} 수급 방법`}
                    className="mt-3"
                    value={it.selfSupply}
                    onChange={(v) => set((i) => { i.selfSupply = v; })}
                    options={[[false, "구매"], [true, "직접 수급"]]}
                  />
                  <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
                    <MiniField label={it.owned >= 64 ? `보유 · 총 ${fmt(it.owned)}개` : "보유"}>
                      <StackInput label={`${name} 보유`} value={it.owned} onChange={(v) => set((i) => { i.owned = v; })} />
                    </MiniField>
                    <MiniField label={it.selfSupply ? "최대 수급" : "최대 구매"}>
                      <NumberInput
                        label={`${name} ${it.selfSupply ? "최대 수급" : "최대 구매"}`}
                        className="w-full"
                        placeholder="무제한"
                        value={it.maxBuy}
                        onChange={(v) => set((i) => { i.maxBuy = v; })}
                      />
                    </MiniField>
                    <MiniField label="매입최고가 (64개)">
                      <NumberInput label={`${name} 매입최고가`} className="w-full" value={it.bid} onChange={(v) => set((i) => { i.bid = v; })} />
                    </MiniField>
                    {/* 직접 수급 + 즉시 판매면 판매최저가는 쓰이지 않으므로 그 자리에 재료 가치를 보여 준다 */}
                    {it.selfSupply && inp.sellMode === "bid" ? (
                      <div>
                        <span className="mb-1 block text-[11px] font-semibold text-muted">재료 가치 (64개)</span>
                        <MaterialValue inp={inp} name={name} />
                      </div>
                    ) : (
                      <MiniField label="판매최저가 (64개)">
                        <NumberInput
                          label={`${name} 판매최저가`}
                          className="w-full"
                          placeholder={it.selfSupply ? "가격 없음" : "구매 불가"}
                          value={it.ask}
                          onChange={(v) => set((i) => { i.ask = v; })}
                        />
                      </MiniField>
                    )}
                  </div>
                  {it.selfSupply && inp.sellMode === "ask" && (
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-semibold text-muted">
                      재료 가치 (64개)
                      <MaterialValue inp={inp} name={name} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Box>
      ))}
    </div>
  );
}

/** 직접 수급 재료를 요리에 쓸 때 못 파는 금액(64개). 0이면 그 이유를 보여 준다 */
function MaterialValue({ inp, name }: { inp: Inputs; name: string }) {
  const it = inp.items[name];
  const price = inp.sellMode === "bid" ? it.bid : it.ask;
  const has = it.sell && !!price;
  const text = !it.sell ? "0 · 판매 안 함" : !price ? `0 · ${inp.sellMode === "bid" ? "매입최고가" : "판매최저가"} 없음` : fmt(price);
  return (
    <div
      className={`flex h-[34px] items-center justify-end truncate rounded-lg border border-dashed px-2.5 font-bold whitespace-nowrap ${
        has ? "border-emerald-500/40 bg-emerald-500/[0.06] font-mono text-emerald-700" : "border-line bg-subtle text-[11px] text-muted"
      }`}
      title="요리에 쓰면 이만큼 못 판다고 보고 계산합니다. 0이면 공짜로 봅니다"
    >
      {text}
    </div>
  );
}

export function MiniField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-muted">{label}</span>
      {children}
    </label>
  );
}

export function StatCard({ icon, label, hint, children }: { icon: ReactNode; label: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-white p-3 text-center">
      {typeof icon === "string"
        ? <span aria-hidden className="grid size-9 place-items-center rounded-xl border border-line bg-card text-lg">{icon}</span>
        : icon}
      <div className="text-xs font-bold">{label}</div>
      <div className="w-full">{children}</div>
      <div className="text-[11px] text-muted">{hint}</div>
    </div>
  );
}

const dateLabel = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일 03:00`;

export function SeedsPanel({ inp, update }: Props) {
  const season = seasonInfo(new Date());
  const seedBack = useMemo(() => seedBackTable(inp), [inp]);
  return (
    <div className="space-y-4">
      <Box title="씨앗·베이스 보유량" right="베이스 1개 = 작물 8개" info={HOW_SEEDS}>
        <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
          {CROPS.map((c) => {
            const y = cropYield(c.id, inp.skills);
            const has = inp.seeds[c.id] > 0 || inp.bases[c.id] > 0;
            return (
              <div key={c.id} className={`rounded-2xl border p-3 ${has ? "border-emerald-500/30 bg-emerald-500/[0.05]" : "border-line bg-white"}`}>
                <div className="flex flex-col items-center gap-1.5 text-center">
                  <ItemIcon name={`${c.name} 베이스`} size="size-11" />
                  <div className="font-bold">{c.name}</div>
                  <span className="rounded-full bg-neutral px-2 font-mono text-[11px] font-bold text-muted">씨앗 1개 → 작물 {y.toFixed(2)}개</span>
                </div>
                <div className="mt-3 space-y-2">
                  <MiniField label={inp.seeds[c.id] >= 64 ? `보유 씨앗 · 총 ${fmt(inp.seeds[c.id])}개` : "보유 씨앗"}>
                    <StackInput label={`${c.name} 씨앗`} value={inp.seeds[c.id]} onChange={(v) => update((s) => { s.seeds[c.id] = v; })} />
                  </MiniField>
                  <MiniField label={inp.bases[c.id] >= 64 ? `보유 베이스 · 총 ${fmt(inp.bases[c.id])}개` : "보유 베이스"}>
                    <StackInput label={`${c.name} 베이스`} value={inp.bases[c.id]} onChange={(v) => update((s) => { s.bases[c.id] = v; })} />
                  </MiniField>
                </div>
                <div className="mt-2 text-center font-mono text-[11px] text-muted">
                  {inp.seeds[c.id] > 0 && `씨앗으로 베이스 약 ${stacks((inp.seeds[c.id] * y) / CROPS_PER_BASE)}`}
                </div>
              </div>
            );
          })}
        </div>
        <Note>
          수확량은 위키의 평균 드롭에 ‘오늘도 풍년이다!’, ‘왕 크니까 왕 좋아’ 레벨을 반영한 기대값입니다.
        </Note>
      </Box>
      <Box title="채집과 금 가루" right={`이번 시세: ${dateLabel(season.start)} ~ ${dateLabel(season.end)}`}>
        <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
          <StatCard icon="🌱" label="하루 씨앗 채집 스태미나" hint={`채집 1번 = 스태미나 5 · 하루 ${fmt(inp.staminaPerDay / STAMINA_PER_GATHER)}번`}>
            <NumberInput label="하루 스태미나" className="w-full" value={inp.staminaPerDay} onChange={(v) => update((s) => { s.staminaPerDay = v ?? 0; })} />
          </StatCard>
          <StatCard
            icon="📅"
            label="이번 시즌 채집 일수"
            hint={`씨앗 약 ${fmt(((inp.staminaPerDay * inp.seasonDays) / STAMINA_PER_GATHER) * gatherStats(inp).seedsPerGather)}개 (채집 1번 ${gatherStats(inp).seedsPerGather.toFixed(2)}개)`}
          >
            <NumberInput label="채집 일수" className="w-full" value={inp.seasonDays} onChange={(v) => update((s) => { s.seasonDays = v ?? 0; })} />
          </StatCard>
          <StatCard icon={<ItemIcon name="금 가루" size="size-9" />} label="보유 금 가루" hint="빈칸이면 충분하다고 봅니다">
            <NumberInput label="보유 금 가루" className="w-full" placeholder="충분" value={inp.goldDust} onChange={(v) => update((s) => { s.goldDust = v; })} />
          </StatCard>
        </div>
      </Box>
      <Box title="씨앗은 덤이야 하루 기대값" right={`하루 캐는 씨앗 ${fmt(seedBack.seedsPerDay)}개를 모두 심고 수확`}>
        <Table head={["레벨", "확률", "하루 덤 씨앗", "하루 수확 횟수", "하루 수익 +"]}>
          {seedBack.rows.map((r) => (
            <tr key={r.lv} className={r.lv === inp.skills.seedBack ? "bg-emerald-500/[0.08] font-bold" : ""}>
              <td className="whitespace-nowrap">{r.lv === 0 ? "미습득" : `LV${r.lv}`}{r.lv === inp.skills.seedBack && " (지금)"}</td>
              <td>{r.pct}%</td>
              <td>{r.extraSeeds.toFixed(1)}</td>
              <td>{fmt(r.harvests)}</td>
              <td className={r.gainPerDay > 0.5 ? "text-success" : "text-muted"}>{r.gainPerDay > 0.5 ? `+${fmt(r.gainPerDay)}` : "0"}</td>
            </tr>
          ))}
        </Table>
        <Note>
          마을에서 세레니티 작물(토마토·양파·마늘)을 수확할 때마다 확률로 씨앗 1개가 나오고, 그 씨앗도 다시 심는다고 봅니다.
          덤 씨앗 = 하루 씨앗 × 확률 ÷ (1 − 확률). 하루 수익 + = 그 레벨로 추천을 다시 계산한 순수익 차이 ÷ 채집 일수(스킬 없을 때 대비, 금 가루는 충분하다고 봄).
          씨앗이 남는 상황(요리 시세·재료·금 가루가 먼저 막힘)이면 덤 씨앗이 있어도 수익은 늘지 않습니다.
        </Note>
      </Box>
    </div>
  );
}

const ROMAN = ["없음", "I", "II", "III", "IV", "V"];

const skillOption: Record<SkillId, (lv: number) => string> = {
  money: (lv) => `+${SKILLS.money.pct[lv]}%`,
  pot: (lv) => `+${SKILLS.pot.pct[lv]}%`,
  fireHoe: (lv) => `${SKILLS.fireHoe.pct[lv]}% 확률 베이스 ${SKILLS.fireHoe.n[lv]}개`,
  gift: (lv) => `${SKILLS.gift.pct[lv]}% 확률 씨앗 ${SKILLS.gift.n[lv]}개`,
  harvest: (lv) => `${SKILLS.harvest.pct[lv]}% 확률 작물 ${SKILLS.harvest.n[lv]}개`,
  seedBack: (lv) => `${SKILLS.seedBack.pct[lv]}% 확률 씨앗 ${SKILLS.seedBack.n[lv]}개`,
  giant: (lv) => `대왕 작물 ${SKILLS.giant.pct[lv]}%`,
};
const skillHint: Record<SkillId, string> = {
  money: "요리 판매가 증가",
  pot: "3세트 이상 한 번에 판매 시 보너스",
  fireHoe: "세레니티 채집 시 베이스 추가 드롭",
  gift: "세레니티 채집 시 씨앗 추가 드롭",
  harvest: "마을 수확 시 작물 추가 드롭",
  seedBack: "마을 수확 시 세레니티 씨앗 드롭",
  giant: "마을 수확 시 7배 드롭",
};
const engraveOption: Record<EngraveId, (lv: number) => string> = {
  seedLuck: (lv) => `${ENGRAVES.seedLuck.pct[lv]}% 확률 씨앗 2개`,
  cropBox: (lv) => `${ENGRAVES.cropBox.pct[lv]}% 확률 작물 상자 (씨앗 1~50)`,
  roulette: (lv) => `${ENGRAVES.roulette.pct[lv]}% 확률 주사위`,
  goldFind: (lv) => `금 가루 +${ENGRAVES.goldFind.pct[lv]}%`,
};

/** 레벨을 고르는 카드: 이름, 설명, 레벨 막대, 현재 효과 */
export function LevelCard({ title, hint, level, max, effect, children }: {
  title: string; hint?: string; level: number; max: number; effect: string; children: ReactNode;
}) {
  const on = level > 0;
  return (
    <div className={`rounded-2xl border p-3 ${on ? "border-emerald-500/30 bg-emerald-500/[0.05]" : "border-line bg-white"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-bold">{title}</div>
          {hint && <div className="text-[11px] text-muted">{hint}</div>}
        </div>
        <span className={`shrink-0 font-mono text-xs font-bold ${on ? "text-emerald-600" : "text-muted"}`}>Lv.{level}/{max}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral">
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(level / max) * 100}%` }} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className={`truncate text-xs font-semibold ${on ? "text-fg" : "text-muted"}`}>{effect}</span>
        {children}
      </div>
    </div>
  );
}

/** 켜고 끄는 설정 카드. 카드 전체를 눌러 바꾼다 */
function ToggleCard({ title, hint, checked, onChange }: { title: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-3 text-left transition-colors ${
        checked ? "border-emerald-500/30 bg-emerald-500/[0.05]" : "border-line bg-white hover:bg-slate-50"
      }`}
    >
      <span className="min-w-0">
        <span className="block font-bold">{title}</span>
        <span className="block text-[11px] text-muted">{hint}</span>
      </span>
      <span aria-hidden className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? "bg-emerald-500" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export function SkillsPanel({ inp, update }: Props) {
  const hoeLv = Math.min(Math.max(inp.hoe, 1), 15) - 1;
  return (
    <div className="space-y-4">
      <Box title="재배 전문가 스킬" right="요리 계산에 쓰는 스킬만" info={HOW_SKILLS}>
        <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
          {(Object.keys(SKILLS) as SkillId[]).map((id) => {
            const lv = inp.skills[id];
            const max = SKILLS[id].pct.length - 1;
            return (
              <LevelCard
                key={id}
                title={SKILLS[id].name}
                hint={skillHint[id]}
                level={lv}
                max={max}
                effect={lv === 0 && id !== "giant" ? "미습득" : skillOption[id](lv)}
              >
                <Select
                  label={SKILLS[id].name}
                  value={lv}
                  onChange={(v) => update((s) => { s.skills[id] = v; })}
                  options={SKILLS[id].pct.map((_, l) => ({ value: l, label: l === 0 && id !== "giant" ? "미습득" : `LV${l}` }))}
                />
              </LevelCard>
            );
          })}
        </div>
      </Box>

      <Box title="세이지 괭이" right="각인의 최소 강화 조건은 확인하지 않습니다">
        <div className="px-4 pb-4">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-amber-500/30 bg-amber-400/[0.08] p-4">
            <div className="flex-1">
              <div className="text-[11px] font-bold tracking-wider text-amber-700">강화</div>
              <div className="font-mono text-2xl font-bold">+{inp.hoe}</div>
            </div>
            <div className="flex gap-2 text-center">
              <div className="rounded-xl border border-line bg-white px-3 py-1.5">
                <div className="text-[11px] text-muted">채집당 씨앗</div>
                <div className="font-mono font-bold">{HOE.seedDrop[hoeLv]}개</div>
              </div>
              <div className="rounded-xl border border-line bg-white px-3 py-1.5">
                <div className="text-[11px] text-muted">금 가루 확률</div>
                <div className="font-mono font-bold">{HOE.goldPct[hoeLv]}%</div>
              </div>
            </div>
            <Select
              label="세이지 괭이 강화"
              value={inp.hoe}
              onChange={(v) => update((s) => { s.hoe = v; })}
              options={HOE.seedDrop.map((_, i) => ({ value: i + 1, label: `${i + 1}강` }))}
            />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(Object.keys(ENGRAVES) as EngraveId[]).map((id) => {
              const lv = inp.engraves[id];
              return (
                <LevelCard
                  key={id}
                  title={`각인: ${ENGRAVES[id].name}`}
                  level={lv}
                  max={ENGRAVES[id].pct.length - 1}
                  effect={lv === 0 ? "없음" : engraveOption[id](lv)}
                >
                  <Select
                    label={ENGRAVES[id].name}
                    value={lv}
                    onChange={(v) => update((s) => { s.engraves[id] = v; })}
                    options={ENGRAVES[id].pct.map((_, l) => ({ value: l, label: l === 0 ? "없음" : ROMAN[l] }))}
                  />
                </LevelCard>
              );
            })}
          </div>
        </div>
        <Note>씨앗 행운·작물 상자·농부 룰렛은 채집 1회당 씨앗 수를 늘려, 같은 씨앗 수를 캘 때 채집 횟수와 스태미나를 줄입니다.</Note>
      </Box>

      <Box title="금 가루 사용">
        <div className="px-4 pb-4">
          <ToggleCard
            title="노멀 황금 요리는 13개 단위로만 제작"
            hint="노멀은 금 가루 1개로 대량 제작 시 13개, 식용 금 가루로 쪼개면 10개라 손해입니다. 켜면 노멀은 식용 금 가루를 쓰지 않고 13의 배수로만 추천합니다. 레어·에픽은 둘 다 10개라 상관없습니다."
            checked={inp.normalBulkOnly}
            onChange={(v) => update((s) => { s.normalBulkOnly = v; })}
          />
        </div>
      </Box>

      <Box title="판매 설정" right={`최종 판매 배율 ×${saleMultiplier(inp).toFixed(4)}`}>
        <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-3">
            <div className="font-bold">남는 재료 판매 방식</div>
            <div className="text-[11px] text-muted">남은 재료를 어느 가격으로 팔지</div>
            <Segmented
              label="남는 재료 판매 방식"
              className="mt-2"
              value={inp.sellMode}
              onChange={(v) => update((s) => { s.sellMode = v; })}
              options={[["bid", "즉시 판매"], ["ask", "직접 등록"]]}
            />
          </div>
          <div className="rounded-2xl border border-line bg-white p-3">
            <div className="font-bold">기타 판매 배율</div>
            <div className="text-[11px] text-muted">무역 등 추가로 곱할 배율 (없으면 1)</div>
            <NumberInput label="기타 판매 배율" className="mt-2 w-full" step={0.001} value={inp.extraMultiplier} onChange={(v) => update((s) => { s.extraMultiplier = v ?? 1; })} />
          </div>
          <ToggleCard
            title="한 번에 3세트 이상 판매"
            hint="'한 솥 가득' 보너스 적용"
            checked={inp.potBonus}
            onChange={(v) => update((s) => { s.potBonus = v; })}
          />
          <ToggleCard
            title="시세에 '돈 좀 벌어볼까?' 반영됨"
            hint="상점에 보이는 가격을 그대로 입력했다면 켜기"
            checked={inp.priceIncludesMoney}
            onChange={(v) => update((s) => { s.priceIncludesMoney = v; })}
          />
        </div>
      </Box>
    </div>
  );
}

const UPGRADE_PRICES: [Exclude<keyof UpgradePrices, "stones">, string][] = [
  ["lifeLow", "하급 라이프스톤"], ["lifeMid", "중급 라이프스톤"], ["lifeHigh", "상급 라이프스톤"],
  ["contract", "번영의 영혼 계약서"], ["abilityStone", "어빌리티 스톤"],
];
const KIND_TONE = { 강화: "attention", 각인: "accent", 전문가: "success" } as const;
const days = (d: number) => (d < 1 ? `${(d * 24).toFixed(1)}시간` : d < 1000 ? `${d.toFixed(1)}일` : `${fmt(d)}일`);

export function UpgradePanel({ inp, update }: Props) {
  const ups = useMemo(() => upgradeOptions(inp), [inp]);
  return (
    <div className="space-y-4">
      <Box title="업그레이드 재료 가격" right="1개 가격 (G) · 빈칸 = 모름" info={HOW_UPGRADES}>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 px-4 pb-4 sm:grid-cols-3">
          {UPGRADE_PRICES.map(([k, label]) => (
            <MiniField key={k} label={label}>
              <NumberInput label={label} className="w-full" placeholder="모름" value={inp.upgradePrices[k]}
                onChange={(v) => update((s) => { s.upgradePrices[k] = v; })} />
            </MiniField>
          ))}
        </div>
        <Note>루비는 거래할 수 없어 G 비용에 넣지 않고, 아래 표에 성공까지 기대 루비 개수로 따로 보여 줍니다.</Note>
      </Box>
      <Box title="각인석 가격" right="각인 종류마다 다름 · 1개 가격 (G)">
        <div className="px-4 pb-4">
          <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] items-center gap-x-3 gap-y-2">
            <span />
            {(Object.keys(ENGRAVE_STONES) as EngraveStoneId[]).map((st) => (
              <span key={st} className="text-[11px] font-semibold text-muted">
                {ENGRAVE_STONES[st].name} ({ENGRAVE_STONES[st].pct}%, 루비 {ENGRAVE_STONES[st].ruby})
              </span>
            ))}
            {(Object.keys(UPGRADE_ENGRAVES) as UpgradeEngraveId[]).map((id) => (
              <Fragment key={id}>
                <span className="text-xs font-bold whitespace-nowrap">{UPGRADE_ENGRAVES[id].name}</span>
                {(Object.keys(ENGRAVE_STONES) as EngraveStoneId[]).map((st) => (
                  <NumberInput key={st} label={`${UPGRADE_ENGRAVES[id].name} ${ENGRAVE_STONES[st].name} 가격`} className="w-full" placeholder="모름"
                    value={inp.upgradePrices.stones[id][st]} onChange={(v) => update((s) => { s.upgradePrices.stones[id][st] = v; })} />
                ))}
              </Fragment>
            ))}
          </div>
        </div>
      </Box>
      <Box title="원금 회수가 빠른 순" right={`괭이 ${inp.hoe}강 · 이번 시즌 ${inp.seasonDays}일 기준`}>
        {ups.length === 0 ? <Empty>더 올릴 업그레이드가 없습니다.</Empty> : (
          <Table head={["업그레이드", "확률", "기대 비용", "하루 수익 +", "회수 기간"]}>
            {ups.map((u) => (
              <tr key={u.name}>
                <td>
                  <div className="flex items-center gap-2 font-semibold whitespace-nowrap">
                    <Label tone={KIND_TONE[u.kind]}>{u.kind}</Label>{u.name}
                  </div>
                  <div className="text-[11px] text-muted">1회: {u.detail}{u.sp > 0 && ` · 스킬 포인트 ${u.sp}`}</div>
                </td>
                <td>{u.pct}%</td>
                <td>
                  {u.cost === null
                    ? <span className="text-[11px] font-sans text-attention" title={u.missing.join(", ")}>가격 필요: {u.missing.join(", ")}</span>
                    : fmt(u.cost)}
                  {u.pct < 100 && u.onceCost !== null && <div className="text-[11px] text-muted">1회 {fmt(u.onceCost)} ÷ {u.pct}%</div>}
                  {u.rubies > 0 && <div className="text-[11px] text-muted">루비 약 {u.rubies.toFixed(1)}개</div>}
                </td>
                <td className={u.gainPerDay > 0.5 ? "text-success" : "text-muted"}>
                  {u.gainPerDay > 0.5 ? `+${fmt(u.gainPerDay)}` : "0"}
                  {u.goldPerDay > 0 && (
                    <div className="text-[11px] text-muted">
                      금 가루 +{u.goldPerDay.toFixed(1)}개{u.goldDish && ` → 황금 ${u.goldDish} +${u.goldDishesPerDay.toFixed(1)}개`}
                    </div>
                  )}
                  {Math.abs(u.coffeePerDay) > 0.5 && <div className="text-[11px] text-muted">커피 {u.coffeePerDay > 0 ? "+" : ""}{fmt(u.coffeePerDay)}</div>}
                  {Math.abs(u.floristPerDay) > 0.5 && <div className="text-[11px] text-muted">플로리스트 {u.floristPerDay > 0 ? "+" : ""}{fmt(u.floristPerDay)}</div>}
                </td>
                <td className="font-bold">{u.paybackDays !== null ? days(u.paybackDays) : <span className="font-normal text-muted">{u.cost === null ? "—" : "회수 불가"}</span>}</td>
              </tr>
            ))}
          </Table>
        )}
        <Note>
          모두 1단계씩 올릴 때의 값입니다. 하루 수익 + = 추천을 다시 계산한 순수익 차이 ÷ 채집 일수 + 늘어난 금 가루로 더 만드는 황금 요리 매출
          + 커피·플로리스트 탭의 하루 수익 차이(괭이 강화의 두더지 확률, 원두 행운, 이슬 탐색, 바리스타·플로리스트 스킬).
          금 가루는 보유량과 상관없이, 지금 가장 많이 만드는 황금 요리 가격으로 매깁니다. 지금 입력한 시세·재료·스태미나 그대로 매일 반복한다고 봅니다.
          ‘회수 불가’는 지금 조건에서 수익이 늘지 않는 것(재료 부족, 씨앗이 이미 남음, 만들 요리가 없음 등). 스킬 포인트는 G로 바꿀 수 없어 비용에 넣지 않았습니다.
        </Note>
      </Box>
    </div>
  );
}
