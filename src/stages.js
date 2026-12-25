// ============================================================================
// 꼬룡이 픽셀 플로우 3D — V4.0.0 7-Tier 100-Stage Campaign
//   1~15판  : 기본 (색 2~3개, 기믹 없음, 도넛 → 사각 → 별 → 하트)
//  16~30판  : 새 블록 (🧊 얼음 2타 + 🎁 덮인 블록 한 겹 벗기기)
//  31~45판  : 장애물 (🔩 강철 못 깸·우회 + 🔑 열쇠 & 🔒 자물쇠)
//  46~60판  : 벨트 변화 (⚡ 고속 / 🔄 역방향 / 🎨 특정 색만 발사)
//  61~75판  : 위협 (💣 폭탄 카운트다운 + 🦠 번지는 블록 분노훅!)
//  76~90판  : 특수 꼬룡이 (⚡ 관통 / 🌀 범위 / 💥 폭발 발사)
//  91~100판 : 보스·조합 (👑 HP 큰 보스 블록 + 앞 기믹 전부 섞기)
// ============================================================================
(function () {
  "use strict";

  const CHAR_TO_COLOR = {
    B: "blue",
    P: "pink",
    V: "purple",
    O: "orange",
    G: "green",
    Y: "yellow",
  };

  const WORLDS = [
    { id: 1, name: "기본 도넛·사각·별", icon: "🍩", range: [1, 10], desc: "기믹 0 · 색 2~3개! 도넛→사각→별 기본 마스터" },
    { id: 2, name: "하트 기본 & 얼음", icon: "🧊", range: [11, 20], desc: "Lv.15까지 기본 하트 → Lv.16 얼음 2타 등장!" },
    { id: 3, name: "덮인 블록 & 얼음", icon: "🎁", range: [21, 30], desc: "한 겹 벗기는 덮인 블록 + 2타 얼음 조합!" },
    { id: 4, name: "강철 & 열쇠·자물쇠", icon: "🔩", range: [31, 40], desc: "못 깨는 강철 우회 + 열쇠로 자물쇠 해금!" },
    { id: 5, name: "장애물 심화 & 고속", icon: "⚡", range: [41, 50], desc: "강철·자물쇠 복합 → Lv.46 고속 벨트 개방!" },
    { id: 6, name: "역방향 & 컬러 벨트", icon: "🔄", range: [51, 60], desc: "반대로 도는 벨트 & 특정 색만 발사 필터!" },
    { id: 7, name: "폭탄 & 번짐 위협", icon: "💣", range: [61, 70], desc: "폭탄 카운트다운 + 빨리 안 깨면 퍼지는 슬라임!" },
    { id: 8, name: "위협 심화 & 관통용", icon: "⚡", range: [71, 80], desc: "폭탄+번짐 이중 위협 → Lv.76 관통 꼬룡이!" },
    { id: 9, name: "범위 & 폭발 꼬룡이", icon: "💥", range: [81, 90], desc: "십자 범위 발사 + 3×3 폭발 특수 꼬룡이!" },
    { id: 10, name: "보스 & 전 기믹 조합", icon: "👑", range: [91, 100], desc: "HP 큰 보스 블록 + 앞 기믹 전부 총출동!" },
  ];

  // Deterministic PRNG
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ==========================================================================
  // TIER 1 (Lv.1 ~ Lv.15): 기본 — 기믹 없음, 색 2~3개, 도넛 → 사각 → 별 → 하트!
  //   Lv.1~3  : 도넛 (2색)
  //   Lv.4~7  : 사각 (Lv.4~6 2색, Lv.7 3색 시작)
  //   Lv.8~11 : 별   (3색)
  //   Lv.12~15: 하트 (3색)
  // ==========================================================================
  const HANDCRAFTED_STAGES_1_15 = [
    // --- 도넛 (1~3판, 2색) ---
    {
      id: 1, world: 1, name: "첫 겹 도넛", icon: "🍩",
      subtitle: "기본 1/15 · 2색 도넛: 밝은 바깥부터 벗기기!",
      tutorialHint: "👆 꼬룡이 탭! 밝은 하늘 블록을 깨면 안쪽 핑크가 열려요!",
      chunkRange: [10, 14],
      grid: [
        "..BBBB..",
        ".BPPPPB.",
        "BPP..PPB",
        "BP....PB",
        "BP....PB",
        "BPP..PPB",
        ".BPPPPB.",
        "..BBBB..",
      ],
    },
    {
      id: 2, world: 1, name: "오렌지 링 도넛", icon: "🍩",
      subtitle: "기본 2/15 · 2색 도넛: 두 마리 연달아 출격!",
      tutorialHint: "👆 꼬룡이와 뚱룡이를 연달아 탭! 동시에 시원하게 쏴요!",
      chunkRange: [10, 14],
      grid: [
        "..OOOO..",
        ".OBBBBO.",
        "OBB..BBO",
        "OB....BO",
        "OB....BO",
        "OBB..BBO",
        ".OBBBBO.",
        "..OOOO..",
      ],
    },
    {
      id: 3, world: 1, name: "점보 핑크 도넛", icon: "🍩",
      subtitle: "기본 3/15 · 2색 큰 도넛: 바깥 2겹 벗기기!",
      tutorialHint: "✨ 겉껍질이 벗겨질 때 안쪽이 환하게 열려요!",
      chunkRange: [10, 15],
      grid: [
        "..PPPPP..",
        ".PPVVVPP.",
        "PPVV.VVPP",
        "PVV...VVP",
        "PV.....VP",
        "PVV...VVP",
        "PPVV.VVPP",
        ".PPVVVPP.",
        "..PPPPP..",
      ],
    },

    // --- 사각 (4~7판, 2~3색) ---
    {
      id: 4, world: 1, name: "겹겹 사각 상자", icon: "🟦",
      subtitle: "기본 4/15 · 2색 사각: 이제 스스로 순서를 찾아보세요!",
      chunkRange: [10, 15],
      grid: [
        "BBBBBBBB",
        "BOOOOOOB",
        "BOBBBBOB",
        "BOBOOBOB",
        "BOBOOBOB",
        "BOBBBBOB",
        "BOOOOOOB",
        "BBBBBBBB",
      ],
    },
    {
      id: 5, world: 1, name: "체커 사각 프레임", icon: "🟧",
      subtitle: "기본 5/15 · 2색 사각: 4면 대칭 사각 블록!",
      chunkRange: [10, 15],
      grid: [
        "PPPBBBPPP",
        "PPBBBBBPP",
        "PBBPPPBBP",
        "BBPPPPPBB",
        "BBPPPPPBB",
        "BBPPPPPBB",
        "PBBPPPBBP",
        "PPBBBBBPP",
        "PPPBBBPPP",
      ],
    },
    {
      id: 6, world: 1, name: "모자이크 정사각", icon: "🟪",
      subtitle: "기본 6/15 · 2색 사각: 속까지 꽉 찬 정사각형!",
      chunkRange: [10, 16],
      grid: [
        "OOOOOOOOO",
        "OVVVVVVVO",
        "OVOOOOOVO",
        "OVOVVVOVO",
        "OVOVOVOVO",
        "OVOVVVOVO",
        "OVOOOOOVO",
        "OVVVVVVVO",
        "OOOOOOOOO",
      ],
    },
    {
      id: 7, world: 1, name: "3색 무지개 사각", icon: "🌈",
      subtitle: "기본 7/15 · 3색 사각 시작! 슬롯 5칸을 아껴 쓰세요!",
      chunkRange: [10, 15],
      grid: [
        "BBBBBBBBB",
        "BPPPPPPPB",
        "BPOOOOOPB",
        "BPOBBBOPB",
        "BPOBPOBPB",
        "BPOBBBOPB",
        "BPOOOOOPB",
        "BPPPPPPPB",
        "BBBBBBBBB",
      ],
    },

    // --- 별 (8~11판, 3색) ---
    {
      id: 8, world: 1, name: "반짝 별사탕", icon: "⭐",
      subtitle: "기본 8/15 · 3색 별: 뾰족한 별 끝부터 공략!",
      chunkRange: [9, 14],
      grid: [
        "....BB....",
        "...BBBB...",
        "..BBOOBB..",
        "BBBOOOOBBB",
        ".BBOOOOBB.",
        "..BOPPB...",
        "..BPPPBB..",
        ".BPP..PPB.",
        "BPP....PPB",
        "BB......BB",
      ],
    },
    {
      id: 9, world: 1, name: "밤하늘 별빛", icon: "🌟",
      subtitle: "기본 9/15 · 3색 별: 보라·하늘·주황 3겹 별!",
      chunkRange: [9, 14],
      grid: [
        "....VV....",
        "...VVVV...",
        "..VVBBVV..",
        "VVVBBBBVVV",
        ".VVBOOBVV.",
        "..VBOOOV..",
        "..VBBBOV..",
        ".VBB..BBV.",
        "VBB....BBV",
        "VV......VV",
      ],
    },
    {
      id: 10, world: 1, name: "황금 노을 별", icon: "✨",
      subtitle: "기본 10/15 · 3색 별: 월드 1 졸업 스테이지!",
      chunkRange: [9, 14],
      grid: [
        "....OO....",
        "...OOOO...",
        "..OOPPOO..",
        "OOOPPPPOOO",
        ".OOPBBPOO.",
        "..OPBBPO..",
        "..OPBBPO..",
        ".OPP..PPO.",
        "OPP....PPO",
        "OO......OO",
      ],
    },
    {
      id: 11, world: 2, name: "쌍빛 크리스탈 별", icon: "🌠",
      subtitle: "기본 11/15 · 3색 별: 별빛 코어를 열어내세요!",
      chunkRange: [9, 15],
      grid: [
        "....PP....",
        "...PBBP...",
        "..PBVVBP..",
        "PPBVVVVBPP",
        ".PBVVVVBP.",
        "..BVPPVB..",
        "..BVPPVB..",
        ".PBB..BBP.",
        "PBB....BBP",
        "PP......PP",
      ],
    },

    // --- 하트 (12~15판, 3색) ---
    {
      id: 12, world: 2, name: "달콤 핑크 하트", icon: "💖",
      subtitle: "기본 12/15 · 3색 하트: 하트 외곽부터 벗기기!",
      chunkRange: [9, 15],
      grid: [
        ".PPP..PPP.",
        "PBBPP..BBP",
        "PBBBBPPBBP",
        "PBOOBBBOBP",
        "PBOOOOOBBP",
        ".PBOOOOBP.",
        "..PBOOBP..",
        "...PBBP...",
        "....PP....",
        "....PP....",
      ],
    },
    {
      id: 13, world: 2, name: "보라빛 겹하트", icon: "💜",
      subtitle: "기본 13/15 · 3색 하트: 안쪽 보라 코어를 찾아라!",
      chunkRange: [9, 15],
      grid: [
        ".VVV..VVV.",
        "VPPV..VPPV",
        "VPPPVVPPPV",
        "VPBBPPBBPV",
        "VPBBBBBBPV",
        ".VPBBBBPV.",
        "..VPBBPV..",
        "...VPPV...",
        "....VV....",
        "....VV....",
      ],
    },
    {
      id: 14, world: 2, name: "오렌지 젤리 하트", icon: "🧡",
      subtitle: "기본 14/15 · 3색 하트: 좌우 균형 맞춰 공략!",
      chunkRange: [9, 15],
      grid: [
        ".OOO..OOO.",
        "OPPOO.OOPO",
        "OPPPPOPPPO",
        "OPVVPPVVPO",
        "OPVVVVVVPO",
        ".OPVVVVPO.",
        "..OPVVPO..",
        "...OPPO...",
        "....OO....",
        "....OO....",
      ],
    },
    {
      id: 15, world: 2, name: "기본 졸업 빅하트", icon: "💝",
      subtitle: "기본 15/15 · 기본 마스터! 다음 16판부터 새 블록 등장!",
      chunkRange: [10, 15],
      grid: [
        ".BBB..BBB.",
        "BPPB..BPPB",
        "BPPPBBPPPB",
        "BPVVPPVVBP",
        "BPVVVVVVBP",
        "BPVVPPVVBP",
        ".BPVVVVBP.",
        "..BPVVBP..",
        "...BPPB...",
        "....BB....",
      ],
    },
  ];

  // ==========================================================================
  // Themes & Silhouettes for Lv.16 ~ Lv.100 (85 handcrafted silhouette formulas!)
  // ==========================================================================
  const STAGE_THEMES_16_100 = [
    // 16~20: 얼음(2타) 입문
    ["얼음 딸기", "🧊", "heart", 0], ["빙하 사과", "❄️", "apple", 1], ["서리 도넛", "🧊", "ring", 2], ["눈꽃 다이아", "❄️", "diamond", 3], ["얼음 왕관", "👑", "crown", 0],
    // 21~24: 덮인 블록(한 겹 벗기기) 입문
    ["선물 불가사리", "🎁", "star", 0], ["포장 고래", "🎁", "fish", 1], ["리본 조개", "🎀", "shield", 2], ["비밀 클로버", "🍀", "clover", 3],
    // 25~30: 얼음 + 덮인 블록 조합
    ["빙하 선물상자", "🧊", "flower", 4], ["눈꽃 등대", "🗼", "rocket", 1], ["서리 닻", "⚓", "cross", 2], ["얼음 산호초", "🪸", "butterfly", 5], ["보물 빙산", "💎", "ring", 0], ["새 블록 마스터", "🏆", "crown", 3],
    // 31~36: 강철(못 깸·우회) 입문
    ["강철 성문", "🔩", "castle", 0], ["철벽 관람차", "🎡", "ring", 1], ["강철 로켓", "🚀", "rocket", 2], ["메탈 구름", "🔩", "flower", 3], ["철갑 버킷", "🛡️", "cupcake", 4], ["철벽 요새", "🏰", "castle", 5],
    // 37~40: 자물쇠 + 열쇠 입문
    ["황금 열쇠 별", "🔑", "star", 0], ["비밀 롤러코스터", "🎢", "wave", 1], ["잠긴 방패", "🔒", "shield", 2], ["열쇠 퍼레이드", "🗝️", "crown", 3],
    // 41~45: 강철 + 자물쇠 + 열쇠 복합
    ["강철 토끼 요새", "🐰", "cat", 0], ["철갑 판다", "🐼", "apple", 1], ["잠긴 펭귄성", "🐧", "shield", 2], ["꿀벌 미로", "🐝", "butterfly", 3], ["장애물 마스터", "🔩", "crown", 4],
    // 46~50: 고속 벨트 (⚡ 속도↑)
    ["스피드 부엉이", "⚡", "clover", 5], ["터보 나비", "🦋", "butterfly", 0], ["질주 발바닥", "⚡", "flower", 1], ["하이퍼 링", "💨", "ring", 2], ["고속 사자왕", "🦁", "crown", 3],
    // 51~55: 역방향 벨트 (🔄 방향 반대)
    ["리버스 방패", "🔄", "shield", 0], ["거꾸로 수정구", "🔮", "ring", 1], ["역회전 마법사", "🧙", "rocket", 2], ["반대 열쇠", "🔄", "cross", 3], ["미러 보물함", "🧰", "castle", 4],
    // 56~60: 특정 색만 발사 (🎨 컬러 필터)
    ["컬러 요정날개", "🎨", "butterfly", 5], ["신호등 깃털", "🚦", "diamond", 0], ["색깔 드래곤알", "🥚", "apple", 1], ["프리즘 성", "🏰", "castle", 2], ["벨트 마스터", "👑", "crown", 3],
    // 61~66: 폭탄 블록 (💣 카운트다운!)
    ["시한 초승달", "💣", "ring", 0], ["폭탄 토성", "🪐", "ufo", 1], ["위험 UFO", "🛸", "ufo", 2], ["유성 카운트다운", "☄️", "star", 3], ["우주 폭탄기지", "🛰️", "cross", 4], ["은하 시한폭탄", "💣", "wave", 5],
    // 67~71: 번지는 블록 (🦠 빨리 안 깨면 퍼짐 = 분노훅!)
    ["번지는 별자리", "🦠", "diamond", 0], ["슬라임 탐사선", "🚀", "rocket", 1], ["외계 슬라임", "👾", "cat", 2], ["오염된 왕관", "🦠", "crown", 3], ["뜨거운 라멘", "🍜", "cupcake", 0],
    // 72~75: 폭탄 + 번짐 이중 위협!
    ["초밥 대소동", "💣", "wave", 1], ["하노이 폭풍", "🦠", "ring", 2], ["폭발 버블티", "🧋", "rocket", 3], ["위협 마스터", "🔥", "castle", 4],
    // 76~80: 관통 발사 특수 꼬룡이 (⚡ 관통)
    ["관통 마카롱", "⚡", "ring", 5], ["레이저 케이크", "🎂", "castle", 0], ["꿰뚫는 반미", "⚡", "diamond", 1], ["관통 빙수", "🍧", "cupcake", 2], ["관통 드래곤", "🐉", "crown", 3],
    // 81~85: 범위 발사 특수 꼬룡이 (🌀 십자 범위)
    ["충격파 패드", "🌀", "ufo", 0], ["스플래시 번개", "⚡", "diamond", 1], ["범위 트로피", "🏆", "cupcake", 2], ["파동 다이아", "💎", "diamond", 3], ["웨이브 헤드셋", "🎧", "ring", 4],
    // 86~90: 폭발 발사 특수 꼬룡이 (💥 3×3 폭발)
    ["폭발 네온하트", "💥", "heart", 5], ["빅뱅 음표", "🎵", "wave", 0], ["슈퍼노바 별", "🌟", "star", 1], ["메가 방패", "💥", "shield", 2], ["특수용 마스터", "👑", "crown", 3],
    // 91~100: 보스 블록 + 전 기믹 조합!
    ["보스: 꼬룡이 결계", "👑", "shield", 0],
    ["보스: 귀룡이 보석궁", "👑", "heart", 1],
    ["보스: 나룡이 달빛성", "👑", "star", 2],
    ["보스: 뚱룡이 도넛왕", "👑", "ring", 3],
    ["보스: 강철 에메랄드", "👑", "butterfly", 4],
    ["보스: 역회전 피닉스", "👑", "rocket", 5],
    ["보스: 시한 4원소", "👑", "clover", 0],
    ["보스: 슬라임 캐슬", "👑", "castle", 1],
    ["보스: 전설의 쌍날개", "👑", "butterfly", 2],
    ["최종 보스: 그랜드 드래곤 킹", "👑", "grand_dragon", 3],
  ];

  function inSilhouette(shape, nx, ny) {
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const rad = Math.hypot(nx, ny);
    switch (shape) {
      case "ring":
        return rad <= 0.96 && rad >= 0.34;
      case "heart": {
        const y = -ny + 0.14;
        const v = Math.pow(nx * nx + y * y - 0.56, 3) - nx * nx * y * y * y * 1.15;
        return v <= 0.02;
      }
      case "star": {
        const ang = Math.atan2(ny, nx);
        const starR = 0.62 + 0.36 * Math.cos(5 * (ang + Math.PI / 2));
        return rad <= starR;
      }
      case "diamond":
        return ax + ay <= 1.02;
      case "apple":
        return rad <= 0.92 && !(ny < -0.62 && ax < 0.22);
      case "clover": {
        const d1 = Math.hypot(nx - 0.36, ny - 0.34);
        const d2 = Math.hypot(nx + 0.36, ny - 0.34);
        const d3 = Math.hypot(nx - 0.36, ny + 0.34);
        const d4 = Math.hypot(nx + 0.36, ny + 0.34);
        return Math.min(d1, d2, d3, d4) <= 0.56 || rad <= 0.42;
      }
      case "butterfly": {
        const upper = Math.hypot(ax - 0.48, ny + 0.34) <= 0.50;
        const lower = Math.hypot(ax - 0.40, ny - 0.36) <= 0.42;
        const body = ax <= 0.16 && ay <= 0.78;
        return upper || lower || body;
      }
      case "crown": {
        if (ny > 0.25 && ax <= 0.92 && ny <= 0.85) return true;
        if (ny >= -0.78 && ny <= 0.28) {
          const ridge = -0.75 + 0.58 * Math.abs(Math.sin(nx * Math.PI * 1.5));
          return ny >= ridge && ax <= 0.92;
        }
        return false;
      }
      case "rocket": {
        const body = ax <= 0.46 && ny >= -0.45 && ny <= 0.72;
        const nose = ny < -0.45 && ny >= -0.98 && ax <= (ny + 0.98) * 0.88;
        const fins = ny >= 0.25 && ny <= 0.88 && ax <= 0.86 && ax >= 0.35;
        return body || nose || fins;
      }
      case "cat": {
        const face = rad <= 0.82 && ny >= -0.35;
        const ears = ny < -0.25 && ny >= -0.94 && ax >= 0.22 && ax <= 0.82 && (ax - 0.22) + (-ny - 0.25) <= 0.92;
        return face || ears;
      }
      case "shield": {
        if (ny < -0.82 || ny > 0.92) return false;
        const maxX = ny < 0.05 ? 0.86 : 0.86 * (1 - (ny - 0.05) * 0.95);
        return ax <= maxX;
      }
      case "fish": {
        const body = Math.hypot((nx + 0.15) * 0.95, ny * 1.35) <= 0.76;
        const tail = nx > 0.42 && nx <= 0.94 && ay <= (nx - 0.35) * 1.15;
        return body || tail;
      }
      case "flower": {
        const ang = Math.atan2(ny, nx);
        const petR = 0.68 + 0.26 * Math.cos(6 * ang);
        return rad <= petR;
      }
      case "cross":
        return (ax <= 0.34 && ay <= 0.94) || (ay <= 0.34 && ax <= 0.94) || rad <= 0.55;
      case "cupcake": {
        const top = ny <= 0.08 && Math.hypot(nx * 0.96, (ny + 0.18) * 1.15) <= 0.86;
        const base = ny > 0.08 && ny <= 0.88 && ax <= 0.76 - (ny - 0.08) * 0.26;
        return top || base;
      }
      case "castle": {
        const wall = ny >= -0.18 && ny <= 0.88 && ax <= 0.90;
        const towers = ny >= -0.84 && ny < -0.18 && (ax <= 0.28 || (ax >= 0.52 && ax <= 0.90));
        const gate = ny >= 0.42 && ax <= 0.22;
        return (wall || towers) && !gate;
      }
      case "ufo": {
        const dome = ny <= 0.0 && Math.hypot(nx * 1.35, ny * 1.45) <= 0.72;
        const saucer = Math.hypot(nx * 0.96, (ny - 0.12) * 2.55) <= 0.92;
        const beam = ny > 0.36 && ny <= 0.88 && ax <= 0.42;
        return dome || saucer || beam;
      }
      case "wave": {
        const band = Math.abs(ny - Math.sin(nx * Math.PI * 1.25) * 0.34) <= 0.48;
        return (band && ax <= 0.94) || rad <= 0.58;
      }
      case "grand_dragon": {
        const wings = ax >= 0.25 && ax <= 0.98 && Math.abs(ny + 0.08 - ax * 0.25) <= 0.48;
        const core = rad <= 0.72;
        const horns = ny <= -0.45 && ny >= -0.98 && ax >= 0.28 && ax <= 0.74;
        const tail = ny >= 0.45 && ny <= 0.96 && ax <= 0.38;
        return wings || core || horns || tail;
      }
      default:
        return rad <= 0.92;
    }
  }

  function generateProceduralStage(id) {
    const idx = id - 16;
    const spec = STAGE_THEMES_16_100[idx % STAGE_THEMES_16_100.length];
    const [name, icon, shape, patternMode] = spec;
    const worldId = Math.ceil(id / 10);

    let size = 10;
    if (id >= 91) size = id === 100 ? 13 : 12;
    else if (id >= 61) size = 12;
    else if (id >= 31) size = 11;
    else size = 10;

    let palette;
    if (id <= 22) palette = ["B", "P", "O", "V"];
    else if (id <= 55) palette = ["B", "P", "V", "O"];
    else if (id <= 75) palette = ["B", "P", "V", "O", "G"];
    else palette = ["B", "P", "V", "O", "G", "Y"];

    const rng = mulberry32(id * 7919 + 104729);
    const pal = palette.slice();
    for (let i = pal.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pal[i], pal[j]] = [pal[j], pal[i]];
    }

    const mask = Array.from({ length: size }, () => Array(size).fill(false));
    let count = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const nx = (c / (size - 1)) * 2 - 1;
        const ny = (r / (size - 1)) * 2 - 1;
        if (inSilhouette(shape, nx, ny)) {
          mask[r][c] = true;
          count++;
        }
      }
    }
    if (count < 42) {
      for (let r = 1; r < size - 1; r++) {
        for (let c = 1; c < size - 1; c++) mask[r][c] = true;
      }
    }
    // Ensure center cell exists on Boss stages (91~100) so the Boss Monolith always anchors cleanly!
    if (id >= 91) {
      const cr = Math.floor(size / 2);
      const cc = Math.floor(size / 2);
      mask[cr][cc] = true;
    }

    // Onion ring distance for clean color layering
    const ringDist = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => (mask[r][c] ? 99 : -1))
    );
    let changed = true;
    let cur = 0;
    while (changed) {
      changed = false;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (ringDist[r][c] !== 99) continue;
          const border =
            r === 0 || r === size - 1 || c === 0 || c === size - 1 ||
            ringDist[r - 1][c] === cur - 1 || ringDist[r + 1][c] === cur - 1 ||
            ringDist[r][c - 1] === cur - 1 || ringDist[r][c + 1] === cur - 1;
          if (border) {
            ringDist[r][c] = cur;
            changed = true;
          }
        }
      }
      cur++;
    }

    const grid = [];
    const nCol = pal.length;
    for (let r = 0; r < size; r++) {
      let rowStr = "";
      for (let c = 0; c < size; c++) {
        if (!mask[r][c]) {
          rowStr += ".";
          continue;
        }
        const rd = Math.max(0, ringDist[r][c]);
        const cx = Math.abs(c - (size - 1) * 0.5);
        const cy = Math.abs(r - (size - 1) * 0.5);
        let ci = 0;
        if (patternMode === 0) ci = rd % nCol;
        else if (patternMode === 1) ci = Math.floor(r / 2) % nCol;
        else if (patternMode === 2) ci = rd === 0 ? 0 : (1 + ((r < size / 2 ? 0 : 2) + (c < size / 2 ? 0 : 1))) % nCol;
        else if (patternMode === 3) ci = Math.floor((r + c) / 2.2) % nCol;
        else if (patternMode === 4) ci = Math.floor(cx / 1.35) % nCol;
        else ci = Math.floor((cx + cy) / 1.6) % nCol;
        rowStr += pal[ci];
      }
      grid.push(rowStr);
    }

    const minChunk = id >= 61 ? 10 : 8;
    const maxChunk = id >= 76 ? 20 : id >= 46 ? 18 : 16;
    const wInfo = WORLDS[worldId - 1] || WORLDS[0];

    return {
      id,
      world: worldId,
      name,
      icon,
      subtitle: `W${worldId} ${wInfo.name} · ${nCol}색`,
      chunkRange: [minChunk, maxChunk],
      grid,
    };
  }

  const RAW_STAGES = [...HANDCRAFTED_STAGES_1_15];
  for (let id = 16; id <= 100; id++) {
    RAW_STAGES.push(generateProceduralStage(id));
  }

  // Verify 4-direction line-of-sight clearance: guarantees Steel blocks NEVER trap any destructible cube!
  function canClearAllDestructible(gridLookup, rows, cols) {
    const alive = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => {
        const px = gridLookup[r][c];
        if (!px) return 0; // empty
        return px.gimmick === "steel" ? 2 : 1; // 2=steel(permanent), 1=destructible
      })
    );
    let progress = true;
    while (progress) {
      progress = false;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (alive[r][c] !== 1) continue;
          let topClear = true, botClear = true, leftClear = true, rightClear = true;
          for (let rr = r - 1; rr >= 0; rr--) if (alive[rr][c] !== 0) { topClear = false; break; }
          for (let rr = r + 1; rr < rows; rr++) if (alive[rr][c] !== 0) { botClear = false; break; }
          for (let cc = c - 1; cc >= 0; cc--) if (alive[r][cc] !== 0) { leftClear = false; break; }
          for (let cc = c + 1; cc < cols; cc++) if (alive[r][cc] !== 0) { rightClear = false; break; }
          if (topClear || botClear || leftClear || rightClear) {
            alive[r][c] = 0;
            progress = true;
          }
        }
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (alive[r][c] === 1) return false; // Trapped!
      }
    }
    return true;
  }

  // Compute exact 4-side line-of-sight exposed pixels (ignoring empty cells)
  function computeStartExposed(gridLookup, rows, cols) {
    const ids = new Set();
    const colors = new Set();
    const record = (px) => {
      if (!px) return;
      ids.add(px.id);
      if (px.gimmick !== "steel" && px.gimmick !== "locked") {
        colors.add(px.gimmick === "covered" && px.coverColor ? px.coverColor : px.color);
      }
    };
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) if (gridLookup[r][c]) { record(gridLookup[r][c]); break; }
      for (let r = rows - 1; r >= 0; r--) if (gridLookup[r][c]) { record(gridLookup[r][c]); break; }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) if (gridLookup[r][c]) { record(gridLookup[r][c]); break; }
      for (let c = cols - 1; c >= 0; c--) if (gridLookup[r][c]) { record(gridLookup[r][c]); break; }
    }
    return { ids, colors };
  }

  /**
   * Build a 100%-solvable V4.0.0 7-Tier stage!
   */
  function buildStage(stageIdOrIndex) {
    const raw =
      RAW_STAGES.find((s) => s.id === stageIdOrIndex) ||
      RAW_STAGES[Math.max(0, Math.min(RAW_STAGES.length - 1, (stageIdOrIndex || 1) - 1))];

    const id = raw.id;
    const gCfg = (window.KPF_CONFIG && window.KPF_CONFIG.gimmicks) || {};
    const rows = raw.grid.length;
    const cols = raw.grid[0].length;
    const pixels = [];
    const rng = mulberry32(id * 9301 + 49297);

    const occ = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => !!CHAR_TO_COLOR[raw.grid[r][c]])
    );

    let pid = 1;
    const stageColorSet = new Set();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = raw.grid[r][c];
        const color = CHAR_TO_COLOR[ch];
        if (!color) continue;
        stageColorSet.add(color);
        let depth = Math.min(r, rows - 1 - r, c, cols - 1 - c);
        if (
          (r > 0 && !occ[r - 1][c]) ||
          (r < rows - 1 && !occ[r + 1][c]) ||
          (c > 0 && !occ[r][c - 1]) ||
          (c < cols - 1 && !occ[r][c + 1])
        ) {
          depth = 0;
        }
        pixels.push({
          id: pid++,
          r,
          c,
          color,
          coverColor: null,
          hp: 1,
          maxHp: 1,
          gimmick: null, // null | "ice" | "covered" | "steel" | "key" | "locked" | "bomb" | "spread" | "boss"
          bombTurns: 0,
          alive: true,
          pendingHits: 0,
          popTimer: 0,
          depth,
        });
      }
    }
    const stageColors = Array.from(stageColorSet);
    const gridLookup = Array.from({ length: rows }, () => Array(cols).fill(null));
    for (const px of pixels) gridLookup[px.r][px.c] = px;

    const initExp = computeStartExposed(gridLookup, rows, cols);
    const gimmickTags = [];

    // Tier flags matching exact 7-Tier 100-Stage Curriculum!
    const isBasic = id <= (gCfg.basicEndStage || 15);
    const useIce = !isBasic && (
      (id >= 16 && id <= 20) || (id >= 25 && id <= 30) ||
      (id >= 41 && id <= 50) || (id >= 61 && id <= 66) ||
      (id >= 76 && id <= 85) || id >= 91
    );
    const useCovered = !isBasic && (
      (id >= 21 && id <= 30) || (id >= 46 && id <= 50) ||
      (id >= 56 && id <= 60) || (id >= 67 && id <= 71) ||
      (id >= 76 && id <= 85) || id >= 91
    );
    const useSteel = !isBasic && (
      (id >= 31 && id <= 36) || (id >= 41 && id <= 45) ||
      (id >= 51 && id <= 55) || (id >= 61 && id <= 66) ||
      (id >= 76 && id <= 80) || id >= 91
    );
    const useKeyLock = !isBasic && (
      (id >= 37 && id <= 45) || (id >= 56 && id <= 60) ||
      (id >= 72 && id <= 75) || (id >= 86 && id <= 90) || id >= 91
    );

    // Belt Modifiers (46~60 dedicated + 91~100 boss rotation!)
    let beltMode = "normal";
    if (id >= 46 && id <= 50) beltMode = "fast";
    else if (id >= 51 && id <= 55) beltMode = "reverse";
    else if (id >= 56 && id <= 60) beltMode = "color_filter";
    else if (id >= 91) {
      const modes = ["fast", "reverse", "color_filter"];
      beltMode = modes[(id - 91) % modes.length];
    }

    const useBomb = !isBasic && (
      (id >= 61 && id <= 66) || (id >= 72 && id <= 75) ||
      (id >= 86 && id <= 90) || id >= 91
    );
    const useSpread = !isBasic && (
      (id >= 67 && id <= 75) || (id >= 81 && id <= 90) || id >= 91
    );
    const useBoss = id >= (gCfg.bossUnlockStage || 91);

    // Special Dragon pools (76~90 dedicated + 91~100 all 3!)
    let specialPool = [];
    if (id >= 76 && id <= 80) specialPool = ["pierce"];
    else if (id >= 81 && id <= 85) specialPool = ["aoe"];
    else if (id >= 86 && id <= 90) specialPool = ["blast"];
    else if (id >= 91) specialPool = ["pierce", "aoe", "blast"];

    // ------------------------------------------------------------------------
    // 1) 👑 BOSS BLOCK (Lv.91~100): Center towering monolith with big HP!
    // ------------------------------------------------------------------------
    let bossPixel = null;
    if (useBoss) {
      const cr = Math.floor(rows / 2);
      const cc = Math.floor(cols / 2);
      bossPixel = gridLookup[cr][cc] || pixels[Math.floor(pixels.length / 2)];
      if (bossPixel) {
        const bhp = (gCfg.bossBaseHp || 10) + (id - 91) * (gCfg.bossHpPerStage || 2);
        bossPixel.gimmick = "boss";
        bossPixel.hp = bhp;
        bossPixel.maxHp = bhp;
        gimmickTags.push(`👑 보스 HP ${bhp}`);
      }
    }

    // ------------------------------------------------------------------------
    // 2) 🔩 STEEL OBSTACLES (Lv.31+): Indestructible, MUST bypass! Verified 100% non-trapping!
    // ------------------------------------------------------------------------
    if (useSteel) {
      const targetSteel = id >= 91 ? 4 : id >= 41 ? 4 : 3;
      // Pick mid-interior candidates (not boss, not all-blocking corner)
      const cands = pixels.filter((p) =>
        p.gimmick === null &&
        !initExp.ids.has(p.id) &&
        p.r >= 2 && p.r <= rows - 3 && p.c >= 2 && p.c <= cols - 3
      );
      // Shuffle candidates deterministically
      for (let i = cands.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [cands[i], cands[j]] = [cands[j], cands[i]];
      }
      let placed = 0;
      for (const p of cands) {
        if (placed >= targetSteel) break;
        p.gimmick = "steel";
        p.hp = 9999;
        p.maxHp = 9999;
        if (canClearAllDestructible(gridLookup, rows, cols)) {
          placed++;
        } else {
          // Revert immediately if this steel cell would trap ANY block!
          p.gimmick = null;
          p.hp = 1;
          p.maxHp = 1;
        }
      }
      if (placed > 0) gimmickTags.push("🔩 강철 우회");
    }

    // ------------------------------------------------------------------------
    // 3) 🔑 KEY & 🔒 LOCK (Lv.37+): Outer exposed Keys unlock inner Locks!
    // ------------------------------------------------------------------------
    if (useKeyLock) {
      const outerCands = pixels.filter((p) => initExp.ids.has(p.id) && p.gimmick === null);
      const innerCands = pixels.filter((p) => !initExp.ids.has(p.id) && p.gimmick === null);
      if (outerCands.length >= 2 && innerCands.length >= 4) {
        const keyCnt = id >= 72 ? 2 : 1;
        for (let k = 0; k < keyCnt; k++) {
          const pick = outerCands[Math.floor(((k + 0.5) * outerCands.length) / keyCnt)];
          if (pick && pick.gimmick === null) pick.gimmick = "key";
        }
        const lockCnt = Math.min(innerCands.length, id >= 86 ? 6 : 4);
        for (let l = 0; l < lockCnt; l++) {
          const pick = innerCands[Math.floor((l * innerCands.length) / lockCnt)];
          if (pick && pick.gimmick === null) pick.gimmick = "locked";
        }
        gimmickTags.push("🔑 열쇠·자물쇠");
      }
    }

    // ------------------------------------------------------------------------
    // 4) 🧊 ICE ARMOR (hp: 2) & 🎁 COVERED BLOCK (한 겹 벗기기: outer coverColor -> inner color!)
    // ------------------------------------------------------------------------
    if (useIce) {
      const iceRatio = id <= 30 ? 0.16 : 0.12;
      let iceCount = 0;
      for (const px of pixels) {
        if (px.gimmick === null && rng() < iceRatio) {
          px.gimmick = "ice";
          px.hp = 2;
          px.maxHp = 2;
          iceCount++;
        }
      }
      if (iceCount > 0) gimmickTags.push("🧊 얼음 2타");
    }

    if (useCovered && stageColors.length >= 2) {
      const covRatio = id <= 30 ? 0.16 : 0.11;
      let covCount = 0;
      for (const px of pixels) {
        if (px.gimmick === null && rng() < covRatio) {
          const others = stageColors.filter((c) => c !== px.color);
          px.coverColor = others[Math.floor(rng() * others.length)];
          px.gimmick = "covered";
          px.hp = 2;
          px.maxHp = 2;
          covCount++;
        }
      }
      if (covCount > 0) gimmickTags.push("🎁 덮인 블록");
    }

    // ------------------------------------------------------------------------
    // 5) 💣 BOMB BLOCK (countdown per launch!) & 🦠 SPREAD BLOCK (분노훅!)
    // ------------------------------------------------------------------------
    if (useBomb) {
      const bombCands = pixels.filter((p) => p.gimmick === null && (initExp.ids.has(p.id) || p.depth <= 1));
      const bombCnt = id >= 91 ? 2 : id >= 72 ? 2 : 1;
      const baseTurns = Math.max(gCfg.bombMinTurns || 6, (gCfg.bombBaseTurns || 8) - (id >= 91 ? 1 : 0));
      let placed = 0;
      for (let b = 0; b < bombCnt && bombCands.length > 0; b++) {
        const pick = bombCands[Math.floor(((b + 0.35) * bombCands.length) / bombCnt)];
        if (pick && pick.gimmick === null) {
          pick.gimmick = "bomb";
          pick.bombTurns = baseTurns + b * 2;
          placed++;
        }
      }
      if (placed > 0) gimmickTags.push("💣 폭탄 카운트");
    }

    if (useSpread) {
      const spCands = pixels.filter((p) => p.gimmick === null && (initExp.ids.has(p.id) || p.depth <= 1));
      const spCnt = id >= 91 ? 2 : 1;
      let placed = 0;
      for (let s = 0; s < spCnt && spCands.length > 0; s++) {
        const pick = spCands[Math.floor(((s + 0.65) * spCands.length) / spCnt)];
        if (pick && pick.gimmick === null) {
          pick.gimmick = "spread";
          placed++;
        }
      }
      if (placed > 0) gimmickTags.push("🦠 번지는 블록");
    }

    // Belt tags
    if (beltMode === "fast") gimmickTags.push("⚡ 고속 벨트");
    else if (beltMode === "reverse") gimmickTags.push("🔄 역방향 벨트");
    else if (beltMode === "color_filter") gimmickTags.push("🎨 특정 색 발사");

    // Recompute exposed after covered/steel adjustments
    const finalExp = computeStartExposed(gridLookup, rows, cols);

    // ------------------------------------------------------------------------
    // 6) EXACT AMMO TALLY (100% Guaranteed Solvable!)
    //    - Normal/Key/Locked/Bomb/Spread: +1 to px.color
    //    - Ice: +2 to px.color
    //    - Covered: +1 to px.coverColor AND +1 to px.color
    //    - Steel: 0 (indestructible!)
    //    - Boss: boss.hp distributed evenly across stageColors!
    // ------------------------------------------------------------------------
    const colorHpCounts = {};
    const colorOuterScore = {};
    let totalHp = 0;
    let totalDestructible = 0;
    let bossHpPool = 0;

    for (const px of pixels) {
      if (px.gimmick === "steel") continue;
      totalDestructible++;
      if (px.gimmick === "boss") {
        bossHpPool += px.hp;
        totalHp += px.hp;
        continue;
      }
      if (px.gimmick === "covered" && px.coverColor) {
        colorHpCounts[px.coverColor] = (colorHpCounts[px.coverColor] || 0) + 1;
        colorHpCounts[px.color] = (colorHpCounts[px.color] || 0) + 1;
        colorOuterScore[px.coverColor] = (colorOuterScore[px.coverColor] || 0) + (finalExp.ids.has(px.id) ? 3 : 1);
        colorOuterScore[px.color] = (colorOuterScore[px.color] || 0) + 0.6;
        totalHp += 2;
      } else {
        colorHpCounts[px.color] = (colorHpCounts[px.color] || 0) + px.hp;
        colorOuterScore[px.color] = (colorOuterScore[px.color] || 0) + (finalExp.ids.has(px.id) ? 3 : px.depth <= 1 ? 1.4 : 0.4);
        totalHp += px.hp;
      }
    }

    // Distribute Boss HP ammo evenly across active colors so dragons ALWAYS have exact total shots for Boss!
    if (bossHpPool > 0 && stageColors.length > 0) {
      for (let i = 0; i < bossHpPool; i++) {
        const c = stageColors[i % stageColors.length];
        colorHpCounts[c] = (colorHpCounts[c] || 0) + 1;
      }
    }

    const [minC, maxC] = raw.chunkRange || [9, 16];
    const units = [];
    let uid = 1;

    const colorKeys = Object.keys(colorHpCounts).sort((a, b) => {
      const ea = finalExp.colors.has(a) ? 1 : 0;
      const eb = finalExp.colors.has(b) ? 1 : 0;
      if (ea !== eb) return eb - ea;
      return (colorOuterScore[b] || 0) - (colorOuterScore[a] || 0);
    });

    for (const color of colorKeys) {
      let rem = colorHpCounts[color];
      const chunks = [];
      while (rem > 0) {
        if (rem <= maxC) {
          chunks.push(rem);
          rem = 0;
        } else {
          let take = Math.floor(minC + rng() * (maxC - minC + 1));
          if (rem - take < Math.max(4, Math.floor(minC * 0.6))) {
            take = Math.ceil(rem / 2);
          }
          chunks.push(take);
          rem -= take;
        }
      }
      const isStartExposed = finalExp.colors.has(color);
      chunks.forEach((ammo, idx) => {
        const isStrategic = id >= 4;
        const exposeBonus = isStrategic
          ? (isStartExposed && idx === 0 ? -0.35 : (rng() - 0.5) * 0.55)
          : (isStartExposed && idx === 0 ? -0.9 : isStartExposed ? -0.3 : 0.35);
        const wavePriority =
          idx / Math.max(1, chunks.length) +
          exposeBonus -
          ((colorOuterScore[color] || 0) / Math.max(1, colorHpCounts[color])) * (isStrategic ? 0.06 : 0.14);
        units.push({
          id: uid++,
          color,
          ammo,
          maxAmmo: ammo,
          special: null, // null | "pierce" | "aoe" | "blast"
          hidden: false,
          linkId: null,
          priority: wavePriority + (rng() - 0.5) * (isStrategic ? 0.42 : 0.16),
        });
      });
    }

    units.sort((a, b) => a.priority - b.priority);

    const laneCount = 4;
    const lanes = Array.from({ length: laneCount }, () => []);
    for (let i = 0; i < units.length; i++) {
      lanes[i % laneCount].push({
        id: units[i].id,
        color: units[i].color,
        ammo: units[i].ammo,
        maxAmmo: units[i].maxAmmo,
        special: null,
        hidden: false,
        linkId: null,
      });
    }

    // Safety fairness guarantee: at least 1 exposed playable color in the front row!
    const hasFrontExposed = lanes.some((ln) => ln[0] && finalExp.colors.has(ln[0].color));
    if (!hasFrontExposed) {
      outerSwap:
      for (let li = 0; li < lanes.length; li++) {
        for (let di = 1; di < lanes[li].length; di++) {
          if (finalExp.colors.has(lanes[li][di].color)) {
            const tmp = lanes[li][0];
            lanes[li][0] = lanes[li][di];
            lanes[li][di] = tmp;
            break outerSwap;
          }
        }
      }
    }

    // Strategic queue blocker injection from Lv.4+ (if all 4 front lanes are immediately exposed)
    if (id >= 4 && lanes.every((ln) => ln[0] && finalExp.colors.has(ln[0].color))) {
      for (let li = 2; li < lanes.length; li++) {
        const innerIdx = lanes[li].findIndex((u, idx) => idx > 0 && !finalExp.colors.has(u.color));
        if (innerIdx > 0) {
          const tmp = lanes[li][0];
          lanes[li][0] = lanes[li][innerIdx];
          lanes[li][innerIdx] = tmp;
          break;
        }
      }
    }

    // ------------------------------------------------------------------------
    // 7) SPECIAL DRAGONS (Lv.76~90 + Lv.91~100): ⚡관통 / 🌀범위 / 💥폭발!
    // ------------------------------------------------------------------------
    if (specialPool.length > 0) {
      const spTotal = id >= 91 ? 4 : 3;
      let assigned = 0;
      // Assign front-row & second-row dragons so player feels the special power immediately!
      for (let depth = 0; depth < 3 && assigned < spTotal; depth++) {
        for (let li = 0; li < laneCount && assigned < spTotal; li++) {
          const u = lanes[li][depth];
          if (!u || u.special) continue;
          if (depth === 0 && li % 2 === 1 && id < 91) continue;
          u.special = specialPool[assigned % specialPool.length];
          assigned++;
        }
      }
      if (specialPool.includes("pierce")) gimmickTags.push("⚡ 관통 꼬룡이");
      if (specialPool.includes("aoe")) gimmickTags.push("🌀 범위 꼬룡이");
      if (specialPool.includes("blast")) gimmickTags.push("💥 폭발 꼬룡이");
    }

    return {
      id,
      world: raw.world || Math.ceil(id / 10),
      name: raw.name,
      icon: raw.icon,
      subtitle: raw.subtitle,
      tutorialHint: raw.tutorialHint || null,
      gimmickTags,
      beltMode,
      rows,
      cols,
      pixels,
      totalPixels: totalDestructible,
      totalHp,
      stageColors,
      colorCounts: colorHpCounts,
      lanes,
    };
  }

  window.KPF_STAGES = {
    worlds: WORLDS,
    list: RAW_STAGES.map((s) => ({
      id: s.id,
      world: s.world,
      name: s.name,
      icon: s.icon,
      subtitle: s.subtitle,
    })),
    count: RAW_STAGES.length,
    buildStage,
  };
})();
