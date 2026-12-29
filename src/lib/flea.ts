/** 플리마켓 판매 수수료: 거래마다 판매 가격의 5%를 떼고 금고에 들어온다 */
export const FLEA_FEE = 0.05;
/** 수수료를 떼고도 net 이상 받으려면 올려야 하는 가격 (1 G 단위 올림, 1e-6은 소수 오차로 1 G 더 올라가지 않게) */
export const withFee = (net: number) => Math.ceil(net / (1 - FLEA_FEE) - 1e-6);

/** size: 1회 거래 개수(64·96), price: 1회 거래 가격(G), stock: 총 재고(개) */
export type FleaItem = { name: string; size: number; price: number | null; stock: number };

export const defaultFleaItems = (): FleaItem[] => [{ name: "", size: 64, price: null, stock: 0 }];

/** 총 재고를 1회 거래 개수씩 전부 팔았을 때. 한 번에 다 못 채우는 나머지는 팔리지 않는 것으로 본다 */
export function fleaSale({ size, price, stock }: FleaItem) {
  const trades = size > 0 ? Math.floor(stock / size) : 0;
  const gross = trades * (price ?? 0);
  return { trades, left: stock - trades * size, gross, fee: gross * FLEA_FEE, net: gross * (1 - FLEA_FEE) };
}

/** localStorage에서 읽은 값을 안전한 목록으로 바꾼다 */
export function normalizeFleaItems(raw: unknown): FleaItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return defaultFleaItems();
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  return raw.map((r) => ({
    name: typeof r?.name === "string" ? r.name : "",
    size: num(r?.size) || 64,
    price: num(r?.price),
    stock: Math.floor(num(r?.stock) ?? 0),
  }));
}
