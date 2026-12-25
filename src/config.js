// ============================================================================
// 꼬룡이 픽셀 플로우 3D (Kkoryong Pixel Flow 3D) — Central Commercial Config
// ============================================================================
(function () {
  "use strict";

  const KPF_CONFIG = {
    meta: {
      title: "꼬룡이 큐브 팝 3D",
      titleEn: "Kkoryong Cube Pop 3D",
      studio: "ORCA LAB",
      version: "4.3.1",
      defaultLang: "ko",
      adsEnabled: false,
    },

    // 4형제 실제 3D 바디 컬러 100% 일치 매핑 + 5~6색 보조 보석 드론
    colors: {
      blue: {
        id: "blue",
        charId: "kkoryong",
        isDragon: true,
        name: "꼬룡이",
        colorName: "하늘",
        hex: 0x38bdf8,
        cssHex: "#38bdf8",
        darkCss: "#0284c7",
        emissive: 0x075985,
        podRim: 0xe0f2fe,
        projectile: "orb",
        sprites: {
          front: "assets/kkoryong/kkoryong.png",
          side: "assets/kkoryong/kkoryong_side.png",
          back: "assets/kkoryong/kkoryong_back.png",
        },
      },
      pink: {
        id: "pink",
        charId: "gwiryeong",
        isDragon: true,
        name: "귀룡이",
        colorName: "핑크",
        hex: 0xf472b6,
        cssHex: "#f472b6",
        darkCss: "#db2777",
        emissive: 0x831843,
        podRim: 0xfce7f3,
        projectile: "star",
        sprites: {
          front: "assets/kkoryong/gwiryeong.png",
          side: "assets/kkoryong/gwiryeong_side.png",
          back: "assets/kkoryong/gwiryeong_back.png",
        },
      },
      purple: {
        id: "purple",
        charId: "naryong",
        isDragon: true,
        name: "나룡이",
        colorName: "보라",
        hex: 0xa78bfa,
        cssHex: "#a78bfa",
        darkCss: "#7c3aed",
        emissive: 0x4c1d95,
        podRim: 0xfef08a, // 나룡이 수면모자 노란 포인트!
        projectile: "bubble",
        sprites: {
          front: "assets/kkoryong/naryong.png",
          side: "assets/kkoryong/naryong_side.png",
          back: "assets/kkoryong/naryong_back.png",
        },
      },
      orange: {
        id: "orange",
        charId: "ttungryong",
        isDragon: true,
        name: "뚱룡이",
        colorName: "주황",
        hex: 0xfb923c,
        cssHex: "#fb923c",
        darkCss: "#ea580c",
        emissive: 0x7c2d12,
        podRim: 0xffedd5,
        projectile: "donut", // 뚱룡이 시그니처 3D 도넛탄!
        sprites: {
          front: "assets/kkoryong/ttungryong.png",
          side: "assets/kkoryong/ttungryong_side.png",
          back: "assets/kkoryong/ttungryong_back.png",
        },
      },
      green: {
        id: "green",
        charId: "emerald_drone",
        isDragon: false,
        name: "에메랄드 포드",
        colorName: "초록",
        hex: 0x22c55e,
        cssHex: "#22c55e",
        darkCss: "#15803d",
        emissive: 0x14532d,
        podRim: 0xdcfce7,
        projectile: "gem",
        icon: "💚",
      },
      yellow: {
        id: "yellow",
        charId: "sun_drone",
        isDragon: false,
        name: "골드 포드",
        colorName: "노랑",
        hex: 0xfacc15,
        cssHex: "#facc15",
        darkCss: "#ca8a04",
        emissive: 0x713f12,
        podRim: 0xfef9c3,
        projectile: "gem",
        icon: "⭐",
      },
    },

    // 코어 컨베이어 & 슬롯 밸런스 (V4.3.0 즉시 타격 · 초고속 페이스 · 빈 시간 0 — 전부 config 제어!)
    gameplay: {
      conveyorMaxCapacity: 5,       // 컨베이어 동시 탑승 최대 수
      conveyorSpeed: 17.2,          // ★ 월드 유닛/초 (타겟 구간 기본 속도 상향!)
      earlyStageBoostMaxStage: 5,   // ★ Lv.1~5 초반 스테이지 첫인상 쫀쫀 가속 구간
      earlyStageSpeedMult: 1.26,    // ★ Lv.1~5 추가 속도 배율 (17.2 × 1.26 ≈ 21.7!)
      podEntrySec: 0.05,            // ★ 탑승 착지 대기시간 최소화 (즉시 가동!)
      instantSpawnNearTarget: true, // ★ 초반 슬로우 스타트 제거: 벨트 비었을 때 첫 타겟 직전에 즉시 스폰!
      instantSnapLeadDist: 0.25,    // 첫 타겟 바로 앞 리드 거리(월드 유닛)
      conveyorFastPassMult: 3.40,   // ★ 맞출 블록 없는 빈 구간 초고속 패스 배속 (멍 때림 0!)
      conveyorFastPassLookAhead: 0.85, // 앞쪽 타겟 감지 거리 (직전까지 터보 유지!)
      conveyorFastPassAccel: 32.0,  // 기본속도↔고속패스 즉각 가감속 비율
      minPodSpacing: 1.65,          // 컨베이어 위 포드 간 쫀쫀한 간격
      fireCooldownSec: 0.032,       // ★ "타다다닥!" 초고속 연사 간격 (블록 건너뜀 0!)
      projectileSpeed: 68.0,        // ★ 초고속 탄환 (쏘자마자 즉시 팡!)
      baseWaitingSlots: 5,          // 기본 대기 슬롯 5칸
      maxWaitingSlots: 6,           // +1 슬롯 부스터 사용 시 6칸
      queueLanes: 4,                // 하단 대기열 4열
      comboWindowSec: 0.95,         // 연속 명중 음계 상승 유지 시간
      idleHintEmptyBeltSec: 0.50,   // 벨트가 비었을 때 유도 대기(초)
      idleHintBusyBeltSec: 2.00,    // 운행 중 손가락 멈춤 유도 대기(초)
      autoBoardEnabled: false,      // ★ OFF: 유저가 직접 탭할 때만 출격! (자동 진행 금지)
      autoBoardDelaySec: 0.55,      // ★ 벨트 빈 후 자동 탑승 대기 간격(초)
      autoBoardRequireFirstTapOnLv1: true, // Lv.1 첫 1탭 튜토는 유저가 직접 누르도록 보호!
      spoilerFreeFromStage: 4,      // Lv.4부터 정답 칩(🎯발사/🔒안쪽) 제거 → 진짜 두뇌 퍼즐!
      // 진행 체감 & 실시간 골드 보상 (깰 때마다 쑥쑥 차는 느낌!)
      progressCurveGamma: 0.78,     // 진행 바 시각화 커브 (<1.0: 초반·콤보마다 쑥쑥 오르는 체감!)
      perBlockCoin: 1,              // 블록 1개 파괴할 때마다 즉시 +1🪙 적립!
      comboCoinThreshold: 3,        // 3연쇄 이상부터 추가 콤보 보너스 골드!
      comboBonusCoinStep: 2,        // 3연쇄+ 매 타격 추가 +2🪙 (6연쇄+ +4🪙)
      lineClearBonusCoins: 15,      // 1줄 클리어 즉시 +15🪙 보너스!
      clearCoinBase: 65,
      clearCoinPerStage: 15,
      startCoins: 150,
    },

    // =========================================================================
    // V4.0.0 7단계 100스테이지 기믹 커리큘럼 & 밸런스 (전부 config 제어 · 하드코딩 금지!)
    //   1~15판: 기본 (색 2~3개, 도넛→사각→별→하트, 기믹 0)
    //  16~30판: 새 블록 (🧊 얼음 2타 + 🎁 덮인 블록 한 겹 벗기기)
    //  31~45판: 장애물 (🔩 강철 못 깸·우회 + 🔑 열쇠 & 🔒 자물쇠)
    //  46~60판: 벨트 변화 (⚡ 고속 / 🔄 역방향 / 🎨 특정 색만 발사)
    //  61~75판: 위협 (💣 폭탄 카운트다운 + 🦠 번지는 블록 분노훅!)
    //  76~90판: 특수 꼬룡이 (⚡ 관통 / 🌀 범위 / 💥 폭발 발사)
    //  91~100판: 보스·조합 (👑 HP 큰 보스 블록 + 앞 기믹 전부 조합)
    // =========================================================================
    gimmicks: {
      basicEndStage: 15,            // 1~15판: 기본 (2~3색, 기믹 없음)
      iceUnlockStage: 16,           // 16~30판: 🧊 2타 얼음 블록
      coveredUnlockStage: 21,       // 21~30판: 🎁 덮인 블록 (한 겹 벗기기)
      steelUnlockStage: 31,         // 31~45판: 🔩 강철 블록 (파괴 불가·우회)
      keyLockUnlockStage: 37,       // 37~45판: 🔑 열쇠 + 🔒 자물쇠
      beltModUnlockStage: 46,       // 46~60판: 벨트 변화 (46~50 고속, 51~55 역방향, 56~60 특정색)
      bombUnlockStage: 61,          // 61~75판: 💣 폭탄 블록 (출격 카운트다운)
      spreadUnlockStage: 67,        // 67~75판: 🦠 번지는 블록 (빨리 안 깨면 퍼짐 = 분노훅!)
      specialUnlockStage: 76,       // 76~90판: 특수 꼬룡이 (76~80 관통, 81~85 범위, 86~90 폭발)
      bossUnlockStage: 91,          // 91~100판: 👑 HP 큰 보스 블록 + 전 기믹 조합

      // 벨트 변화 파라미터
      beltFastSpeedMult: 1.48,      // ⚡ 고속 벨트 배속
      colorFilterIntervalSec: 4.2,  // 🎨 특정 색만 발사 허용 전환 주기(초)

      // 위협(분노훅) 파라미터
      bombBaseTurns: 8,             // 💣 폭탄 기본 카운트다운(출격 횟수)
      bombMinTurns: 6,              // 💣 고난도 폭탄 최소 카운트다운
      spreadEveryLaunches: 3,       // 🦠 번지는 블록이 매 N회 출격마다 인접 칸 감염!
      spreadFailLimit: 6,           // 🦠 보드에 번지는 블록이 6개 이상 되면 오염 패배!
      spreadMaxNewPerWave: 1,       // 한 파동에 최대 1칸씩 깔끔하게 확산 (긴장감 + 공정성)

      // 특수 꼬룡이 파라미터
      pierceExtraHits: 2,           // ⚡ 관통 발사: 앞 블록 뒤로 최대 2칸 추가 관통!
      aoeRadius: 1,                 // 🌀 범위 발사: 십자(+) 4방향 인접 1칸 추가 타격!
      blastRadius: 1,               // 💥 폭발 발사: 3×3 전방향 8칸 대폭발!

      // 보스 블록 파라미터 (91~100판)
      bossBaseHp: 10,               // Lv.91 보스 HP
      bossHpPerStage: 2,            // 스테이지마다 +2 HP (Lv.100 = HP 28!)
    },

    // V4.3.0 저채도 파스텔 보케 · 꼬룡이 마을 스튜디오 배경 (블록이 3배 또렷하게 튐!)
    worldThemes: {
      1:  "pastel_sky",
      2:  "pastel_sky",
      3:  "pastel_mint",
      4:  "pastel_mint",
      5:  "pastel_lavender",
      6:  "pastel_lavender",
      7:  "pastel_peach",
      8:  "pastel_peach",
      9:  "pastel_twilight",
      10: "pastel_twilight",
    },

    // 수익화 부스터 3종 (코인 또는 보상형 광고로 발동)
    boosters: {
      extra_slot: {
        id: "extra_slot",
        name: "+1 슬롯",
        icon: "🔓",
        coinCost: 80,
        desc: "이번 판 대기 슬롯을 6칸으로 확장!",
      },
      color_bomb: {
        id: "color_bomb",
        name: "컬러 폭탄",
        icon: "💣",
        coinCost: 100,
        clearCount: 14,
        desc: "보드 외곽 픽셀 14개를 즉시 폭발 청소!",
      },
      shuffle: {
        id: "shuffle",
        name: "대기열 섞기",
        icon: "🔀",
        coinCost: 60,
        desc: "하단 대기열을 유리한 색으로 재배치!",
      },
    },

    // 3D 스튜디오 렌더링 파라미터 (V4.3.0 보드 확대·중앙집중 + 블록 밑 부드러운 접촉 그림자!)
    graphics: {
      pixelRatioMax: 2.0,
      toneExposure: 0.82,
      cubeSize: 0.72,
      cubeGap: 0.78,
      cubeHeight: 0.64,
      cubeBevel: 0.08,
      trackMargin: 1.48,
      trackWidth: 1.46,
      cameraFov: 36,
      cameraPadX: 1.05,             // ★ 좌우 벨트·코너 롤러 안 잘리면서 최대한 크게!
      cameraPadZ: 1.02,             // ★ 상하 여백 축소 → 위아래 빈 공간 최소화!
      cameraFitZoom: 0.93,          // ★ 보드 중앙 확대 계수 (4면 벨트 100% 노출 + 중앙 꽉 참!)
      cameraMinDist: 11.8,          // ★ 초반 작은 보드도 시원하게 크게 보이도록!
      cameraLookY: 0.08,
      cameraLookZ: 0.14,
      cubeContactShadows: true,     // ★ 블록 밑 부드러운 접촉 그림자 → 탱글한 입체감!
      cubeContactShadowOpacity: 0.44,
      cubeContactShadowScale: 1.12,
      pedestalStyle: "pastel_ceramic", // 깨끗한 파스텔 세라믹 받침대 (블록 색감 강조!)
      maxShards: 260,
      studioPedestal: true,
      boardGridOverlay: true,
      conveyorLedCount: 16,
      cubeGlossTop: true,
    },

    // =========================================================================
    // V1.2.1 쾌감(Juice) 중앙 튜닝 설정 — 하드코딩 금지! 과하면 여기서 바로 조절
    // =========================================================================
    juice: {
      // 1. 매 타격 쾌감 (블록 1개마다 작은 펀치 스쿼시 + 그 색 파편 2~3개 + 쫀득한 "팡/촥" & 피치 상승)
      fireCooldownSec: 0.032,       // ★ "타다다닥!" 연사 간격 (config 동기화!)
      hitSquashSec: 0.052,          // 블록 1개 맞을 때마다 확실히 보이는 작은 펀치 스쿼시(초)
      hitPopSec: 0.044,             // 스쿼시 직후 팡! 터지는 시간(초)
      hitSquashScaleXZ: 1.38,       // 타격 시 가로 찌그러짐 펀치 배율
      hitSquashScaleY: 0.36,        // 타격 시 세로 납작 펀치 배율
      hitFlashMix: 0.26,            // 과노출 방지: 절제된 틴트 (화면 허옇게 뜸 100% 금지!)
      hitSparkCount: 3,             // 블록 맞을 때 그 색 파편 2~3개 톡!
      shatterCount: 3,              // 블록 깨질 때 그 색 파편 3개 톡!
      shatterSpeed: 3.9,            // 파편 확산 속도
      hitPitchStep: 0.055,          // 연속 타격 시 "따-다-다-닥" 피치 상승 폭
      hitMaxPitchSteps: 12,         // 피치 상승 최대 단계
      hitMinGapMs: 18,              // 빠른 연사에서도 매 타격음이 씹히지 않는 최소 간격(ms)
      revealChimeMinGapMs: 180,     // 레이어 열림 "짠/반짝" 보상음 최소 간격(ms)
      comboShimmerGain: 0.16,       // 연쇄 3+ 올라갈수록 추가되는 따뜻한 하모닉 배음 볼륨!
      popStarChance: 0.55,          // 파괴 시 황금 별/코인 톡 튀어오를 확률 (콤보 시 추가 가산)
      popStarHeight: 2.35,          // 별/코인 튀어오르는 높이
      popStarDur: 0.62,             // 별/코인 체공 시간(초)
      muzzleFlashDur: 0.075,        // 3D 총구 섬광 지속 시간(초)
      muzzleFlashScale: 1.0,        // 총구 섬광 크기 배율
      podRecoilDist: 0.30,          // 발사 시 총열 반동 거리
      podBounceAmp: 0.24,           // 발사 시 꼬룡이 신나는 반동 바운스 진폭
      fastPassTiltRad: 0.14,        // 빈 구간 고속 패스 시 꼬룡이 신나는 전진 기울기(라디안)

      // 1-B. "겉부터 깬다" 3D 시각 직관화 (안쪽 잠김 vs 바깥 노출 + 열림 팝업!)
      innerLockedShade: 0.62,       // 아직 못 쏘는 안쪽 블록 명도 (색은 읽히되 확실히 그늘져 잠긴 느낌!)
      innerLockedDesat: 0.22,       // 안쪽 블록 채도 살짝 낮춤 (바깥 블록만 쨍하게 돋보임!)
      innerLockedScaleY: 0.66,      // 안쪽 블록 한 단 낮게 가라앉음 (바깥 껍질이 볼록 튀어나와 보임!)
      outerRevealSec: 0.28,         // 바깥 깨져서 안쪽 블록이 열릴 때 "퐁!" 밝아지는 연출 시간(초)
      outerRevealPopHeight: 0.24,   // 열릴 때 위로 톡 튀어오르는 높이
      outerRevealSparkCount: 2,     // 열릴 때 작은 반짝이 수

      // 2. 라인 클리어 & 콤보 쾌감 (Line Flash + Micro Zoom + Hit-Slow)
      lineMinPixels: 2,             // 라인 클리어로 인정할 최소 초기 픽셀 수
      lineFlashDur: 0.36,           // 3D 라인 플래시 스윕 지속 시간(초)
      lineFlashOpacity: 0.78,       // 라인 플래시 최대 투명도 (과노출 금지)
      lineFlashSparkles: 10,        // 라인 클리어 시 양옆으로 튀는 별빛 파편 수
      lineClearZoomPunch: 1.08,     // 라인 클리어 시 미세 카메라 줌인 강도 (월드 유닛 오프셋)
      lineClearZoomDur: 0.26,       // 줌 복귀 시간(초)
      lineClearSlowSec: 0.14,       // 라인 클리어 순간 미세 슬로우 강조 시간(초)
      lineClearSlowScale: 0.40,     // 슬로우 배속 (0.40 = 40% 속도)
      shakeHitPower: 0.065,         // 블록 파괴 시 미세 흔들림 강도
      shakeHitDur: 0.055,           // 블록 파괴 시 흔들림 시간(초)
      shakeLineClearPower: 0.24,    // 라인 클리어 시 묵직한 흔들림 강도
      shakeLineClearDur: 0.22,      // 라인 클리어 흔들림 시간(초)

      // 3. 긴장 = 분노 훅 (대기 슬롯 4칸 / 5칸)
      danger4BeepIntervalSec: 1.15, // 4/5 칸일 때 긴박한 삐빅 간격(초)
      danger5BeepIntervalSec: 0.50, // 5/5 실패 직전 빠른 삐비빅 간격(초)
      dangerVignette4Opacity: 0.22, // 4/5 가장자리 빨강 비네트 강도
      dangerVignette5Opacity: 0.38, // 5/5 가장자리 빨강 비네트 강도

      // 4. 벨트 탑승 & 발사 강조 피드백
      boardingSparkleCount: 10,     // 벨트 착지 시 반짝 스파클 수
      boardingBounce: 1.18,         // 탑승 착지 시 신나는 점프 바운스
      podFiringGlowSec: 0.36,       // 발사 후 포드 네온 오라 유지 시간(초)
      podFiringScaleBoost: 1.09,    // 발사 중인 꼬룡이 강조 확대 배율

      // 5. 클리어(쇼츠 썸네일 피날레) & 가벼운 실패 모멘트
      victoryDelayModalSec: 2.40,   // 클리어 후 4형제 댄스+폭죽 감상 시간(초) — 쇼츠 썸네일 피날레!
      victoryFireworkWaves: 6,      // 클리어 3D 폭죽 연발 횟수
      victoryFireworkIntervalSec: 0.28, // 폭죽 발사 간격(초)
      victoryFireworkParticles: 16, // 폭죽 1발당 3D 컬러 파티클 수
      victoryDanceAmp: 0.44,        // 4형제 승리 점프 댄스 높이

      // 6. V3.0.0 집중형 청량 1타 ASMR 볼륨 & 모바일 햅틱 (3겹 소음 제거!)
      hapticEnabled: true,
      hapticHitMs: 7,               // 블록 깨질 때 버블랩 미세 진동(ms)
      hapticLineClearMs: 22,        // 라인 클리어 묵직한 진동(ms)
      hapticVictoryPattern: [18, 45, 28, 45, 42],
      maxSimultaneousPops: 6,       // 빠른 "타다다닥" 연사에도 씹히지 않는 ASMR Voice Cap!
      sfxVolumes: {
        launch: 0.38,
        boarding: 0.34,
        shoot: 0.22,      // ★ 리듬감 있는 짧은 "슝/탁" 발사음 (ASMR 그루브!)
        impact: 0.0,      // 과한 3중 겹침 방지
        pop: 0.66,        // ★ 쫀득한 "팡/촥" 메인 ASMR (연쇄 피치 상승!)
        layerReveal: 0.44,// ★ 안쪽 레이어 열릴 때 "짠/반짝" 보상음!
        iceCrack: 0.60,   // 🧊 얼음 갑옷 파삭! 깨짐음
        keyUnlock: 0.68,  // 🔑 열쇠 자물쇠 해금 챠임
        lineBoom: 0.58,   // 라인 클리어 쾌감 울림
        unitClear: 0.38,
        slotPark: 0.30,
        dangerBeep: 0.40, // 4/5, 5/5 긴박 경고음
        oops: 0.44,
        firework: 0.50,
        victory: 0.68,    // 승리 큰 만족 코드 + 팡파르!
        booster: 0.48,
      },
    },

    audio: {
      enabled: true,
      bgmEnabled: true,
      sfxEnabled: true,
      masterVolume: 0.80,
      bgmVolume: 0.17,              // ★ SFX가 주인공! 코지 BGM은 가볍고 낮게 깔림
      bgmDuckVolume: 0.05,          // 라인클리어/승리 시 BGM 자동 덕킹
      bgmDangerRate4: 1.06,         // ★ 슬롯 4칸 차면 BGM 살짝 조여서 긴장감!
      bgmDangerRate5: 1.12,         // ★ 슬롯 5칸 위기 시 한 단계 더 조임!
      assets: {
        asmr_pop_clean: "assets/audio/asmr_pop_clean.mp3",
        ice_crack: "assets/audio/ice_crack.mp3",
        key_unlock: "assets/audio/key_unlock.mp3",
        hit_wood: "assets/audio/hit_wood.mp3",
        pop_jelly: "assets/audio/pop_jelly.mp3",
        shoot_toy: "assets/audio/shoot_toy.mp3",
        boarding_chime: "assets/audio/boarding_chime.mp3",
        line_clear_boom: "assets/audio/line_clear_boom.mp3",
        danger_beep: "assets/audio/danger_beep.mp3",
        oops_boing: "assets/audio/oops_boing.mp3",
        firework_pop: "assets/audio/firework_pop.mp3",
        victory_fanfare: "assets/audio/victory_fanfare.mp3",
        puzzle_bgm_focus: "assets/audio/puzzle_bgm_focus.mp3",
      },
    },

    storageKey: "kkoryong_pixel_flow_save_v1",
  };

  window.KPF_CONFIG = KPF_CONFIG;
})();
