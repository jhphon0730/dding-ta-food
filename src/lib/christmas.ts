// 2026 크리스마스 이벤트. 의뢰 목록은 사용자가 게임에서 옮긴 것, 보상·확률은 공식 위키,
// 이벤트 참여 방법은 사용자가 카페 공지를 요약한 것 (docs/old/christmas-event.md)

/** unit: 목표 단위 (기본 회) */
export type Quest = { id: string; name: string; goal: number; unit?: string; how: string };

export const XMAS_PERIOD = "2026년 12월 16일 ~ 12월 30일";

// 일일·특별·이벤트 정리에 같이 쓰는 방법 설명
const WORK = "하루 2시간 이상 접속 + 마인리스트 추천을 하면 출근 도장";
const SEND = "주문서 확인 → 야생 재료로 우체국 선물 제작 시설에서 선물 제작 → 지정 포장지로 포장 → 납품. 포장지는 낚시·채광·농사 등 야생 활동 중 확률 획득";
const CLAW = "산타의 인형 뽑기 기계에 코인 사용. 코인은 접속 시간(또는 후원)으로 획득";
const YETI = "세레니티에서 눈송이 발견 → 화이트 캔디를 들고 우클릭해 예티 소환 → 처치";

export const XMAS_DAILY: Quest[] = [
  { id: "login", name: "서버 접속하기", goal: 1, how: "띵타이쿤 온라인에 접속" },
  { id: "vote", name: "마인리스트 추천하기", goal: 1, how: "/추천 으로 링크 확인 → 마인리스트에서 추천 (하루 1번, 같은 아이피는 1명만). 추천 보상은 /우편함" },
  { id: "gather", name: "채집물 채집하기", goal: 30, unit: "개", how: "세레니티 안의 채집물 30개 채집. 세레니티 자원은 매일 02시·14시에 다시 생김" },
  { id: "ocean", name: "오션오더 성공하기", goal: 1, how: "야생 낚시 중 30% 확률로 도착 → 300초 안에 요구한 물고기를 모두 낚기. 도중에 채널을 옮기면 실패" },
  { id: "craft", name: "아이템 제작하기", goal: 10, unit: "개", how: "세레니티 제작 시설에서 아이템 10개 제작" },
  { id: "online", name: "접속 시간 달성하기", goal: 8, unit: "시간", how: "하루 8시간 접속. 접속 시간은 오전 3시가 아니라 자정에 초기화됨. /접속시간 으로 확인" },
  { id: "post-work", name: "산타 우체국 출근하기", goal: 1, how: WORK },
  { id: "claw", name: "인형 뽑기 진행하기", goal: 1, how: CLAW },
  { id: "yeti", name: "미니 예티 사냥하기", goal: 1, how: YETI },
  { id: "post-send", name: "우체국 선물 발송하기", goal: 3, how: SEND },
];

export const XMAS_SPECIAL: Quest[] = [
  { id: "daily-quest", name: "일일 의뢰 성공하기", goal: 10, how: "/의뢰 → D 아이콘에서 확인한 뒤 진행 (열어서 확인해야 카운트 시작)" },
  { id: "drink", name: "스태미나 드링크 사용하기", goal: 5, how: "종류와 상관없이 하루 최대 5번. 스태미나를 어느 정도 쓴 뒤에만 마실 수 있음" },
  { id: "chest", name: "보물 상자 오픈하기", goal: 10, how: "아일랜드의 보물상자를 등급에 맞는 열쇠로 우클릭. 등급 상관없음" },
  { id: "ocean", name: "오션오더 성공하기", goal: 10, how: "야생 낚시 중 30% 확률로 도착, 300초 안에 완료. 하루 최대 10회 참여" },
  { id: "golem", name: "광석 골렘 발견하기", goal: 10, how: "야생에서 광석을 캘 때 0.5% 확률로 등장, 한 번 나오면 쿨타임 5분. 섬세한 손길 도구로 캐면 안 나옴. /광석골렘 으로 쿨타임 확인" },
  { id: "contest", name: "낚시 대회 참가하기", goal: 10, how: "파라다이스에서 매일 오전 10시·오후 10시. 둘 다 참가해도 하루 2번이라 최소 5일 걸림" },
  { id: "enchant", name: "특수 강화 시도하기", goal: 30, how: "강철 채석장 두리 → 장비 강화하기에서 도구에 특수 인챈트북 부여. 신화 특수 인챈트는 장비가 파괴될 수 있음 (야생 장비 파괴 방지권으로 방지)" },
  { id: "invest", name: "마을 투자하기", goal: 1, how: "/마을 투자 → 한 번에 3,000,000 G. 투자한 돈은 다시 뺄 수 없음" },
  { id: "giftbox", name: "선물 상자 수색하기", goal: 20, how: "세레니티 곳곳에 숨은 선물 찾기 (전체 50개)" },
  { id: "post-work", name: "산타 우체국 출근하기", goal: 5, how: `${WORK}. 이벤트 보상을 다 받으려면 10일 필요` },
  { id: "post-send", name: "우체국 선물 발송하기", goal: 20, how: SEND },
  { id: "claw", name: "인형 뽑기 진행하기", goal: 10, how: CLAW },
  { id: "yeti", name: "미니 예티 사냥하기", goal: 10, how: YETI },
];

/** 사용자가 정한 필수 획득 목표. 이름은 위키 명칭으로 추정해 연결한 것, 확률은 기타 아이템 확률 문서 */
export const XMAS_MUST: Quest[] = [
  { id: "must-pet", name: "펫 뽑기권", goal: 1, how: "겨울 친구들 자석 펫 보급품: 산타 곰돌이(자석 5칸) 1%, 트리 토끼(자석 3칸) 2%, 눈사람 신사·산타 오리·선물 부엉이 각 5%" },
  { id: "must-badge", name: "뱃지 획득권", goal: 1, how: "겨울 밤의 코코아: 비행 속도 +1, 계단 +1, 민첩성 +1" },
  { id: "must-dragon", name: "엔더 드래곤 라이딩 뽑기권", goal: 1, how: "엔더 드래곤 라이딩 보급품: 비행, 17.3 m/s. 크리스마스 엔더 드래곤 스킨은 외형만 바꾸고 라이딩은 따로 필요" },
];

export const XMAS_EVENTS: { name: string; how: string; reward: string }[] = [
  { name: "산타 우체국 출근 도장", how: `${WORK}. 15일 중 10일이면 완료. 마지막 날 종료 시각을 모르니 늦어도 12월 20일에는 시작`, reward: "10일 출석 시 모든 보상" },
  { name: "우당탕탕 크리스마스 우체국", how: SEND, reward: "아직 모름" },
  { name: "크리스마스 트리를 꾸며줘", how: "티켓으로 장식을 뽑아 산타 우체국 트리 꾸미기. 티켓은 미션 완료 또는 상점 구매(돈·루비)", reward: "장식 8개, 1개 달 때마다 지급" },
  { name: "띵타이쿤 선물 수색 작전", how: "세레니티 곳곳의 선물 50개 찾기", reward: "찾은 선물을 아이템으로 교환" },
  { name: "산타의 인형 뽑기 기계", how: CLAW, reward: "치장, 도구 스킨, 갑옷 스킨(미확인)" },
  { name: "선물 도둑 예티를 잡아라", how: YETI, reward: "잃어버린 선물상자 (1인당 최대 20개)" },
];

/** 위키에 "2026 크리스마스 이벤트"로 얻는다고 적힌 보상. 어떤 의뢰·상점에서 주는지는 위키에 없음 */
export const XMAS_REWARDS: [string, string][] = [
  ["치장", "엘프 직원 모자"],
  ["의자", "성탄절 회전목마 (4인), 겨울 난로 흔들 의자 (1인, 하이퍼샵 추가 보상)"],
  ["뱃지", "겨울 밤의 코코아"],
  ["엠블럼", "진저브레드, 고요한 밤, SWEET, 종소리, MERRY, 새하얀 친구"],
  ["칭호", "새하얀 계절, 겨울잠zZ, 산타할아버지, 눈싸움 챔피언, X-MAS, 루돌프, 화이트크리스마스"],
  ["닉네임 색상", "라임파스텔, 핑크베리, 민트오션"],
  ["프로필 카드·프레임", "선물 상자, 스노우볼"],
  ["라벨", "크리스마스 캔디 케인·엘프·산타·눈사람·양말·트리·리스"],
];

/** 기타 아이템 확률 문서의 "2026 크리스마스이벤트" 표 (위키에 상자 이름이 빠져 있음): [아이템, 확률 %, 거래 가능] */
export const XMAS_BOX: [string, number, boolean][] = [
  ["메리 캔디 x2", 15, false],
  ["분수 가구 보급품", 8, false],
  ["시장 가구 보급품", 8, false],
  ["차양 가구 보급품", 8, false],
  ["울타리 가구 보급품", 8, false],
  ["길거리 가구 보급품", 8, false],
  ["낚시꾼 가구 보급품", 8, false],
  ["메리 캔디 x4", 5, false],
  ["프레스티지 멤버십 1일권", 5, false],
  ["한겨울 정원 가구 보급품", 4, false],
  ["한글 닉네임 변경 캡슐", 3, false],
  ["투시 인챈트북 (50%)", 2.05, false],
  ["완벽한 착지 (50%)", 2.05, false],
  ["겉날개", 1, true],
  ["일반 뱃지 보급품", 1, false],
  ["제련의 손길 인챈트북 (50%)", 1, false],
  ["가속화 인챈트북 (50%)", 1, false],
  ["서두름 인챈트북 (50%)", 1, false],
  ["스켈레톤 인챈트북 (50%)", 1, false],
  ["노련한 손길 인챈트북 (50%)", 1, false],
  ["아가미 (50%)", 1, false],
  ["겨울 친구들 자석 펫 보급품", 0.8, false],
  ["상급 약탈 인챈트북 (50%)", 0.7, false],
  ["상급 효율 인챈트북 (50%)", 0.7, false],
  ["크리퍼 인챈트북 (50%)", 0.7, false],
  ["상급 행운 인챈트북 (50%)", 0.7, false],
  ["견고함 인챈트북 (50%)", 0.7, false],
  ["좀비 인챈트북 (50%)", 0.7, false],
  ["거미 인챈트북 (50%)", 0.7, false],
  ["트리 토끼 입양권 (자석 3칸)", 0.5, true],
  ["한글 닉네임 변경권", 0.5, false],
  ["마법 빗자루 비행 라이딩 보급품", 0.3, false],
  ["엔더 드래곤 비행 라이딩 보급품", 0.3, false],
  ["호버 바이크 라이딩 보급품", 0.3, false],
  ["마법 빗자루 라이딩 획득권 (비행)", 0.1, true],
  ["엔더 드래곤 라이딩 획득권 (비행)", 0.1, true],
  ["호버 바이크 라이딩 획득권 (비행)", 0.1, true],
];

/** day: 일일 체크가 속한 날, daily: 오늘 끝낸 일일 의뢰 id, special: 특별 의뢰·필수 획득 진행 횟수 */
export type XmasState = { day: string; daily: string[]; special: Record<string, number> };

/** 일일 의뢰 기준 날짜: 오전 3시에 바뀐다 */
export function questDay(now: Date) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - 3);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** 저장된 값을 안전한 상태로 바꾸고, 날이 바뀌었으면 일일 체크를 푼다 (특별은 유지) */
export function normalizeXmas(raw: unknown, now: Date): XmasState {
  const r = (raw ?? {}) as Partial<Record<keyof XmasState, unknown>>;
  const day = questDay(now);
  const daily = r.day === day && Array.isArray(r.daily) ? r.daily : [];
  const special = (r.special ?? {}) as Record<string, unknown>;
  return {
    day,
    daily: XMAS_DAILY.map((q) => q.id).filter((id) => daily.includes(id)),
    special: Object.fromEntries([...XMAS_SPECIAL, ...XMAS_MUST].map((q) => {
      const n = Number(special[q.id]);
      return [q.id, n > 0 ? Math.min(q.goal, Math.floor(n)) : 0]; // NaN도 0
    })),
  };
}
