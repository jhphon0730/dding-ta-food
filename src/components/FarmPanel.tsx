import { farmPlan, type Inputs } from "@/lib/calc";
import { CROPS_PER_BASE, DISHES, SKILLS, type CropId } from "@/lib/data";
import { HOW_FARM } from "./HowItWorks";
import type { Update } from "./InputPanels";
import { Box, ItemIcon, Label, Note, NumberInput, TIER_STYLE, Table, fmt, stacks } from "./ui";

const CROP_COLOR: Record<CropId, string> = { tomato: "bg-rose-500", onion: "bg-amber-500", garlic: "bg-lime-500" };

export function FarmPanel({ inp, update }: { inp: Inputs; update: Update }) {
  const r = farmPlan(inp);
  const { giant, harvest } = inp.skills;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <Box title="보유 경작지" right="씨앗을 심을 수 있는 칸">
          <div className="flex items-center gap-2 px-5 pb-4">
            <NumberInput label="보유 경작지 칸 수" className="w-40" value={inp.farmPlots || null} placeholder="예: 400"
              onChange={(v) => update((s) => { s.farmPlots = Math.floor(v ?? 0); })} />
            <span className="text-muted">칸</span>
          </div>
        </Box>
        <Box title="오늘 할 요리">
          <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
            {Object.entries(TIER_STYLE).map(([tier, style]) => (
              <div key={tier} className="space-y-2">
                <div className={`text-xs font-bold ${style.text}`}>[{tier}]</div>
                {DISHES.filter((d) => d.tier === tier).map((d) => (
                  <button
                    key={d.name}
                    type="button"
                    aria-pressed={inp.farmDish === d.name}
                    onClick={() => update((s) => { s.farmDish = d.name; })}
                    className={`flex w-full flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition-colors ${
                      inp.farmDish === d.name ? `${style.tile} ring-2 ring-current ${style.text}` : "border-line bg-white hover:bg-slate-50"
                    }`}
                  >
                    <ItemIcon name={d.name} tile={style.tile} />
                    <span className="text-xs font-bold break-keep">{d.name}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </Box>
      </div>

      <div className="min-w-0 space-y-4">
        <Box title="씨앗 배분 결과" right="1회 수확 (15분)" info={HOW_FARM}>
          <div className="mx-4 mb-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] px-5 py-4">
            <div>
              <div className="text-xs text-muted">{inp.farmDish}</div>
              <div><span className="font-mono text-3xl font-extrabold text-success">{fmt(r.count)}</span> 개 만들 수 있음 (평균 수확 기준)</div>
            </div>
            <ItemIcon name={inp.farmDish} size="size-12" />
          </div>
          {r.count === 0 ? (
            <Note>이 요리 1개를 만들려면 경작지가 최소 {r.minPlots}칸 필요합니다.</Note>
          ) : (
            <>
              <div aria-hidden className="mx-5 mb-2 flex h-2 overflow-hidden rounded-full bg-neutral">
                {r.crops.map((c) => <div key={c.id} className={CROP_COLOR[c.id]} style={{ width: `${(c.plots / inp.farmPlots) * 100}%` }} />)}
              </div>
              <Table
                head={["씨앗", "심을 칸", "나오는 베이스", "실제 수확 범위"]}
                foot={r.spare > 0 && <tr><td>비워 둘 칸</td><td>{fmt(r.spare)}칸</td><td /><td /></tr>}
              >
                {r.crops.map((c) => (
                  <tr key={c.id} className="whitespace-nowrap">
                    <td>
                      <span className="flex items-center gap-2 font-semibold">
                        <span aria-hidden className={`size-2.5 rounded-full ${CROP_COLOR[c.id]}`} />
                        <ItemIcon name={`${c.name} 베이스`} size="size-8" />
                        {c.name}
                      </span>
                    </td>
                    <td>
                      <b className="text-lg">{fmt(c.plots)}</b>칸
                      {c.plots >= 64 && <div className="text-[11px] text-muted">씨앗 {stacks(c.plots)}</div>}
                    </td>
                    <td>{fmt(c.bases)}개</td>
                    <td className="text-muted">{fmt(c.low)}~{fmt(c.high)}개</td>
                  </tr>
                ))}
              </Table>
              <Note>
                {r.spare > 0 && <>비워 둘 {fmt(r.spare)}칸은 요리 1개분이 안 되는 자리라, 심으면 그만큼 작물이 남습니다. </>}
                수확량은 확률이라 매번 다릅니다. 세 번 수확하면 두 번쯤은 ‘실제 수확 범위’ 안에 들어옵니다.
              </Note>
            </>
          )}
        </Box>
        <Box title="반영한 전문가 스킬" right="전문가·도구 탭 값">
          <div className="space-y-2 px-5 pb-4">
            <div className="flex flex-wrap gap-2">
              <Label tone={giant ? "success" : "default"}>{SKILLS.giant.name} {giant ? `LV${giant}` : "미습득"} · {SKILLS.giant.pct[giant]}%</Label>
              <Label tone={harvest ? "success" : "default"}>
                {SKILLS.harvest.name} {harvest ? `LV${harvest} · ${SKILLS.harvest.pct[harvest]}% · ${SKILLS.harvest.n[harvest]}개` : "미습득"}
              </Label>
            </div>
            {r.crops.map((c) => (
              <div key={c.id} className="flex justify-between text-xs">
                <span className="text-muted">{c.name} 1칸 평균 수확</span>
                <span className="font-mono">{c.baseDrop}개 → <b className="text-success">{c.mean.toFixed(2)}개</b></span>
              </div>
            ))}
            <div className="text-[11px] text-muted">베이스 1개 = 작물 {CROPS_PER_BASE}개</div>
          </div>
        </Box>
      </div>
    </div>
  );
}
