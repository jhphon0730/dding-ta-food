import { dishMetrics, sellUnit, type Inputs, type Result } from "@/lib/calc";
import { CROPS, DISHES, INGREDIENTS, STACK } from "@/lib/data";
import { HOW_RESULTS } from "./HowItWorks";
import { Box, DishIcon, Empty, InfoTip, ItemIcon, Label, Note, Table, fmt, stacks } from "./ui";

export function Results({ inp, r }: { inp: Inputs; r: Result }) {
  const t = r.totals;
  const bought = r.items.filter((i) => i.buy > 0);
  const gathered = r.items.filter((i) => i.gather > 0);
  const sold = r.items.filter((i) => i.sellQty > 0);
  const kept = r.items.filter((i) => i.leftover > 0 && i.sellQty === 0);
  const short = r.items.filter((i) => i.shortage > 0);
  const failed = r.status !== "optimal" && r.status !== "timedout";
  // 직접 수급인데 요리에 안 쓰는 게 나은 재료: 시세를 넣은 요리에 들어가지만 팔 값이 있어 쓰지 않음
  const sellInstead = INGREDIENTS.filter((n) =>
    inp.items[n].selfSupply && (sellUnit(inp, n) ?? 0) > 0 &&
    r.items.find((i) => i.name === n)!.used === 0 &&
    DISHES.some((d) => inp.prices[d.name] && d.items[n]),
  );

  return (
    <div className="space-y-4">
      {failed && (
        <div className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-danger">
          계산하지 못했습니다 ({r.status}). 입력값을 확인해 주세요.
        </div>
      )}

      <section className="rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.08] to-transparent p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold tracking-wide text-emerald-600">예상 순수익</div>
          <InfoTip align="right">{HOW_RESULTS}</InfoTip>
        </div>
        <div className="mt-1 font-mono text-3xl font-bold tabular-nums">{fmt(t.net)} <span className="text-lg text-muted">G</span></div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label="요리 판매" value={fmt(t.revenue)} />
          <Stat label="재료 구매" value={t.buyCost ? `−${fmt(t.buyCost)}` : "0"} tone="text-orange-600" />
          <Stat label="남는 재료 판매" value={`+${fmt(t.sellIncome)}`} tone="text-emerald-600" />
        </div>
        <p className="mt-3 text-xs text-muted">
          요리하지 않고 판매 체크한 재료만 모두 팔면 {fmt(t.sellAllBaseline)} G →
          요리하면 <b className="text-success">+{fmt(t.net - t.sellAllBaseline)} G</b> 더 법니다 · 판매 배율 ×{r.multiplier.toFixed(4)}
          {t.gatherValue > 0 && <> · 직접 수급 재료를 요리에 써서 못 판 금액 {fmt(t.gatherValue)} G</>}
        </p>
      </section>

      {short.length > 0 && (
        <div className="rounded-2xl border border-attention/30 bg-attention-subtle px-4 py-3 text-attention">
          부족한 재료: {short.map((i) => `${i.name} ${fmt(i.shortage)}개`).join(", ")}
        </div>
      )}

      <Box title="만들어 팔 황금 요리" right="금 가루 1개 = 대량 제작 1회">
        {r.dishes.length === 0 ? (
          <Empty>추천할 요리가 없습니다. 요리 시세와 씨앗·재료를 입력해 주세요.</Empty>
        ) : (
          <Table
            head={["황금 요리", "개수", "개당 받는 금액", "매출", "금 가루"]}
            foot={
              <tr>
                <td>합계</td>
                <td>{fmt(r.dishes.reduce((s, d) => s + d.count, 0))}</td>
                <td />
                <td>{fmt(t.revenue)}</td>
                <td>{fmt(t.goldNeeded)}개</td>
              </tr>
            }
          >
            {r.dishes.map((d) => (
              <tr key={d.name}>
                <td>
                  <div className="flex items-center gap-2.5 font-semibold whitespace-nowrap">
                    <DishIcon name={d.name} tier={DISHES.find((x) => x.name === d.name)!.tier} size="size-8" />
                    황금 {d.name}
                  </div>
                </td>
                <td>{fmt(d.count)}<div className="text-xs text-muted">{stacks(d.count)}</div></td>
                <td>{fmt(d.unitRevenue)}</td>
                <td>{fmt(d.revenue)}</td>
                <td>
                  <span className="inline-flex items-center gap-1.5"><ItemIcon name="금 가루" size="size-6" />{d.goldDust}개</span>
                  <div className="text-xs text-muted">대량 {d.goldBulk}회{d.edible > 0 && ` + 식용 ${d.edible}개`}</div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Box>

      <Box title="이번 시즌에 캘 씨앗" right={`한도 약 ${fmt(t.collectCap)}개 (채집 ${fmt(t.gatherCap)}번 × ${t.seedsPerGather.toFixed(2)}개)`}>
        <Table head={["작물", "필요 베이스", "보유 베이스", "보유 씨앗 사용", "캘 씨앗", "불붙은 괭이 베이스"]}>
          {r.crops.map((c) => (
            <tr key={c.crop}>
              <td>
                <div className="flex items-center gap-2.5 font-semibold">
                  <ItemIcon name={`${c.name} 베이스`} size="size-8" />
                  {c.name}
                </div>
              </td>
              <td>{fmt(c.basesNeeded)}<div className="text-xs text-muted">{stacks(c.basesNeeded)}</div></td>
              <td>{fmt(c.ownedBasesUsed)}<div className="text-xs text-muted">{stacks(c.ownedBasesUsed)}</div></td>
              <td>{fmt(c.ownedSeedsUsed)}<div className="text-xs text-muted">{stacks(c.ownedSeedsUsed)}</div></td>
              <td className="font-semibold">{fmt(c.collect)}<div className="text-xs font-normal text-muted">{stacks(c.collect)}</div></td>
              <td className="text-muted">≈ {fmt(c.bonusBases)}</td>
            </tr>
          ))}
        </Table>
        <Note>
          총 {fmt(t.collect)}개 · 채집 약 {fmt(t.gathers)}회 · 스태미나 약 {fmt(t.stamina)} · 채집 중 예상 금 가루 {t.goldGained.toFixed(1)}개.
          불붙은 괭이 베이스는 기대값이라 계산에 포함하되 적게 나올 수 있습니다.
        </Note>
      </Box>

      <Box title="유저 상점·플리마켓에서 살 재료">
        {bought.length === 0 ? <Empty>살 재료가 없습니다.</Empty> : (
          <Table head={["재료", "개수", "64개당", "비용"]} foot={<tr><td>합계</td><td /><td /><td>{fmt(t.buyCost)}</td></tr>}>
            {bought.map((i) => (
              <tr key={i.name}>
                <td className="font-medium">{i.name}</td>
                <td>{fmt(i.buy)}<div className="text-xs text-muted">{stacks(i.buy)}</div></td>
                <td>{fmt(inp.items[i.name].ask ?? 0)}</td>
                <td>{fmt(i.buyCost)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Box>

      {(gathered.length > 0 || sellInstead.length > 0) && (
        <Box title="직접 구할 재료" right="보유분을 먼저 쓴 뒤 모자란 양">
          {gathered.length > 0 && (
            <Table head={["재료", "보유분 사용", "직접 구할 개수"]}>
              {gathered.map((i) => (
                <tr key={i.name}>
                  <td>
                    <div className="flex items-center gap-2.5 font-semibold whitespace-nowrap">
                      <ItemIcon name={i.name} size="size-8" />
                      {i.name}
                    </div>
                  </td>
                  <td>{fmt(i.fromOwned)}<div className="text-xs text-muted">{stacks(i.fromOwned)}</div></td>
                  <td className="font-bold">{fmt(i.gather)}<div className="text-xs font-normal text-muted">{stacks(i.gather)}</div></td>
                </tr>
              ))}
            </Table>
          )}
          {sellInstead.length > 0 && (
            <Note>
              <b className="text-attention">요리에 쓰지 말고 파는 게 나은 재료:</b>{" "}
              {sellInstead.map((n) => `${n} (64개당 ${fmt((sellUnit(inp, n) ?? 0) * STACK)})`).join(", ")}.
              직접 수급한 만큼 그대로 팔면 됩니다.
            </Note>
          )}
        </Box>
      )}

      <Box title="판매할 재료" right={inp.sellMode === "bid" ? "즉시 판매 (매입최고가)" : "직접 등록 (판매최저가)"}>
        {sold.length === 0 ? <Empty>판매할 재료가 없습니다.</Empty> : (
          <Table head={["재료", "개수", "64개당", "수익"]} foot={<tr><td>합계</td><td /><td /><td>{fmt(t.sellIncome)}</td></tr>}>
            {sold.map((i) => (
              <tr key={i.name}>
                <td className="font-medium">{i.name}</td>
                <td>{fmt(i.sellQty)}<div className="text-xs text-muted">{stacks(i.sellQty)}</div></td>
                <td>{fmt((i.sellIncome / i.sellQty) * STACK)}</td>
                <td>{fmt(i.sellIncome)}</td>
              </tr>
            ))}
          </Table>
        )}
        {kept.length > 0 && (
          <Note>
            보관 (판매 체크 안 함 또는 가격 없음): {kept.map((i) => `${i.name} ${stacks(i.leftover)}`).join(", ")}
          </Note>
        )}
      </Box>

      {r.dishes.length > 0 && <Requirements r={r} />}
      <Compare inp={inp} />
    </div>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={`font-mono text-sm font-bold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}

function Requirements({ r }: { r: Result }) {
  return (
    <Box title="요리별 필요 재료">
      {r.dishes.map((p) => {
        const d = DISHES.find((x) => x.name === p.name)!;
        const rows = [
          ...CROPS.filter((c) => d.bases[c.id]).map((c) => [`${c.name} 베이스`, d.bases[c.id]!] as const),
          ...Object.entries(d.items),
          [`일반 ${d.name}`, 1] as const,
        ];
        return (
          <details key={p.name} className="mx-2 mb-2" open={r.dishes.length === 1}>
            <summary className="cursor-pointer rounded-xl px-3 py-2.5 font-semibold hover:bg-subtle">
              황금 {p.name} <span className="font-normal text-muted">× {fmt(p.count)}</span>
            </summary>
            <Table head={["재료", "1개당", "필요 개수"]}>
              {rows.map(([name, n]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td className="text-muted">{n}</td>
                  <td>{fmt(n * p.count)}<span className="ml-2 text-xs text-muted">{stacks(n * p.count)}</span></td>
                </tr>
              ))}
            </Table>
          </details>
        );
      })}
    </Box>
  );
}

function Compare({ inp }: { inp: Inputs }) {
  const rows = dishMetrics(inp).filter((m) => m.revenue !== null);
  if (rows.length === 0) return null;
  return (
    <Box title="요리별 비교 (참고)" right="재료를 모두 산다고 가정한 개당 값 (직접 수급 재료는 판매가로)">
      <Table head={["황금 요리", "시세 위치", "개당 받는 금액", "씨앗 소모", "씨앗 1개당 매출", "재료비", "순이익"]}>
        {rows.map((m) => (
          <tr key={m.dish.name}>
            <td className="font-medium">{m.dish.name}</td>
            <td><Label tone={m.position! >= 0.8 ? "success" : "default"}>{Math.round(m.position! * 100)}%</Label></td>
            <td>{fmt(m.revenue!)}</td>
            <td>{m.seeds.toFixed(2)}</td>
            <td>{fmt(m.revenuePerSeed!)}</td>
            <td>{m.itemCost === null ? <span className="text-muted">구매 불가</span> : fmt(m.itemCost)}</td>
            <td>{m.profitIfBought === null ? "—" : fmt(m.profitIfBought)}</td>
          </tr>
        ))}
      </Table>
    </Box>
  );
}
