// 고정값: docs/cooking-data.md (띵타이쿤 공식 위키, 2026-12-01 확인). 커먼 요리는 제외.

export type CropId = "tomato" | "onion" | "garlic";

// avgDrop: 마을 경작지 수확 1회 평균 드롭 (위키 범위의 중간값: 토마토 1~3, 양파 1~2, 마늘 1~4)
export const CROPS: { id: CropId; name: string; avgDrop: number }[] = [
  { id: "tomato", name: "토마토", avgDrop: 2 },
  { id: "onion", name: "양파", avgDrop: 1.5 },
  { id: "garlic", name: "마늘", avgDrop: 2.5 },
];

export const CROPS_PER_BASE = 8;
export const STACK = 64;

export const INGREDIENT_GROUPS: { name: string; items: string[] }[] = [
  {
    name: "묶음·과일",
    items: ["당근 묶음", "감자 묶음", "비트 묶음", "호박 묶음", "수박 묶음", "달콤한 열매 묶음", "설탕 큐브", "파인애플", "코코넛"],
  },
  {
    name: "가공 식재료",
    items: ["치즈 조각", "밀가루 반죽", "버터 조각", "요리용 소금", "요리용 우유", "오일"],
  },
  {
    name: "고기",
    items: [
      "스테이크", "익힌 소 등심", "익힌 소 갈비살",
      "익힌 돼지고기", "익힌 돼지 삼겹살", "익힌 돼지 앞다리살",
      "익힌 닭고기", "익힌 닭 다리살", "익힌 닭 가슴살",
      "익힌 양고기", "익힌 양 갈비살", "익힌 양 다리살",
    ],
  },
];
export const INGREDIENTS = INGREDIENT_GROUPS.flatMap((g) => g.items);

// NPC 밀키 판매가(개당 3·4 G)를 64개 가격으로 기본값에 사용
export const NPC_ASK: Record<string, number> = { "요리용 우유": 192, 오일: 256 };

export type Dish = {
  name: string;
  tier: string;
  goldenTier: string;
  min: number; // 황금 요리 최저 판매가
  max: number; // 황금 요리 최고 판매가
  bulk: number; // 일반 요리 N개 + 금 가루 1개 → 황금 요리 N개
  bases: Partial<Record<CropId, number>>;
  items: Record<string, number>;
};

const NORMAL = { tier: "노멀", goldenTier: "에픽", bulk: 13 };
const RARE = { tier: "레어", goldenTier: "전설", bulk: 10 };
const EPIC = { tier: "에픽", goldenTier: "신화", bulk: 10 };

export const DISHES: Dish[] = [
  { name: "삼겹살 토마토 찌개", ...NORMAL, min: 678, max: 2263, bases: { tomato: 2 },
    items: { "비트 묶음": 1, "요리용 소금": 1, "익힌 돼지고기": 1, "익힌 돼지 삼겹살": 1 } },
  { name: "삼색 아이스크림", ...NORMAL, min: 1006, max: 3354, bases: { onion: 2 },
    items: { "수박 묶음": 1, 코코넛: 1, "설탕 큐브": 1, "요리용 우유": 1 } },
  { name: "마늘 양갈비 핫도그", ...NORMAL, min: 569, max: 1901, bases: { garlic: 2 },
    items: { "감자 묶음": 1, 오일: 1, "익힌 양고기": 1, "익힌 양 갈비살": 1 } },
  { name: "달콤 시리얼", ...NORMAL, min: 858, max: 2862, bases: { tomato: 2 },
    items: { "달콤한 열매 묶음": 1, 파인애플: 1, "밀가루 반죽": 1, 오일: 1 } },
  { name: "로스트 치킨 파이", ...NORMAL, min: 710, max: 2369, bases: { garlic: 2 },
    items: { "당근 묶음": 1, "버터 조각": 1, "익힌 닭고기": 1, "익힌 닭 다리살": 1 } },
  { name: "스윗 치킨 햄버거", ...RARE, min: 1077, max: 3590, bases: { tomato: 1, onion: 1 },
    items: { "비트 묶음": 1, "달콤한 열매 묶음": 1, "익힌 닭 가슴살": 1, "익힌 닭 다리살": 1 } },
  { name: "토마토 파인애플 피자", ...RARE, min: 1023, max: 3415, bases: { tomato: 2, garlic: 1 },
    items: { 파인애플: 1, "치즈 조각": 1, 스테이크: 1, "익힌 소 등심": 1 } },
  { name: "양파 수프", ...RARE, min: 1264, max: 4215, bases: { onion: 2, garlic: 1 },
    items: { "감자 묶음": 1, 코코넛: 1, "버터 조각": 1, "익힌 돼지 앞다리살": 1 } },
  { name: "허브 삼겹살 찜", ...RARE, min: 992, max: 3310, bases: { garlic: 2, onion: 1 },
    items: { "호박 묶음": 1, "감자 묶음": 1, "익힌 돼지고기": 1, "익힌 돼지 삼겹살": 1 } },
  { name: "토마토 라자냐", ...EPIC, min: 1391, max: 4636, bases: { tomato: 1, onion: 1, garlic: 1 },
    items: { "당근 묶음": 1, "호박 묶음": 1, "밀가루 반죽": 1, "익힌 양 다리살": 1 } },
  { name: "딥 크림 빠네", ...EPIC, min: 1278, max: 4259, bases: { tomato: 1, onion: 1, garlic: 1 },
    items: { "수박 묶음": 1, "감자 묶음": 1, "치즈 조각": 1, "요리용 우유": 1 } },
  { name: "트리플 소갈비 꼬치", ...EPIC, min: 1433, max: 4781, bases: { tomato: 1, onion: 1, garlic: 1 },
    items: { "당근 묶음": 1, "비트 묶음": 1, "설탕 큐브": 1, "익힌 소 갈비살": 1 } },
];

// 식용 금 가루: 금 가루 1개 → 10개, 식용 금 가루 1개 + 일반 요리 1개 → 황금 요리 1개
export const EDIBLE_PER_GOLD = 10;

// 재배 전문가 스킬. 배열 인덱스 = 레벨 (0 = 미습득)
// sp·gold[i] = 레벨 i+1로 올리는 비용 (스킬 포인트, G). 어빌리티 스톤은 스킬 포인트 × 2
export const SKILLS = {
  money: { name: "돈 좀 벌어볼까?", pct: [0, 1, 2, 3, 4, 5, 6, 10, 15, 30, 50],
    sp: [1, 3, 7, 15, 30, 50, 60, 70, 80, 100], gold: [10e3, 30e3, 50e3, 300e3, 1e6, 2e6, 3e6, 5e6, 10e6, 15e6] },
  pot: { name: "한 솥 가득", pct: [0, 1, 2, 3, 4, 7], sp: [1, 15, 50, 70, 100], gold: [5e3, 150e3, 1e6, 10e6, 15e6] },
  fireHoe: { name: "불붙은 괭이", pct: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 15], n: [0, 1, 1, 2, 2, 2, 3, 3, 5, 5, 7],
    sp: [1, 3, 7, 10, 20, 35, 70, 100, 120, 150], gold: [10e3, 30e3, 50e3, 300e3, 700e3, 1e6, 2e6, 3e6, 5e6, 7e6] },
  gift: { name: "자연이 주는 선물", pct: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], n: [0, 1, 1, 1, 1, 2, 2, 3, 4, 5, 8],
    sp: [1, 2, 5, 8, 15, 25, 40, 50, 60, 100], gold: [5e3, 10e3, 30e3, 50e3, 100e3, 250e3, 700e3, 1.5e6, 3e6, 7e6] },
  harvest: { name: "오늘도 풍년이다!", pct: [0, 1, 2, 3, 4, 5, 7, 10], n: [0, 1, 1, 1, 1, 2, 2, 3],
    sp: [1, 3, 7, 15, 40, 100, 150], gold: [5e3, 10e3, 25e3, 75e3, 500e3, 5e6, 7e6] },
  // 수확 1번마다 확률로 세레니티 씨앗 1개 (개수는 사용자 확인, 2026-12-10). LV8~10은 패치로 9/12/15%
  seedBack: { name: "씨앗은 덤이야", pct: [0, 1, 2, 3, 4, 5, 6, 7, 9, 12, 15], n: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    sp: [1, 2, 5, 8, 15, 25, 40, 80, 100, 150], gold: [5e3, 15e3, 30e3, 50e3, 100e3, 250e3, 1e6, 3e6, 5e6, 7e6] },
  giant: { name: "왕 크니까 왕 좋아", pct: [0.02, 0.5, 1, 3, 5], sp: [1, 5, 20, 50], gold: [5e3, 50e3, 700e3, 5e6] }, // LV0 = 기본 등장 확률
} as const;
export const ABILITY_STONES_PER_SP = 2;
export type SkillId = keyof typeof SKILLS;

export const GIANT_MULTIPLIER = 7;
export const STAMINA_PER_GATHER = 5;

// 세이지 괭이 강화 1~15강 (인덱스 0 = 1강)
export const HOE = {
  seedDrop: [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 7, 8, 9, 13], // 15강 13개 (위키 2026-12-08 확인)
  goldPct: [1, 1, 2, 2, 3, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15],
};

// 도구 강화 (로니). 인덱스 0 = 1강으로 올릴 때. 위키 '도구 강화' 2026-12-08 확인
export const HOE_ENHANCE = {
  low: [1, 2, 2, 3, 3, 4, 4, 6, 6, 8, 8, 8, 10, 10, 10], // 하급 라이프스톤
  mid: [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 6, 6, 6],
  high: [0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5],
  gold: [5e3, 25e3, 50e3, 100e3, 130e3, 150e3, 170e3, 300e3, 350e3, 500e3, 700e3, 1e6, 1.3e6, 1.5e6, 2e6],
  ruby: [0, 0, 0, 0, 0, 0, 5, 5, 5, 10, 10, 10, 30, 30, 30],
  pct: [100, 100, 80, 80, 70, 50, 40, 30, 20, 10, 5, 3, 2, 1, 1],
};

// 도구 각인 (픽스). 위키 '도구 각인'·'각인 세부 정보' 2026-12-08 확인
export const ENGRAVE_STONES = {
  rough: { name: "투박한 각인석", pct: 10, ruby: 3 },
  neat: { name: "단정한 각인석", pct: 20, ruby: 5 },
  fine: { name: "정교한 각인석", pct: 30, ruby: 7 },
} as const;
export type EngraveStoneId = keyof typeof ENGRAVE_STONES;
export const ENGRAVE_GOLD: Record<string, Record<EngraveStoneId, number>> = {
  Normal: { fine: 100e3, neat: 65e3, rough: 32e3 },
  Rare: { fine: 300e3, neat: 200e3, rough: 100e3 },
  Epic: { fine: 700e3, neat: 460e3, rough: 230e3 },
  Legendary: { fine: 1.5e6, neat: 1e6, rough: 500e3 },
  Mythic: { fine: 3e6, neat: 2e6, rough: 1e6 },
};
export const CONTRACTS_PER_ENGRAVE_LEVEL = 5; // 번영의 영혼 계약서: 레벨 × 5장

// 세이지 괭이 각인 중 씨앗·금 가루 기대값에 영향이 있는 것. 인덱스 = 각인 레벨
// minHoe[i] = 레벨 i+1에 필요한 최소 괭이 강화
export const ENGRAVES = {
  seedLuck: { name: "씨앗 행운", grade: "Legendary", pct: [0, 25, 50, 75, 100], seeds: 2, minHoe: [5, 7, 9, 11] },
  cropBox: { name: "작물 상자", grade: "Legendary", pct: [0, 1, 2, 3, 4, 5], seeds: 25.5, minHoe: [7, 7, 9, 9, 11] }, // 씨앗 1~50개
  roulette: { name: "농부 룰렛", grade: "Rare", pct: [0, 1, 2, 3, 4, 5], seeds: 0.9 * 3.5 * 6 + 0.1 * 3.5 * 12, minHoe: [5, 5, 7, 7, 9] }, // 눈 x6, 골드 주사위(10%) x12
  goldFind: { name: "금 가루 탐색", grade: "Mythic", pct: [0, 1, 2, 3, 5], minHoe: [7, 9, 11, 13] },
} as const;
export type EngraveId = keyof typeof ENGRAVES;

// 요리 시세 변동일 (매월, 오전 3시)
export const PRICE_CHANGE_DAYS = [1, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30];
