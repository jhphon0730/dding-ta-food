import { useEffect, useState } from "react";
import { XMAS_BOX, XMAS_DAILY, XMAS_EVENTS, XMAS_MUST, XMAS_PERIOD, XMAS_REWARDS, XMAS_SPECIAL, normalizeXmas, type Quest, type XmasState } from "@/lib/christmas";
import { Box, Checkbox, Label, Note, NumberInput, Table } from "./ui";

const KEY = "ddingta-xmas-v1";

function load(): unknown {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

function QuestRow({ q, done, onDone, children }: {
  q: Quest; done: boolean; onDone: (v: boolean) => void; children?: React.ReactNode;
}) {
  return (
    <li className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl px-3 py-2.5 ${done ? "bg-success-subtle" : "hover:bg-subtle"}`}>
      <div className="min-w-0 flex-1 basis-64">
        <Checkbox checked={done} onChange={onDone}>
          <span className={`font-semibold ${done ? "text-muted line-through" : ""}`}>{q.name}</span>
          {q.goal > 1 && !children && <Label>{q.goal}{q.unit ?? "회"}</Label>}
        </Checkbox>
        <p className="mt-0.5 pl-6 text-xs leading-relaxed text-muted">{q.how}</p>
      </div>
      {children}
    </li>
  );
}

export function ChristmasPanel() {
  // null = 아직 localStorage를 안 읽음. 켜 둔 채 오전 3시가 지나도 일일 체크가 풀리도록 1분마다 날짜를 다시 본다
  const [st, setSt] = useState<XmasState | null>(null);
  useEffect(() => {
    const tick = () => setSt((s) => normalizeXmas(s ?? load(), new Date()));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { if (st) localStorage.setItem(KEY, JSON.stringify(st)); }, [st]);
  if (!st) return null;

  const setDaily = (id: string, done: boolean) => setSt((s) => {
    const cur = normalizeXmas(s, new Date());
    return { ...cur, daily: done ? [...cur.daily, id] : cur.daily.filter((d) => d !== id) };
  });
  const setSpecial = (q: Quest, n: number) => setSt((s) => ({ ...s!, special: { ...s!.special, [q.id]: Math.min(q.goal, Math.floor(n)) } }));
  const doneCount = (list: Quest[]) => list.filter((q) => st.special[q.id] >= q.goal).length;

  return (
    <div className="grid gap-6">
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="grid gap-6">
          <Box title="🎄 크리스마스-일일" right={`오늘 ${st.daily.length} / ${XMAS_DAILY.length} · 오전 3시 초기화`}>
            <ul className="grid gap-1 px-2 pb-3">
              {XMAS_DAILY.map((q) => (
                <QuestRow key={q.id} q={q} done={st.daily.includes(q.id)} onDone={(v) => setDaily(q.id, v)} />
              ))}
            </ul>
            <Note>체크는 매일 오전 3시에 자동으로 풀립니다 (공식 위키의 일일 의뢰 초기화 시각. 이벤트 의뢰도 같은지는 위키에 없습니다).</Note>
          </Box>

          <Box title="⭐ 필수 획득" right={`획득 ${doneCount(XMAS_MUST)} / ${XMAS_MUST.length}`}>
            <ul className="grid gap-1 px-2 pb-3">
              {XMAS_MUST.map((q) => (
                <QuestRow key={q.id} q={q} done={st.special[q.id] >= q.goal} onDone={(v) => setSpecial(q, v ? q.goal : 0)} />
              ))}
            </ul>
            <Note>보급품·뱃지 이름은 위키 명칭을 추정으로 연결한 것입니다. 이 체크는 초기화되지 않습니다.</Note>
          </Box>
        </div>

        <Box title="🎁 크리스마스-특별" right={`완료 ${doneCount(XMAS_SPECIAL)} / ${XMAS_SPECIAL.length} · 초기화 없음`}>
          <ul className="grid gap-1 px-2 pb-3">
            {XMAS_SPECIAL.map((q) => {
              const n = st.special[q.id];
              return (
                <QuestRow key={q.id} q={q} done={n >= q.goal} onDone={(v) => setSpecial(q, v ? q.goal : 0)}>
                  <div className="flex items-center gap-1.5 font-mono text-sm tabular-nums">
                    <NumberInput label={`${q.name} 진행 횟수`} className="w-16" value={n} onChange={(v) => setSpecial(q, v ?? 0)} />
                    <span className="w-9 text-muted">/ {q.goal}</span>
                    <button type="button" aria-label={`${q.name} 1회 추가`} disabled={n >= q.goal} onClick={() => setSpecial(q, n + 1)}
                      className="rounded-lg border border-line px-2 py-1 text-xs font-bold text-muted hover:text-fg disabled:opacity-40">+1</button>
                  </div>
                </QuestRow>
              );
            })}
          </ul>
          <Note>할 때마다 +1을 누르거나 게임에 보이는 숫자를 넣으세요. 체크하면 바로 완료, 체크를 풀면 0으로 돌아갑니다. 일일 체크와는 따로 셉니다.</Note>
        </Box>
      </div>

      <Box title="이벤트 6가지" right={XMAS_PERIOD}>
        <ol className="grid gap-3 px-4 pb-4 md:grid-cols-2 xl:grid-cols-3">
          {XMAS_EVENTS.map((e, i) => (
            <li key={e.name} className="rounded-xl border border-line p-3.5 text-xs leading-relaxed">
              <h3 className="text-sm font-bold">{i + 1}. {e.name}</h3>
              <p className="mt-1 text-muted">{e.how}</p>
              <p className="mt-1.5"><Label tone="success">보상</Label> {e.reward}</p>
            </li>
          ))}
        </ol>
        <Note>참여 방법과 수량은 카페 공지 요약 기준이며 원문과 대조하지 못했습니다. 게임 화면과 다르면 게임이 맞습니다.</Note>
      </Box>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Box title="이벤트 한정 아이템">
          <Table head={["종류", "아이템"]}>
            {XMAS_REWARDS.map(([kind, items]) => (
              <tr key={kind}><td className="font-semibold whitespace-nowrap">{kind}</td><td className="font-sans!">{items}</td></tr>
            ))}
          </Table>
          <Note>
            출처: <a className="font-semibold underline" href="https://wiki.ddingtycoon.kr/ko" target="_blank" rel="noreferrer">띵타이쿤 온라인 공식 위키</a> (2026.12.16 확인).
            어떤 이벤트에서 주는지는 위키에 없습니다. 하이퍼샵 크리스마스 치장은 12월 16일 15시 ~ 30일 9시에만 판매합니다.
          </Note>
        </Box>

        <Box title="크리스마스 이벤트 상자 확률" right="공식 위키">
          <div className="max-h-96 overflow-y-auto">
            <Table head={["아이템", "거래", "확률"]}>
              {XMAS_BOX.map(([name, pct, trade]) => (
                <tr key={name}><td>{name}</td><td>{trade ? "가능" : "불가"}</td><td>{pct}%</td></tr>
              ))}
            </Table>
          </div>
          <Note>위키 표에 상자 이름이 빠져 있어, 게임에서 어떤 상자인지는 확인이 필요합니다.</Note>
        </Box>
      </div>
    </div>
  );
}
