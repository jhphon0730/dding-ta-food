import { useState, type CSSProperties, type ReactNode } from "react";
import { CROPS, DISHES } from "@/lib/data";

export const fmt = (n: number) => (Math.round(n) || 0).toLocaleString("ko-KR"); // || 0: -0 표시 방지

/** 64개 단위 표기: 1,000 → "15셋 40개" */
export function stacks(n: number) {
  const r = Math.ceil(n);
  const s = Math.floor(r / 64);
  const rest = r % 64;
  if (s === 0) return `${rest}개`;
  return rest === 0 ? `${s}셋` : `${s}셋 ${rest}개`;
}

/** 요리·재료 이름 → public/img 이미지 (게임 리소스, 띵타운에서 받음). 없으면 이름 첫 글자를 보여 준다 */
export const ITEM_IMAGES: Record<string, string> = Object.fromEntries(Object.entries({
  "삼겹살 토마토 찌개": "cook_item/tomato_soup_pot.png", "삼색 아이스크림": "cook_item/multi_ice_cream2.png",
  "마늘 양갈비 핫도그": "cook_item/mayonaisse_hotdog.png", "달콤 시리얼": "cook_item/cornflakes.png",
  "로스트 치킨 파이": "cook_item/apple_pie.png", "스윗 치킨 햄버거": "cook_item/hamburger_food.png",
  "토마토 파인애플 피자": "cook_item/meat_pizza_slice.png", "양파 수프": "cook_item/curry_soup.png",
  "허브 삼겹살 찜": "cook_item/chili_pot.png", "토마토 라자냐": "cook_item/tomato_lasagne.png",
  "딥 크림 빠네": "cook_item/filled_kaiser.png", "트리플 소갈비 꼬치": "cook_item/cook_shashlik.png",
  "금 가루": "cook_item/golden_dust.png",
  "당근 묶음": "ingredient/carrot_bundle.png", "감자 묶음": "ingredient/potato_bundle.png",
  "비트 묶음": "ingredient/beetroot_bundle.png", "호박 묶음": "ingredient/pumpkin_bundle.png",
  "수박 묶음": "ingredient/melon_bundle.png", "달콤한 열매 묶음": "ingredient/sweet_berries_bundle.png",
  "설탕 큐브": "ingredient/sugar_cube.png", "파인애플": "ingredient/pineapple.png", "코코넛": "ingredient/coconut.png",
  "치즈 조각": "ingredient/cheese_slice.png", "밀가루 반죽": "ingredient/white_cheesecake.png",
  "버터 조각": "ingredient/butter.png", "요리용 소금": "ingredient/salt.png",
  "요리용 우유": "ingredient/milk.png", "오일": "ingredient/lemon_olive_oil.png",
  "스테이크": "cooked_meat/steak.webp", "익힌 소 등심": "cooked_meat/cooked_cow_loin.webp",
  "익힌 소 갈비살": "cooked_meat/cooked_cow_rib.webp", "익힌 돼지고기": "cooked_meat/cooked_porkchop.webp",
  "익힌 돼지 삼겹살": "cooked_meat/cooked_pork_belly.webp", "익힌 돼지 앞다리살": "cooked_meat/cooked_pork_picnic.webp",
  "익힌 닭고기": "cooked_meat/cooked_chicken.webp", "익힌 닭 다리살": "cooked_meat/cooked_chicken_leg.webp",
  "익힌 닭 가슴살": "cooked_meat/cooked_chicken_chest.webp", "익힌 양고기": "cooked_meat/cooked_sheep.webp",
  "익힌 양 갈비살": "cooked_meat/cooked_french_rack.webp", "익힌 양 다리살": "cooked_meat/cooked_sheep_cube_meat.webp",
  "토마토 베이스": "ingredient/tomato_base.png", "양파 베이스": "ingredient/onion_base.png", "마늘 베이스": "ingredient/garlic_base.png",
}).map(([k, v]) => [k, `/img/${v}`]));

/** 기본 요리 등급별 색 (띵타운과 같은 노멀=초록, 레어=파랑, 에픽=보라) */
export const TIER_STYLE: Record<string, { text: string; tile: string }> = {
  노멀: { text: "text-emerald-600", tile: "border-emerald-500/30 bg-emerald-500/[0.08]" },
  레어: { text: "text-sky-600", tile: "border-sky-500/30 bg-sky-500/[0.08]" },
  에픽: { text: "text-violet-600", tile: "border-violet-500/30 bg-violet-500/[0.08]" },
};

export function ItemIcon({ name, tile = "border-line bg-white", size = "size-9" }: { name: string; tile?: string; size?: string }) {
  const src = ITEM_IMAGES[name];
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-xl border ${tile} ${size}`}>
      {src
        // eslint-disable-next-line @next/next/no-img-element -- 작은 픽셀 아이콘이라 next/image 최적화가 필요 없음
        ? <img src={src} alt="" className="size-[75%] object-contain [image-rendering:pixelated]" />
        : <span className="text-sm font-bold text-muted">{name[0]}</span>}
    </span>
  );
}

/** 요리 아이콘. 마우스를 올리거나 포커스하면 레시피 재료가 뜬다 */
export function DishIcon({ name, tier, size }: { name: string; tier: string; size?: string }) {
  const [at, setAt] = useState<CSSProperties | null>(null);
  const dish = DISHES.find((d) => d.name === name);
  const rows = dish
    ? [...CROPS.filter((c) => dish.bases[c.id]).map((c) => [`${c.name} 베이스`, dish.bases[c.id]!] as const), ...Object.entries(dish.items)]
    : [];
  // 표(overflow-x-auto) 안에서도 잘리지 않게 화면 기준(fixed)으로 띄운다. 아래 공간이 모자라면 위로
  const show = (e: { currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, innerWidth - 248));
    setAt(r.bottom + 300 > innerHeight ? { left, bottom: innerHeight - r.top + 6 } : { left, top: r.bottom + 6 });
  };
  const hide = () => setAt(null);
  return (
    <span tabIndex={0} aria-label={`${name} 재료`} className="inline-flex rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
      onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      <ItemIcon name={name} tile={TIER_STYLE[tier]?.tile} size={size} />
      {at && dish && (
        <span role="tooltip" style={at} className="fixed z-40 w-60 rounded-xl border border-line bg-white p-3 text-left text-xs font-normal text-fg shadow-xl">
          <span className="mb-2 block font-bold">{name} 재료</span>
          {rows.map(([n, q]) => (
            <span key={n} className="flex items-center gap-2 py-0.5">
              <ItemIcon name={n} size="size-7" />
              <span className="flex-1">{n}</span>
              <span className="font-mono font-bold">×{q}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

export function Box({ title, right, info, children, className = "" }: {
  title?: ReactNode; right?: ReactNode; info?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-line bg-card ${className}`}>
      {title && (
        <header className="flex items-center justify-between gap-2 px-5 pt-4 pb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-bold">{title}</h2>
            {info && <InfoTip>{info}</InfoTip>}
          </div>
          {right && <div className="text-xs text-muted">{right}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** 마우스를 올리거나 키보드로 포커스하면 계산 방식 설명이 뜨는 작은 버튼 */
export function InfoTip({ children, align = "left" }: { children: ReactNode; align?: "left" | "right" }) {
  return (
    <div className="group relative inline-flex shrink-0">
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded-full whitespace-nowrap border border-line bg-white px-2 py-0.5 text-[11px] font-semibold text-muted transition-colors hover:border-emerald-500/40 hover:text-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
      >
        <span aria-hidden className="grid size-3.5 place-items-center rounded-full bg-slate-400 text-[9px] font-bold text-white group-hover:bg-emerald-500">?</span>
        계산 방식
      </button>
      {/* pt-2: 버튼과 설명 사이를 비워 두지 않아야 마우스를 옮겨도 닫히지 않음 */}
      <div
        className={`invisible absolute top-full z-30 w-[22rem] max-w-[calc(100vw-2rem)] pt-2 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${
          align === "right" ? "right-0" : "left-0"
        }`}
      >
        <div role="tooltip" className="rounded-xl border border-line bg-white p-3.5 text-xs leading-relaxed font-normal text-fg shadow-xl">
          {children}
        </div>
      </div>
    </div>
  );
}

/** 툴팁 안의 번호 목록 */
export function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="list-decimal space-y-1.5 pl-4 marker:font-bold marker:text-emerald-600">
      {items.map((it, i) => <li key={i}>{it}</li>)}
    </ol>
  );
}

export function Counter({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-neutral px-1.5 font-mono text-[11px] tabular-nums">{children}</span>;
}

export function Label({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "accent" | "success" | "attention" }) {
  const tones = {
    default: "bg-neutral text-muted",
    accent: "bg-accent-subtle text-accent",
    success: "bg-success-subtle text-success",
    attention: "bg-attention-subtle text-attention",
  };
  return <span className={`inline-block rounded-full px-2 text-[11px] leading-5 font-bold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

const inputCls =
  "rounded-lg border border-line bg-field px-2.5 py-1.5 font-mono tabular-nums transition-colors " +
  "hover:border-slate-300 focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/20";

/** 빈칸이면 null */
export function NumberInput({ value, onChange, placeholder, className = "w-24", min = 0, step, label }: {
  value: number | null; onChange: (v: number | null) => void; placeholder?: string;
  className?: string; min?: number; step?: number; label: string;
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      aria-label={label}
      className={`${inputCls} text-right placeholder:text-slate-400 ${className}`}
      value={value ?? ""}
      min={min}
      step={step}
      placeholder={placeholder}
      onChange={(e) => {
        const t = e.target.value;
        if (t === "") return onChange(null);
        const n = Number(t);
        if (Number.isFinite(n)) onChange(Math.max(min, n));
      }}
    />
  );
}

/** 큰 상자 1개 = 54칸 × 64개 */
export const BOX = 54 * 64;

/** 개수를 셋(64개)과 낱개로 나눠 입력. 낱개에 64 이상을 넣으면 셋으로 올라간다. box면 큰 상자 칸도 둔다 */
export function StackInput({ value, onChange, label, box = false }: { value: number; onChange: (v: number) => void; label: string; box?: boolean }) {
  const n = Math.max(0, Math.floor(value));
  const boxed = box ? n - (n % BOX) : 0; // 상자에 든 개수
  const sets = Math.floor((n - boxed) / 64);
  const rest = n % 64;
  return (
    <div className="flex items-center gap-1 text-[11px] font-semibold text-muted">
      {box && <>
        <NumberInput label={`${label} 상자`} className="w-full min-w-0" value={boxed / BOX} onChange={(v) => onChange(Math.floor(v ?? 0) * BOX + n - boxed)} />
        <span>상자</span>
      </>}
      <NumberInput label={`${label} 셋`} className="w-full min-w-0" value={sets} onChange={(v) => onChange(boxed + Math.floor(v ?? 0) * 64 + rest)} />
      <span>셋</span>
      <NumberInput label={`${label} 낱개`} className="w-full min-w-0" value={rest} onChange={(v) => onChange(boxed + sets * 64 + Math.floor(v ?? 0))} />
      <span>개</span>
    </div>
  );
}

export function Select({ value, onChange, options, label }: {
  value: number; onChange: (v: number) => void; options: { value: number; label: string }[]; label: string;
}) {
  return (
    <select aria-label={label} className={`${inputCls} pr-7 font-sans`} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

/** 두세 개 중 하나를 고르는 버튼 묶음 */
export function Segmented<T extends string | boolean>({ value, onChange, options, label, className = "" }: {
  value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; label: string; className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid rounded-xl bg-slate-900/[0.05] p-0.5 text-xs font-semibold ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map(([v, text]) => (
        <button
          key={text}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`rounded-[10px] py-1 transition-colors ${value === v ? "bg-white text-fg shadow-sm" : "text-muted hover:text-fg"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, children }: {
  checked: boolean; onChange: (v: boolean) => void; label?: string; children?: ReactNode;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2">
      <input type="checkbox" aria-label={label} className="size-4 accent-[var(--accent)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

export function Table({ head, children, foot }: { head: ReactNode[]; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="overflow-x-auto px-2 pb-2">
      <table className="w-full border-separate border-spacing-0">
        <thead>
          <tr className="text-left text-[11px] text-muted">
            {head.map((h, i) => <th key={i} className={`px-3 py-2 font-semibold whitespace-nowrap ${i > 0 ? "text-right" : ""}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody className="[&>tr]:transition-colors [&>tr:hover]:bg-subtle [&_td]:px-3 [&_td]:py-2 [&_td:first-child]:rounded-l-lg [&_td:last-child]:rounded-r-lg [&_td+td]:text-right [&_td+td]:font-mono [&_td]:tabular-nums">
          {children}
        </tbody>
        {foot && (
          <tfoot className="font-bold [&_td]:border-t [&_td]:border-line [&_td]:px-3 [&_td]:py-2.5 [&_td+td]:text-right [&_td+td]:font-mono [&_td]:tabular-nums">
            {foot}
          </tfoot>
        )}
      </table>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-muted">{children}</p>;
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="mx-4 mb-4 rounded-xl bg-subtle px-3 py-2 text-xs leading-relaxed text-muted">{children}</p>;
}
