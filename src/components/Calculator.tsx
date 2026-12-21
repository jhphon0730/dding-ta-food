"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { defaultInputs, recommend, seasonInfo, type Inputs } from "@/lib/calc";
import { exportInputs, normalizeInputs } from "@/lib/storage";
import { CROPS, DISHES, INGREDIENTS } from "@/lib/data";
import { ChristmasPanel } from "./ChristmasPanel";
import { FarmPanel } from "./FarmPanel";
import { ItemsPanel, PricesPanel, SeedsPanel, SkillsPanel, UpgradePanel, type Update } from "./InputPanels";
import { Results } from "./Results";
import { CoffeePanel, FleaPanel, FloristPanel } from "./SidelinePanels";
import { Counter } from "./ui";

const KEY = "ddingta-calc-v1";

// 저장된 값 위에 기본값을 깔아, 나중에 항목이 추가돼도 깨지지 않게 한다
function load(): Inputs {
  try {
    return normalizeInputs(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return defaultInputs();
  }
}

function download(inp: Inputs) {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const name = `띵타요리-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.json`;
  const url = URL.createObjectURL(new Blob([exportInputs(inp, now)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

async function readFile(file: File): Promise<Inputs | null> {
  if (file.size > 1_000_000) return null; // 입력값 파일은 수십 KB. 큰 파일은 거부
  try {
    return normalizeInputs(JSON.parse(await file.text()));
  } catch {
    return null;
  }
}

type Tab = "prices" | "items" | "seeds" | "farm" | "skills" | "upgrades" | "coffee" | "florist" | "flea" | "xmas";

/** 계산 결과 없이 화면 전체를 쓰는 탭 */
const WIDE_TABS: Tab[] = ["farm", "coffee", "florist", "flea", "xmas"];

export default function Calculator() {
  const [inp, setInp] = useState<Inputs | null>(null);
  const [tab, setTab] = useState<Tab>("prices");

  // localStorage는 브라우저에만 있으므로 마운트 후 읽는다
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setInp(load()), []);
  useEffect(() => { if (inp) localStorage.setItem(KEY, JSON.stringify(inp)); }, [inp]);

  const result = useMemo(() => (inp ? recommend(inp) : null), [inp]);
  const update: Update = (fn) => setInp((prev) => { const next = structuredClone(prev!); fn(next); return next; });
  const fileRef = useRef<HTMLInputElement>(null);

  const overwrite = async (file: File | undefined) => {
    if (!file) return;
    const next = await readFile(file);
    if (!next) return alert(`'${file.name}'을(를) 읽지 못했습니다. 이 계산기에서 내보낸 .json 파일인지 확인해 주세요.`);
    if (confirm(`'${file.name}'의 값으로 지금 입력값을 모두 덮어쓸까요? 지금 값은 사라집니다.`)) setInp(next);
  };

  if (!inp || !result) return <div className="p-8 text-muted">불러오는 중…</div>;

  const tabs: { id: Tab; icon: string; name: string; count?: number }[] = [
    { id: "prices", icon: "🍳", name: "요리 시세", count: DISHES.filter((d) => inp.prices[d.name]).length },
    { id: "items", icon: "🧺", name: "재료", count: INGREDIENTS.filter((n) => inp.items[n].owned > 0).length },
    { id: "seeds", icon: "🌱", name: "씨앗·베이스", count: CROPS.reduce((s, c) => s + inp.seeds[c.id], 0) },
    { id: "farm", icon: "🚜", name: "경작지" },
    { id: "skills", icon: "⚒️", name: "전문가·도구" },
    { id: "upgrades", icon: "📈", name: "업그레이드" },
    { id: "coffee", icon: "☕", name: "커피" },
    { id: "florist", icon: "🌸", name: "플로리스트" },
    { id: "flea", icon: "🏷️", name: "플리마켓" },
    { id: "xmas", icon: "🎄", name: "크리스마스" },
  ];
  const season = seasonInfo(new Date());
  const day = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일`;

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-canvas/80 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <div className="mr-auto shrink-0 leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold">띵타 요리</span>
              <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-1.5 font-mono text-[10px] font-bold text-rose-600">v0.3</span>
            </div>
            <div className="text-[11px] text-muted">비공식 계산기</div>
          </div>
          {/* 탭이 많아 로고·버튼 아래 한 줄을 통째로 쓴다 */}
          <nav className="order-last flex w-full gap-1 overflow-x-auto" aria-label="입력">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-current={tab === t.id ? "page" : undefined}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 whitespace-nowrap transition-colors ${
                  tab === t.id ? "bg-slate-900/[0.06] font-bold" : "text-muted hover:bg-slate-900/[0.04] hover:text-fg"
                }`}
              >
                <span aria-hidden>{t.icon}</span>
                {t.name}
                {t.count !== undefined && <Counter>{t.count.toLocaleString("ko-KR")}</Counter>}
              </button>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              title="지금 입력값을 .json 파일로 저장합니다. 다른 PC·브라우저에서 덮어씌우기로 불러올 수 있습니다."
              className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-emerald-500/40 hover:text-emerald-700"
              onClick={() => download(inp)}
            >
              ⤓ 내보내기
            </button>
            <button
              type="button"
              title="내보낸 .json 파일을 골라 지금 입력값을 덮어씁니다."
              className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-emerald-500/40 hover:text-emerald-700"
              onClick={() => fileRef.current?.click()}
            >
              ⤒ 덮어씌우기
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              aria-label="덮어씌울 파일"
              className="hidden"
              onChange={(e) => { void overwrite(e.target.files?.[0]); e.target.value = ""; }}
            />
            <button
              type="button"
              className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-danger/40 hover:text-danger"
              onClick={() => { if (confirm("입력값을 모두 지우고 처음 상태로 돌릴까요?")) setInp(defaultInputs()); }}
            >
              ↺ 전체 초기화
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-6 px-4 py-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-card px-6 py-5">
          <div className="flex items-center gap-4">
            <span aria-hidden className="grid size-12 place-items-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-2xl">✨</span>
            <div>
              <span className="rounded-md bg-emerald-500/15 px-1.5 text-[10px] font-bold tracking-wider text-emerald-700">GOLDEN</span>
              <h1 className="text-xl font-bold">황금 요리 계산기</h1>
              <p className="text-xs text-muted">이번 시세에 어떤 황금 요리를 만들고 무엇을 사고팔지 계산합니다. 입력값은 이 브라우저에 저장됩니다.</p>
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-2.5">
            <div className="text-[10px] font-bold tracking-wider text-emerald-600">이번 시세</div>
            <div className="font-mono text-sm font-bold">{day(season.start)} ~ {day(season.end)} 오전 3시까지</div>
          </div>
        </section>

        {tab === "farm" && <FarmPanel inp={inp} update={update} />}
        {tab === "coffee" && <CoffeePanel inp={inp} update={update} />}
        {tab === "florist" && <FloristPanel inp={inp} update={update} />}
        {tab === "flea" && <FleaPanel />}
        {tab === "xmas" && <ChristmasPanel />}
        {!WIDE_TABS.includes(tab) && <div className="grid gap-6 xl:grid-cols-2">
          <div className="min-w-0">
            {tab === "prices" && <PricesPanel inp={inp} update={update} />}
            {tab === "items" && <ItemsPanel inp={inp} update={update} />}
            {tab === "seeds" && <SeedsPanel inp={inp} update={update} />}
            {tab === "skills" && <SkillsPanel inp={inp} update={update} />}
            {tab === "upgrades" && <UpgradePanel inp={inp} update={update} />}
          </div>
          <div className="min-w-0">
            <Results inp={inp} r={result} />
          </div>
        </div>}
      </main>
    </>
  );
}
