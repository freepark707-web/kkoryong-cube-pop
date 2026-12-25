// ============================================================================
// 꼬룡이 픽셀 플로우 3D — Main Controller, Tactile UI & Debug/Shorts Hooks
// ============================================================================
(function () {
  "use strict";

  const cfg = window.KPF_CONFIG;
  const stagesApi = window.KPF_STAGES;
  const canvas = document.getElementById("game-canvas");

  // HUD
  const btnStages = document.getElementById("btn-stages");
  const hudStageIcon = document.getElementById("hud-stage-icon");
  const hudStageName = document.getElementById("hud-stage-name");
  const hudProgressFill = document.getElementById("hud-progress-fill");
  const hudProgressText = document.getElementById("hud-progress-text");
  const hudCoins = document.getElementById("hud-coins");
  const btnBgm = document.getElementById("btn-bgm");
  const btnMute = document.getElementById("btn-mute");
  const btnRestart = document.getElementById("btn-restart");
  const comboPill = document.getElementById("combo-pill");
  const comboNum = document.getElementById("combo-num");
  const lineClearBanner = document.getElementById("line-clear-banner");
  const victoryBanner = document.getElementById("victory-banner");
  const victoryBannerReward = document.getElementById("victory-banner-reward");
  const dangerVignette = document.getElementById("danger-vignette");
  const gimmickPill = document.getElementById("gimmick-pill");
  const beltPill = document.getElementById("belt-pill");
  const hudBeltLoad = document.getElementById("hud-belt-load");
  const toastMsg = document.getElementById("toast-msg");
  const ruleBanner = document.getElementById("rule-banner");
  const onboardBubble = document.getElementById("onboard-bubble");

  // Deck
  const slotsStatus = document.getElementById("slots-status");
  const waitingSlotsEl = document.getElementById("waiting-slots");
  const queueGridEl = document.getElementById("queue-grid");
  const btnBoostSlot = document.getElementById("btn-boost-slot");
  const btnBoostBomb = document.getElementById("btn-boost-bomb");
  const btnBoostShuffle = document.getElementById("btn-boost-shuffle");

  const gameShell = document.getElementById("game-shell");
  // Modals
  const stageModal = document.getElementById("stage-modal");
  const btnCloseStages = document.getElementById("btn-close-stages");
  const stageProgressSub = document.getElementById("stage-progress-sub");
  const worldTabsEl = document.getElementById("world-tabs");
  const stageListGrid = document.getElementById("stage-list-grid");
  const victoryModal = document.getElementById("victory-modal");
  const vicIcon = document.getElementById("vic-icon");
  const vicTitle = document.getElementById("vic-title");
  const vicSub = document.getElementById("vic-sub");
  const vicCoins = document.getElementById("vic-coins");
  const btnNextStage = document.getElementById("btn-next-stage");
  const btnReplayVic = document.getElementById("btn-replay-vic");
  const rescueModal = document.getElementById("rescue-modal");
  const rescueSub = document.getElementById("rescue-sub");
  const btnRescueCoinSlot = document.getElementById("btn-rescue-coin-slot");
  const btnRescueCoinBomb = document.getElementById("btn-rescue-coin-bomb");
  const btnRescueRetry = document.getElementById("btn-rescue-retry");
  const brandSplash = document.getElementById("brand-splash");
  const btnStartPlay = document.getElementById("btn-start-play");

  if (btnStartPlay && brandSplash) {
    btnStartPlay.addEventListener("click", () => {
      audio.unlock();
      audio.playLaunch();
      brandSplash.classList.add("hidden");
      if (engine && typeof engine.setGameplayActive === "function") {
        engine.setGameplayActive(true);
      }
    });
  }

  const jCfg = cfg.juice || {};
  const audio = new window.KPFAudio(cfg.audio, jCfg);
  const monetization = new window.KPFMonetization();
  const renderer = new window.KPFRenderer3D(canvas, cfg);
  renderer.onFireworkPop = () => audio.playFirework();

  // Immediately unlock & preload all ElevenLabs ASMR buffers + Cozy BGM on the very first touch!
  const unlockOnce = () => {
    audio.unlock();
    window.removeEventListener("pointerdown", unlockOnce, true);
    window.removeEventListener("keydown", unlockOnce, true);
  };
  window.addEventListener("pointerdown", unlockOnce, true);
  window.addEventListener("keydown", unlockOnce, true);

  if (dangerVignette) {
    dangerVignette.style.setProperty("--vig-4-op", String(jCfg.dangerVignette4Opacity != null ? jCfg.dangerVignette4Opacity : 0.22));
    dangerVignette.style.setProperty("--vig-5-op", String(jCfg.dangerVignette5Opacity != null ? jCfg.dangerVignette5Opacity : 0.38));
  }

  let toastTimer = null;
  let lineBannerTimer = null;
  let victoryModalTimer = null;
  let lastRenderedCombo = 0;
  let lastRenderedPct = -1;
  let lastRenderedCoins = -1;
  let hoveredLaneColor = null;
  function showToast(txt) {
    if (!toastMsg) return;
    toastMsg.textContent = txt;
    toastMsg.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastMsg.classList.add("hidden"), 1800);
  }

  function showLineClearBanner(count) {
    if (!lineClearBanner) return;
    lineClearBanner.textContent = count >= 2 ? `⚡ 라인 클리어 ×${count}!!` : "⚡ 라인 클리어!!";
    lineClearBanner.classList.remove("hidden", "show-pop");
    void lineClearBanner.offsetWidth; // trigger CSS animation cleanly
    lineClearBanner.classList.add("show-pop");
    if (lineBannerTimer) clearTimeout(lineBannerTimer);
    lineBannerTimer = setTimeout(() => {
      lineClearBanner.classList.add("hidden");
      lineClearBanner.classList.remove("show-pop");
    }, 1080);
  }

  function getSpriteSrc(colorKey) {
    const c = cfg.colors[colorKey];
    if (!c || !c.sprites) return null;
    const key = c.sprites.front;
    return (window.KPF_SPRITE_DATA && window.KPF_SPRITE_DATA[key]) || key;
  }

  function loadMetaFromStorage() {
    try {
      const raw = localStorage.getItem(cfg.storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveMetaToStorage(meta) {
    try {
      localStorage.setItem(cfg.storageKey, JSON.stringify(meta));
    } catch (_) {}
  }

  let engine = null;
  engine = new window.KPFEngine(cfg, stagesApi, {
    onStageLoaded: (board, state) => {
      if (victoryModalTimer) {
        clearTimeout(victoryModalTimer);
        victoryModalTimer = null;
      }
      lastRenderedCombo = 0;
      if (gameShell) gameShell.dataset.world = String(state.stageWorld || 1);
      audio.setWorldBgm(state.stageWorld || 1);
      renderer.loadStage(board, state);
      victoryModal.classList.add("hidden");
      rescueModal.classList.add("hidden");
      if (victoryBanner) victoryBanner.classList.add("hidden");
      if (lineClearBanner) lineClearBanner.classList.add("hidden");
      if (dangerVignette) dangerVignette.classList.remove("level-4", "level-5");
      monetization.gameplayStart();
    },
    onSound: (name, arg) => {
      if (name === "launch") audio.playLaunch();
      else if (name === "boarding") audio.playBoarding();
      else if (name === "shoot") audio.playShoot();
      else if (name === "impact") audio.playHitImpact(arg || 0);
      else if (name === "pop") audio.playPixelPop(arg || 0);
      else if (name === "layer_reveal") audio.playLayerReveal();
      else if (name === "ice_crack") audio.playIceCrack();
      else if (name === "cover_peel") audio.playCoverPeel();
      else if (name === "key_unlock") audio.playKeyUnlock();
      else if (name === "bomb_explode") audio.playBombExplode();
      else if (name === "spread_grow") audio.playSpreadGrow();
      else if (name === "special_blast") audio.playSpecialBlast();
      else if (name === "boss_hit") audio.playBossHit();
      else if (name === "line_clear") audio.playLineClear();
      else if (name === "unit_clear") audio.playUnitClear();
      else if (name === "slot_park") audio.playSlotPark(!!arg);
      else if (name === "danger_beep") audio.playDangerBeep(!!arg);
      else if (name === "oops") audio.playOops();
      else if (name === "error") audio.playError();
      else if (name === "booster") audio.playBooster();
      else if (name === "firework") audio.playFirework();
      else if (name === "victory") audio.playVictory();
    },
    onVfx: (type, d) => {
      if (type === "pixel_hit") renderer.spawnHitSparks(d.x, d.y, d.z, d.color);
      else if (type === "pixel_reveal") renderer.spawnRevealSpark(d.x, d.y, d.z, d.color);
      else if (type === "ice_crack") renderer.spawnIceCrack(d.x, d.y, d.z);
      else if (type === "cover_peel") renderer.spawnCoverPeel(d.x, d.y, d.z, d.color);
      else if (type === "key_unlock") renderer.spawnKeyUnlock(d.x, d.y, d.z);
      else if (type === "pierce_beam") renderer.spawnPierceBeam(d.x1, d.z1, d.x2, d.z2, d.color);
      else if (type === "aoe_ring") renderer.spawnAoeRing(d.x, d.y, d.z, d.color);
      else if (type === "blast_boom") renderer.spawnBlastBoom(d.x, d.y, d.z, d.color);
      else if (type === "spread_ooze") renderer.spawnSpreadOoze(d.x, d.y, d.z);
      else if (type === "pixel_shatter") renderer.spawnPixelShatter(d.x, d.y, d.z, d.color, d.combo || 1);
      else if (type === "boarding_sparkle") renderer.spawnBoardingSparkle(d.x, d.z, d.color);
      else if (type === "launch_ring" || type === "pod_clear") renderer.spawnPopRing(d.x, d.z, d.color, 1.35, 0.32);
      else if (type === "muzzle") renderer.spawnPopRing(d.x, d.z, d.color, 0.52, 0.12);
      else if (type === "aim_beam") renderer.spawnAimBeam(d.x1, d.z1, d.x2, d.z2, d.color);
    },
    onKeysUnlocked: (cnt) => {
      showToast(`🔑 열쇠 해제! 자물쇠 블록 ${cnt}개가 열렸습니다!`);
    },
    onSpreadGrow: (cnt, limit) => {
      showToast(`🦠 번지는 블록이 퍼졌어요! (${cnt}/${limit}) 빨리 깨세요!`);
    },
    onBossDefeated: () => {
      showToast(`👑 보스 블록 격파!! 나머지 블록을 마무리하세요!`);
    },
    onLineClear: (d) => {
      renderer.spawnLineFlash(d.axis, d.x, d.z, d.span, d.color);
      showLineClearBanner(d.lineClearsCount || 1);
    },
    onVictory: (st) => {
      monetization.happyTime();
      monetization.gameplayStop();
      renderer.startVictoryCelebration();
      if (victoryBanner) {
        if (victoryBannerReward) victoryBannerReward.textContent = `+${st.lastClearReward} 🪙`;
        victoryBanner.classList.remove("hidden");
      }
      vicIcon.textContent = st.stageIcon;
      vicTitle.textContent = `${st.stageName} 100% 청소 완료!`;
      vicSub.textContent = `꼬룡이 4형제가 ${st.totalPixels}개의 3D 픽셀을 깔끔하게 정리했습니다!`;
      vicCoins.textContent = `+${st.lastClearReward} 🪙`;
      btnNextStage.classList.toggle("hidden", st.stageId >= stagesApi.count);
      const delayMs = Math.round((jCfg.victoryDelayModalSec != null ? jCfg.victoryDelayModalSec : 1.45) * 1000);
      if (victoryModalTimer) clearTimeout(victoryModalTimer);
      victoryModalTimer = setTimeout(() => {
        if (engine && engine.state && engine.state.status === "victory") {
          victoryModal.classList.remove("hidden");
        }
      }, delayMs);
    },
    onRescueTriggered: (st) => {
      monetization.gameplayStop();
      const rem = st.totalPixels - st.clearedPixels;
      if (st.rescueReason === "bomb_exploded") {
        rescueSub.textContent = `💣 폭탄 카운트다운이 0이 되었어요! 컬러 폭탄으로 폭탄을 해제하고 이어서 깰까요? (남은 ${rem}개)`;
      } else if (st.rescueReason === "spread_overrun") {
        rescueSub.textContent = `🦠 번지는 블록이 보드를 뒤덮었어요! 컬러 폭탄으로 오염을 청소하고 이어서 깰까요? (남은 ${rem}개)`;
      } else {
        rescueSub.textContent = `딱 ${rem}개만 더 깨면 완성! 꼬룡이들과 가볍게 이어서 청소해 볼까요?`;
      }
      if (btnRescueCoinSlot) {
        const slotCost = cfg.boosters.extra_slot.coinCost;
        btnRescueCoinSlot.classList.toggle("hidden", st.maxSlots >= (cfg.gameplay.maxWaitingSlots || 6));
        btnRescueCoinSlot.disabled = st.coins < slotCost;
      }
      if (btnRescueCoinBomb) {
        const bombCost = cfg.boosters.color_bomb.coinCost;
        btnRescueCoinBomb.disabled = st.coins < bombCost;
      }
      rescueModal.classList.remove("hidden");
    },
    onMetaChange: (meta) => saveMetaToStorage(meta),
    onStateChange: () => refreshUI(),
  });

  engine.applySavedMeta(loadMetaFromStorage());

  // --------------------------------------------------------------------------
  // UI Rendering (Waiting Slots + 4-Lane Queue + HUD + Stage Selector)
  // --------------------------------------------------------------------------
  function refreshUI() {
    if (!engine || !engine.state) return;
    const s = engine.state;
    const pct = s.displayProgressPct != null
      ? s.displayProgressPct
      : (s.totalPixels > 0 ? Math.round((s.clearedPixels / s.totalPixels) * 100) : 0);

    hudStageIcon.textContent = s.stageIcon;
    hudStageName.textContent = `Lv.${s.stageId} ${s.stageName}`;
    hudProgressFill.style.width = `${pct}%`;
    hudProgressText.textContent = `${pct}%`;
    if (pct > lastRenderedPct && lastRenderedPct >= 0) {
      hudProgressFill.classList.remove("bar-surge");
      void hudProgressFill.offsetWidth;
      hudProgressFill.classList.add("bar-surge");
    }
    lastRenderedPct = pct;

    hudCoins.textContent = String(s.coins);
    if (s.coins > lastRenderedCoins && lastRenderedCoins >= 0 && hudCoins.parentElement) {
      hudCoins.parentElement.classList.remove("coin-tick");
      void hudCoins.parentElement.offsetWidth;
      hudCoins.parentElement.classList.add("coin-tick");
    }
    lastRenderedCoins = s.coins;

    if (hudBeltLoad && beltPill) {
      const maxCap = cfg.gameplay.conveyorMaxCapacity || 5;
      hudBeltLoad.textContent = `${s.conveyorPods.length} / ${maxCap}`;
      beltPill.classList.toggle("full", s.conveyorPods.length >= maxCap);
    }

    if (s.comboCount >= 3) {
      comboPill.classList.remove("hidden");
      comboPill.classList.toggle("tier-2", s.comboCount >= 6 && s.comboCount < 12);
      comboPill.classList.toggle("tier-3", s.comboCount >= 12);
      const label = s.comboCount >= 12 ? `💥 ${s.comboCount}연쇄 대폭발!!` : s.comboCount >= 6 ? `🔥 ${s.comboCount}연쇄!!` : `🔥 ${s.comboCount}연쇄!`;
      comboPill.innerHTML = label;
      if (s.comboCount !== lastRenderedCombo) {
        lastRenderedCombo = s.comboCount;
        comboPill.classList.remove("pop-tick");
        void comboPill.offsetWidth;
        comboPill.classList.add("pop-tick");
      }
    } else {
      lastRenderedCombo = 0;
      comboPill.classList.add("hidden");
      comboPill.classList.remove("tier-2", "tier-3", "pop-tick");
    }

    // Waiting Slots + 2-Stage Viral Tension Hook (4/5 아슬아슬, 5/5 실패 직전!)
    const filledCount = s.waitingSlots.filter(Boolean).length;
    const isDanger5 = filledCount >= s.maxSlots && s.status === "playing";
    const isDanger4 = !isDanger5 && filledCount === s.maxSlots - 1 && s.status === "playing";
    const isAnyDanger = isDanger4 || isDanger5;

    if (isDanger5) {
      slotsStatus.textContent = `🚨 ${filledCount} / ${s.maxSlots} 실패 직전!`;
    } else if (isDanger4) {
      slotsStatus.textContent = `⚠️ ${filledCount} / ${s.maxSlots} 아슬아슬!`;
    } else {
      slotsStatus.textContent = `${filledCount} / ${s.maxSlots}`;
    }
    slotsStatus.classList.toggle("danger-4", isDanger4);
    slotsStatus.classList.toggle("danger-5", isDanger5);

    waitingSlotsEl.classList.toggle("six-slots", s.maxSlots >= 6);
    waitingSlotsEl.classList.toggle("slots-danger-4", isDanger4);
    waitingSlotsEl.classList.toggle("slots-danger-5", isDanger5);
    if (dangerVignette) {
      dangerVignette.classList.toggle("level-4", isDanger4);
      dangerVignette.classList.toggle("level-5", isDanger5);
    }
    if (typeof audio.setDangerLevel === "function") {
      audio.setDangerLevel(isDanger5 ? 5 : isDanger4 ? 4 : 0);
    }

    const idleHint = s.idleHint || null;
    waitingSlotsEl.innerHTML = "";
    for (let i = 0; i < s.maxSlots; i++) {
      const unit = s.waitingSlots[i];
      const isSlotHint = !!(unit && idleHint && idleHint.source === "slot" && idleHint.index === i);
      const slotBtn = document.createElement("button");
      slotBtn.className =
        "wait-slot" +
        (unit ? " filled" : "") +
        (unit && isAnyDanger ? " danger-slot" : "") +
        (isSlotHint ? " idle-tap-hint" : "");
      slotBtn.dataset.slotIndex = String(i);
      if (unit) {
        const c = cfg.colors[unit.color] || cfg.colors.blue;
        slotBtn.style.background = `linear-gradient(180deg, ${c.cssHex}, ${c.darkCss})`;
        slotBtn.style.borderColor = "#ffffff";
        const spr = getSpriteSrc(unit.color);
        slotBtn.innerHTML = `
          ${isSlotHint ? `<span class="tap-nudge-badge">⚡탭!</span>` : ""}
          ${spr ? `<img src="${spr}" alt="${c.name}" class="slot-char-img" />` : `<span class="slot-drone-ico">${c.icon || "💎"}</span>`}
          <span class="slot-ammo-pill">${unit.ammo}발</span>
        `;
        slotBtn.addEventListener("click", () => {
          audio.unlock();
          const res = engine.launchFromWaitingSlot(i);
          if (!res.ok && res.reason === "conveyor_full") showToast("🚀 벨트가 가득 찼어요! 잠시만요!");
        });
      } else {
        slotBtn.innerHTML = `<span class="slot-empty-num">${i + 1}</span>`;
      }
      waitingSlotsEl.appendChild(slotBtn);
    }

    // Progressive Learning Onboarding (Lv.1: peel outer->inner, Lv.2: double-tap crossfire!)
    const exposedColors = engine.getExposedColors();
    const isLv1Onboard = s.stageId === 1 && !engine.bestStages[1] && s.status === "playing";
    const isLv2Onboard = s.stageId === 2 && !engine.bestStages[2] && s.status === "playing";
    let onboardLaneIdx = -1;
    let onboardColorKey = null;

    if (isLv1Onboard && s.launchesCount === 0) {
      for (let i = 0; i < s.lanes.length; i++) {
        if (s.lanes[i][0] && exposedColors.has(s.lanes[i][0].color)) {
          onboardLaneIdx = i;
          onboardColorKey = s.lanes[i][0].color;
          break;
        }
      }
    } else if (isLv1Onboard && s.launchesCount >= 1 && exposedColors.has("pink")) {
      const pinkOnBelt = s.conveyorPods.some((p) => p.color === "pink");
      if (!pinkOnBelt) {
        for (let i = 0; i < s.lanes.length; i++) {
          const u = s.lanes[i][0];
          if (u && u.color === "pink") {
            onboardLaneIdx = i;
            onboardColorKey = u.color;
            break;
          }
        }
      }
    } else if (isLv2Onboard && s.launchesCount < 2) {
      // Teach tapping 2 different exposed colors in a row for multi-dragon crossfire!
      const alreadyOnBelt = new Set(s.conveyorPods.map((p) => p.color));
      for (let i = 0; i < s.lanes.length; i++) {
        const u = s.lanes[i][0];
        if (u && exposedColors.has(u.color) && !alreadyOnBelt.has(u.color)) {
          onboardLaneIdx = i;
          onboardColorKey = u.color;
          break;
        }
      }
    }

    // Highlight outer target cubes on 3D board during onboarding or idle tap hint!
    if (onboardColorKey) {
      s.highlightColor = onboardColorKey;
    } else if (!hoveredLaneColor) {
      s.highlightColor = idleHint ? idleHint.color : null;
    }

    // Spoiler-Free Strategic Puzzle Mode from Lv.4+ ("다음은 어떻게 하지?" 진짜 두뇌 플레이!)
    const spoilerFreeFrom = (cfg.gameplay && cfg.gameplay.spoilerFreeFromStage) || 4;
    const isSpoilerFree = s.stageId >= spoilerFreeFrom;

    if (ruleBanner) {
      const showRule = s.stageId <= 3 && s.status === "playing" && s.comboCount < 3;
      if (showRule && s.tutorialHint) {
        ruleBanner.textContent = s.tutorialHint;
      }
      ruleBanner.classList.toggle("hidden", !showRule);
    }

    if (gimmickPill) {
      const liveParts = [];
      if (s.bossMaxHp > 0 && s.bossHp > 0) {
        liveParts.push(`👑 보스 HP ${s.bossHp}/${s.bossMaxHp}`);
      }
      if (s.beltMode === "color_filter" && s.beltAllowedColor) {
        const fc = cfg.colors[s.beltAllowedColor];
        liveParts.push(`🎨 발사 허용: ${fc ? fc.colorName : s.beltAllowedColor}`);
        gimmickPill.style.borderColor = fc ? fc.cssHex : "rgba(255,255,255,0.34)";
      } else {
        gimmickPill.style.borderColor = "";
      }
      if (s.spreadCount > 0) {
        liveParts.push(`🦠 오염 ${s.spreadCount}/${s.spreadFailLimit}`);
      }
      const tags = s.gimmickTags || [];
      const displayParts = liveParts.length > 0 ? [...liveParts, ...tags.filter((t) => !t.startsWith("👑") && !t.startsWith("🎨") && !t.startsWith("🦠"))].slice(0, 3) : tags.slice(0, 3);
      const showGim = displayParts.length > 0 && s.stageId > 3 && s.status === "playing" && s.comboCount < 3;
      if (showGim) gimmickPill.textContent = displayParts.join(" · ");
      gimmickPill.classList.toggle("urgent", s.spreadCount >= s.spreadFailLimit - 2 && s.spreadCount > 0);
      gimmickPill.classList.toggle("hidden", !showGim);
    }

    if (onboardBubble) {
      if (onboardLaneIdx >= 0 && onboardColorKey) {
        const oc = cfg.colors[onboardColorKey];
        if (isLv2Onboard) {
          onboardBubble.textContent =
            s.launchesCount === 0
              ? `👆 먼저 ${oc.name} 탭!`
              : `👆 바로 ${oc.name}도 연달아 탭! 두 마리 동시 난사!`;
        } else {
          onboardBubble.textContent =
            s.launchesCount === 0
              ? `👆 ${oc.name} 탭! 밝은 ${oc.colorName} 겉껍질 깨기!`
              : `👆 안쪽 ${oc.colorName} 열렸다! ${oc.name} 탭!`;
        }
        onboardBubble.classList.remove("hidden");
      } else {
        onboardBubble.classList.add("hidden");
      }
    }

    // 4-Lane Launch Queue (with snappy refill pop-in + idle "⚡탭!" nudge!)
    const refilledLane = s.lastRefilledLane;
    s.lastRefilledLane = -1;
    queueGridEl.innerHTML = "";
    for (let laneIdx = 0; laneIdx < s.lanes.length; laneIdx++) {
      const lane = s.lanes[laneIdx];
      const laneEl = document.createElement("div");
      laneEl.className = "queue-lane";

      const front = lane[0] || null;
      const frontBtn = document.createElement("button");
      const canHit = !!(front && exposedColors.has(front.color));
      const isOnboardTarget = laneIdx === onboardLaneIdx;
      const isLaneIdleHint = !isSpoilerFree && !isOnboardTarget && !!(front && idleHint && idleHint.source === "lane" && idleHint.index === laneIdx);
      const isRefilled = !!(front && refilledLane === laneIdx);
      const linkInfo = front && front.linkId ? engine.findLinkedPartner(laneIdx) : { linked: false };
      const specialKind = front && front.special ? front.special : null;
      frontBtn.className =
        "lane-front-btn" +
        (front ? "" : " empty") +
        (!isSpoilerFree && front && canHit ? " can-hit" : !isSpoilerFree && front ? " inner-only" : "") +
        (isOnboardTarget ? " onboard-target" : "") +
        (isLaneIdleHint ? " idle-tap-hint" : "") +
        (linkInfo.linked ? " linked-twin" : "") +
        (linkInfo.linked && !linkInfo.ready ? " linked-blocked" : "") +
        (specialKind ? ` special-dragon special-${specialKind}` : "") +
        (isRefilled ? " lane-refill-pop" : "");
      frontBtn.dataset.laneIndex = String(laneIdx);

      if (front) {
        const c = cfg.colors[front.color] || cfg.colors.blue;
        frontBtn.style.background = `linear-gradient(180deg, ${c.cssHex}, ${c.darkCss})`;
        const spr = getSpriteSrc(front.color);
        const hintChip =
          !isSpoilerFree && !isLaneIdleHint
            ? `<span class="lane-hit-chip ${canHit ? "ready" : "wait"}">${canHit ? "🎯발사" : "🔒안쪽"}</span>`
            : "";
        const fingerHtml = isOnboardTarget ? `<span class="onboard-finger">👆</span>` : "";
        const tapNudgeHtml = isLaneIdleHint ? `<span class="tap-nudge-badge">⚡탭!</span>` : "";
        const linkBadgeHtml = linkInfo.linked
          ? `<span class="link-chain-badge">${linkInfo.ready ? "🔗쌍둥이" : "🔗대기"}</span>`
          : "";
        const specialBadgeHtml = specialKind === "pierce"
          ? `<span class="special-badge pierce">⚡관통</span>`
          : specialKind === "aoe"
          ? `<span class="special-badge aoe">🌀범위</span>`
          : specialKind === "blast"
          ? `<span class="special-badge blast">💥폭발</span>`
          : "";
        frontBtn.innerHTML = `
          ${fingerHtml}
          ${tapNudgeHtml}
          ${linkBadgeHtml}
          ${specialBadgeHtml}
          ${hintChip}
          ${spr ? `<img src="${spr}" alt="${c.name}" class="lane-char-img" />` : `<span class="lane-drone-ico">${c.icon || "💎"}</span>`}
          <span class="lane-ammo-badge">🎯 ${front.ammo}발</span>
        `;
        frontBtn.addEventListener("mouseenter", () => {
          hoveredLaneColor = front.color;
          engine.state.highlightColor = front.color;
        });
        frontBtn.addEventListener("mouseleave", () => {
          hoveredLaneColor = null;
          engine.state.highlightColor = onboardColorKey || null;
        });
        frontBtn.addEventListener("click", () => {
          audio.unlock();
          const res = engine.launchFromLane(laneIdx);
          if (!res.ok && res.reason === "conveyor_full") showToast("🚀 벨트 자리가 부족해요! 잠시만요!");
          else if (!res.ok && res.reason === "link_blocked") showToast("🔗 연결된 쌍둥이 포드 앞을 먼저 비워야 해요!");
          else if (res.ok && !canHit && s.stageId <= 2) {
            showToast(`💡 ${c.colorName} 블록이 안쪽에 숨어있어 대기 슬롯으로 들어갑니다!`);
          }
        });
      } else {
        frontBtn.textContent = "완료 ✓";
        frontBtn.disabled = true;
      }
      laneEl.appendChild(frontBtn);

      // Next preview mini-card behind front dragon (supports ❓ Mystery Pod & 🔗 Twin preview!)
      const nextStrip = document.createElement("div");
      nextStrip.className = "lane-next-strip";
      const nxt = lane[1];
      if (nxt) {
        const chip = document.createElement("span");
        if (nxt.hidden) {
          chip.className = "lane-next-chip mystery-chip";
          chip.title = "미스터리 포드 — 앞줄을 빼면 정체가 공개됩니다!";
          chip.innerHTML = `<span>❓</span><span>미스터리</span>`;
        } else {
          const nc = cfg.colors[nxt.color] || cfg.colors.blue;
          const nSpr = getSpriteSrc(nxt.color);
          const nSpIco = nxt.special === "pierce" ? "⚡" : nxt.special === "aoe" ? "🌀" : nxt.special === "blast" ? "💥" : nxt.linkId ? "🔗" : "";
          chip.className = "lane-next-chip";
          chip.style.background = `linear-gradient(180deg, ${nc.cssHex}, ${nc.darkCss})`;
          chip.title = `다음 차례: ${nc.name} (${nxt.ammo}발)`;
          chip.innerHTML = `${nSpIco}${nSpr ? `<img src="${nSpr}" alt="${nc.name}" class="next-mini-img" />` : `<span>${nc.icon || "💎"}</span>`}<span>${nSpIco ? `${nxt.ammo}발` : `다음 ${nxt.ammo}발`}</span>`;
        }
        nextStrip.appendChild(chip);
      }
      laneEl.appendChild(nextStrip);
      queueGridEl.appendChild(laneEl);
    }

    // Booster buttons state
    btnBoostSlot.disabled = s.maxSlots >= (cfg.gameplay.maxWaitingSlots || 6) || s.coins < cfg.boosters.extra_slot.coinCost;
    btnBoostBomb.disabled = s.status !== "playing" || s.coins < cfg.boosters.color_bomb.coinCost;
    btnBoostShuffle.disabled = s.status !== "playing" || s.coins < cfg.boosters.shuffle.coinCost;
  }

  let selectedModalWorld = 1;
  function renderStageSelector(worldId) {
    const curStageWorld = (engine.state && engine.state.stageWorld) || 1;
    selectedModalWorld = worldId || curStageWorld;
    const worlds = stagesApi.worlds || [];
    const clearedTotal = Object.keys(engine.bestStages || {}).filter((k) => engine.bestStages[k]).length;
    const wInfo = worlds.find((w) => w.id === selectedModalWorld) || { id: selectedModalWorld, name: "" };
    if (stageProgressSub) {
      stageProgressSub.textContent = `클리어 ${clearedTotal} / ${stagesApi.count} · W${wInfo.id} ${wInfo.name}`;
    }

    if (worldTabsEl) {
      worldTabsEl.innerHTML = "";
      for (const w of worlds) {
        const tab = document.createElement("button");
        tab.className = "world-tab" + (w.id === selectedModalWorld ? " active" : "");
        tab.textContent = `${w.icon} W${w.id}`;
        tab.title = `월드 ${w.id}: ${w.name} (Lv.${w.range[0]}~${w.range[1]})`;
        tab.addEventListener("click", () => renderStageSelector(w.id));
        worldTabsEl.appendChild(tab);
      }
    }

    stageListGrid.innerHTML = "";
    const items = stagesApi.list.filter((item) => (item.world || Math.ceil(item.id / 10)) === selectedModalWorld);
    for (const item of items) {
      const btn = document.createElement("button");
      const isActive = engine.state && engine.state.stageId === item.id;
      const isCleared = !!engine.bestStages[item.id];
      btn.className = "stage-tile" + (isActive ? " active" : "") + (isCleared ? " cleared" : "");
      btn.innerHTML = `
        <span class="st-ico">${item.icon}</span>
        <span class="st-lv">Lv.${item.id}${isCleared ? " ✓" : ""}</span>
        <span class="st-nm">${item.name}</span>
      `;
      btn.addEventListener("click", () => {
        audio.unlock();
        stageModal.classList.add("hidden");
        engine.loadStage(item.id);
      });
      stageListGrid.appendChild(btn);
    }
  }

  // --------------------------------------------------------------------------
  // Button Wiring
  // --------------------------------------------------------------------------
  btnStages.addEventListener("click", () => {
    audio.unlock();
    renderStageSelector(engine.state ? engine.state.stageWorld : 1);
    stageModal.classList.remove("hidden");
  });
  btnCloseStages.addEventListener("click", () => stageModal.classList.add("hidden"));

  if (btnBgm) {
    btnBgm.addEventListener("click", () => {
      audio.unlock();
      const bm = audio.toggleBgm();
      btnBgm.classList.toggle("muted", bm);
      showToast(bm ? "🎵 배경음 끔" : "🎵 집중 배경음 켬");
    });
  }

  btnMute.addEventListener("click", () => {
    audio.unlock();
    const sm = audio.toggleSfx();
    btnMute.textContent = sm ? "🔇" : "🔊";
    btnMute.classList.toggle("muted", sm);
    showToast(sm ? "🔇 효과음 끔" : "🔊 ASMR 효과음 켬");
  });

  btnRestart.addEventListener("click", () => {
    audio.unlock();
    engine.loadStage(engine.state.stageId);
    showToast("스테이지를 처음부터 다시 시작합니다!");
  });

  btnBoostSlot.addEventListener("click", () => {
    audio.unlock();
    const res = engine.useExtraSlot(false);
    if (res.ok) showToast("🔓 대기 슬롯이 6칸으로 확장되었습니다!");
  });
  btnBoostBomb.addEventListener("click", () => {
    audio.unlock();
    const res = engine.useColorBomb(false);
    if (res.ok) showToast(`💣 컬러 폭탄! 외곽 픽셀 ${res.cleared}개 즉시 청소!`);
  });
  btnBoostShuffle.addEventListener("click", () => {
    audio.unlock();
    const res = engine.useShuffle(false);
    if (res.ok) showToast("🔀 대기열을 유리한 색으로 재배치했습니다!");
  });

  btnNextStage.addEventListener("click", () => {
    audio.unlock();
    const nextId = Math.min(stagesApi.count, engine.state.stageId + 1);
    engine.loadStage(nextId);
  });
  btnReplayVic.addEventListener("click", () => {
    audio.unlock();
    engine.loadStage(engine.state.stageId);
  });

  if (btnRescueCoinSlot) {
    btnRescueCoinSlot.addEventListener("click", () => {
      audio.unlock();
      const res = engine.useExtraSlot(false);
      if (res.ok) {
        rescueModal.classList.add("hidden");
        showToast("🔓 +1 슬롯 개방! 계속 청소하세요!");
      }
    });
  }
  if (btnRescueCoinBomb) {
    btnRescueCoinBomb.addEventListener("click", () => {
      audio.unlock();
      const res = engine.useColorBomb(false);
      if (res.ok) {
        rescueModal.classList.add("hidden");
        showToast("💣 컬러 폭탄으로 활로를 뚫었습니다!");
      }
    });
  }
  btnRescueRetry.addEventListener("click", () => {
    audio.unlock();
    rescueModal.classList.add("hidden");
    engine.loadStage(engine.state.stageId);
  });

  window.addEventListener("resize", () => renderer.resize());

  // Main Animation Loop
  let lastTs = performance.now();
  function loop(ts) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    engine.update(dt);
    renderer.syncAndRender(engine.state, dt);
  }
  refreshUI();
  requestAnimationFrame(loop);

  // Clean QA & Shorts Director Hook
  window.__KPF_DEBUG__ = {
    cfg,
    stagesApi,
    engine,
    renderer,
    audio,
    monetization,
    refreshUI,
    loadStage: (id) => engine.loadStage(id),
    step(seconds, dt = 0.033) {
      const n = Math.ceil(seconds / dt);
      for (let i = 0; i < n; i++) {
        engine.update(dt);
        renderer.syncAndRender(engine.state, dt);
      }
      refreshUI();
    },
    getSnapshot() {
      const s = engine.state;
      return {
        stageId: s.stageId,
        stageName: s.stageName,
        status: s.status,
        totalPixels: s.totalPixels,
        clearedPixels: s.clearedPixels,
        podsOnBelt: s.conveyorPods.length,
        projectiles: s.projectiles.length,
        hittingPixels: s.hittingPixels.length,
        waitingFilled: s.waitingSlots.filter(Boolean).length,
        maxSlots: s.maxSlots,
        coins: s.coins,
        shotsFired: s.shotsFired,
        comboCount: s.comboCount,
        maxCombo: s.maxCombo,
        lineClearsCount: s.lineClearsCount,
        victoryActive: renderer.victoryActive,
        victoryDancers: renderer.victoryDancers.length,
        shardsCount: renderer.shards.length,
        popStarsCount: renderer.popStars.length,
        lineFlashesCount: renderer.lineFlashes.length,
        fastPassTicks: s.fastPassTicks,
        revealedCount: s.revealedCount,
        idleHint: s.idleHint,
      };
    },
  };
})();
