// ============================================================================
// 꼬룡이 픽셀 플로우 3D — V4.0.0 7-Tier Conveyor & Strategy Puzzle Engine
//   1~15  : Basic (2~3 colors, zero gimmicks)
//   16~30 : 🧊 Ice (2-hit) + 🎁 Covered (1-layer peel)
//   31~45 : 🔩 Steel (indestructible bypass) + 🔑 Key & 🔒 Lock
//   46~60 : Belt Modifiers (⚡ Fast / 🔄 Reverse / 🎨 Color Filter)
//   61~75 : Threats (💣 Bomb countdown + 🦠 Spread overrun hook!)
//   76~90 : Special Dragons (⚡ Pierce / 🌀 AoE / 💥 Blast)
//   91~100: 👑 Boss Block (high HP) + All Gimmicks Combined
// ============================================================================
(function () {
  "use strict";

  class KPFEngine {
    constructor(cfg, stagesApi, hooks = {}) {
      this.cfg = cfg;
      this.stagesApi = stagesApi;
      this.hooks = hooks;
      this.nextEntityId = 1;
      this.coins = cfg.gameplay.startCoins || 150;
      this.unlockedStage = 1;
      this.bestStages = {};
      this.gameplayActive = false;
      this.loadStage(1);
    }

    setGameplayActive(active) {
      this.gameplayActive = !!active;
    }

    getEffectiveConveyorSpeed() {
      const gp = this.cfg.gameplay || {};
      const gCfg = this.cfg.gimmicks || {};
      const base = gp.conveyorSpeed || 15.6;
      const earlyMax = gp.earlyStageBoostMaxStage != null ? gp.earlyStageBoostMaxStage : 5;
      const earlyMult = this.state && this.state.stageId <= earlyMax
        ? (gp.earlyStageSpeedMult != null ? gp.earlyStageSpeedMult : 1.24)
        : 1.0;
      const beltMult = this.state && this.state.beltMode === "fast"
        ? (gCfg.beltFastSpeedMult || 1.48)
        : 1.0;
      return base * earlyMult * beltMult;
    }

    computeDisplayProgressPct() {
      if (!this.state || this.state.totalPixels <= 0) return 0;
      if (this.state.clearedPixels <= 0) return 0;
      if (this.state.clearedPixels >= this.state.totalPixels) return 100;
      const gp = this.cfg.gameplay || {};
      const gamma = gp.progressCurveGamma != null ? gp.progressCurveGamma : 0.78;
      const raw = this.state.clearedPixels / this.state.totalPixels;
      return Math.min(99, Math.max(1, Math.round(Math.pow(raw, gamma) * 100)));
    }

    _emit(name, ...args) {
      if (this.hooks && typeof this.hooks[name] === "function") {
        this.hooks[name](...args);
      }
    }

    applySavedMeta(saved = {}) {
      if (typeof saved.coins === "number" && saved.coins >= 0) this.coins = saved.coins;
      if (typeof saved.unlockedStage === "number" && saved.unlockedStage >= 1) {
        this.unlockedStage = Math.min(this.stagesApi.count, saved.unlockedStage);
      }
      if (saved.bestStages && typeof saved.bestStages === "object") {
        this.bestStages = { ...saved.bestStages };
      }
      if (this.state) this.state.coins = this.coins;
      this._emit("onStateChange");
    }

    exportMeta() {
      return {
        coins: this.coins,
        unlockedStage: this.unlockedStage,
        bestStages: { ...this.bestStages },
      };
    }

    loadStage(stageId = 1) {
      const stg = this.stagesApi.buildStage(stageId);
      const g = this.cfg.graphics;
      const gp = this.cfg.gameplay;
      const gCfg = this.cfg.gimmicks || {};
      const gap = g.cubeGap || 0.78;
      const halfW = ((stg.cols - 1) * gap) * 0.5;
      const halfH = ((stg.rows - 1) * gap) * 0.5;
      const margin = g.trackMargin || 1.55;

      const trackHalfX = halfW + margin;
      const trackHalfZ = halfH + margin;
      const segBottom = trackHalfX * 2;
      const segRight = trackHalfZ * 2;
      const segTop = trackHalfX * 2;
      const segLeft = trackHalfZ * 2;
      const perimeter = segBottom + segRight + segTop + segLeft;

      const pixelGrid = Array.from({ length: stg.rows }, () => Array(stg.cols).fill(null));
      const rowInitialCounts = Array(stg.rows).fill(0);
      const colInitialCounts = Array(stg.cols).fill(0);
      let bossPixel = null;

      for (const px of stg.pixels) {
        px.wx = px.c * gap - halfW;
        px.wz = px.r * gap - halfH;
        px.scale = 1.0;
        px.hitSquashTimer = 0;
        px.hitSquashDur = 0;
        px.hitFlashing = false;
        px.iceCrackTimer = 0;
        px.pendingHits = 0;
        px.hp = px.hp || 1;
        px.maxHp = px.maxHp || px.hp;
        px.popTimer = 0;
        px.popDur = 0;
        px.exposed = false;
        px.revealTimer = 0;
        px.revealDur = 0;
        pixelGrid[px.r][px.c] = px;
        if (px.gimmick !== "steel") {
          rowInitialCounts[px.r] += 1;
          colInitialCounts[px.c] += 1;
        }
        if (px.gimmick === "boss") bossPixel = px;
      }

      this.board = {
        rows: stg.rows,
        cols: stg.cols,
        gap,
        halfW,
        halfH,
        trackHalfX,
        trackHalfZ,
        segBottom,
        segRight,
        segTop,
        segLeft,
        perimeter,
        pixelGrid,
        rowInitialCounts,
        colInitialCounts,
        clearedRows: new Set(),
        clearedCols: new Set(),
      };

      const beltMode = stg.beltMode || "normal";
      const spreadInit = stg.pixels.filter((p) => p.gimmick === "spread").length;

      this.state = {
        stageId: stg.id,
        stageWorld: stg.world || Math.ceil(stg.id / 10),
        stageName: stg.name,
        stageIcon: stg.icon,
        stageSubtitle: stg.subtitle,
        tutorialHint: stg.tutorialHint || null,
        gimmickTags: stg.gimmickTags || [],
        beltMode,
        beltAllowedColor: null,
        beltColorTimer: gCfg.colorFilterIntervalSec || 4.2,
        beltColorInterval: gCfg.colorFilterIntervalSec || 4.2,
        keysRemaining: stg.pixels.filter((p) => p.gimmick === "key").length,
        spreadCount: spreadInit,
        spreadFailLimit: gCfg.spreadFailLimit || 6,
        spreadLaunchCounter: 0,
        bossHp: bossPixel ? bossPixel.hp : 0,
        bossMaxHp: bossPixel ? bossPixel.maxHp : 0,
        rescueReason: "slots_full", // slots_full | bomb_exploded | spread_overrun
        status: "playing", // playing | rescue | victory | defeat
        coins: this.coins,
        pixels: stg.pixels,
        totalPixels: stg.totalPixels, // Destructible blocks only (excludes Steel!)
        clearedPixels: 0,
        lanes: stg.lanes.map((lane) => lane.map((u) => ({ ...u }))),
        maxSlots: gp.baseWaitingSlots || 5,
        waitingSlots: Array(gp.baseWaitingSlots || 5).fill(null),
        extraSlotUsed: false,
        conveyorPods: [],
        projectiles: [],
        hittingPixels: [],
        comboCount: 0,
        maxCombo: 0,
        comboTimer: 0,
        lineClearsCount: 0,
        slowMoTimer: 0,
        slowMoScale: 1.0,
        dangerBeepTimer: 0,
        elapsed: 0,
        lastClearReward: 0,
        doubledReward: false,
        shotsFired: 0,
        launchesCount: 0,
        idleSec: 0,
        emptyBeltSec: 0,
        autoBoardCount: 0,
        stageCoinsEarned: 0,
        displayProgressPct: 0,
        idleHint: null,
        lastRefilledLane: -1,
        fastPassTicks: 0,
        revealedCount: 0,
        highlightColor: null,
      };

      this.recomputeExposedPixels(true);
      if (beltMode === "color_filter") {
        this._pickNextBeltFilterColor(true);
      }

      this._emit("onStageLoaded", this.board, this.state);
      this._emit("onStateChange");
      return this.state;
    }

    // Active targetable color of a pixel (covered uses outer coverColor!)
    _pixelActiveColor(px) {
      if (!px) return null;
      return px.gimmick === "covered" && px.coverColor ? px.coverColor : px.color;
    }

    // Rotate active firing color on `color_filter` belt stages (always picks an alive target color!)
    _pickNextBeltFilterColor(preferExposed = false) {
      if (!this.state || this.state.beltMode !== "color_filter") return;
      const expColors = Array.from(this.getExposedColors());
      const allAliveSet = new Set();
      for (const px of this.state.pixels) {
        if (!px.alive || px.gimmick === "steel" || px.gimmick === "locked" || px.gimmick === "boss") continue;
        allAliveSet.add(this._pixelActiveColor(px));
      }
      const pool = (preferExposed && expColors.length > 0)
        ? expColors
        : (expColors.length > 0 ? expColors : Array.from(allAliveSet));
      if (pool.length === 0) {
        this.state.beltAllowedColor = null;
        return;
      }
      const curIdx = pool.indexOf(this.state.beltAllowedColor);
      this.state.beltAllowedColor = pool[(curIdx + 1) % pool.length];
      this.state.beltColorTimer = this.state.beltColorInterval;
    }

    // Convert distance along conveyor perimeter (0 .. perimeter) -> world pos & inward aim
    // Supports BOTH Normal (Bottom->Right->Top->Left) and Reverse (Left->Top->Right->Bottom)!
    sampleTrack(dist) {
      const b = this.board;
      const d = ((dist % b.perimeter) + b.perimeter) % b.perimeter;
      const hx = b.trackHalfX;
      const hz = b.trackHalfZ;
      const isRev = this.state && this.state.beltMode === "reverse";

      if (isRev) {
        // Reverse from bottom-left entry (-hx, hz): Left(B->T) -> Top(L->R) -> Right(T->B) -> Bottom(R->L)
        if (d < b.segLeft) {
          const t = d / b.segLeft;
          return { x: -hx, z: hz - t * (2 * hz), edge: "left", aimX: 1, aimZ: 0, moveDir: 1 };
        }
        const d1 = d - b.segLeft;
        if (d1 < b.segTop) {
          const t = d1 / b.segTop;
          return { x: -hx + t * (2 * hx), z: -hz, edge: "top", aimX: 0, aimZ: 1, moveDir: 0 };
        }
        const d2 = d1 - b.segTop;
        if (d2 < b.segRight) {
          const t = d2 / b.segRight;
          return { x: hx, z: -hz + t * (2 * hz), edge: "right", aimX: -1, aimZ: 0, moveDir: 3 };
        }
        const d3 = d2 - b.segRight;
        const t = d3 / b.segBottom;
        return { x: hx - t * (2 * hx), z: hz, edge: "bottom", aimX: 0, aimZ: -1, moveDir: 2 };
      }

      if (d < b.segBottom) {
        const t = d / b.segBottom;
        return { x: -hx + t * (2 * hx), z: hz, edge: "bottom", aimX: 0, aimZ: -1, moveDir: 0 };
      }
      const d1 = d - b.segBottom;
      if (d1 < b.segRight) {
        const t = d1 / b.segRight;
        return { x: hx, z: hz - t * (2 * hz), edge: "right", aimX: -1, aimZ: 0, moveDir: 1 };
      }
      const d2 = d1 - b.segRight;
      if (d2 < b.segTop) {
        const t = d2 / b.segTop;
        return { x: hx - t * (2 * hx), z: -hz, edge: "top", aimX: 0, aimZ: 1, moveDir: 2 };
      }
      const d3 = d2 - b.segTop;
      const t = d3 / b.segLeft;
      return { x: -hx, z: -hz + t * (2 * hz), edge: "left", aimX: 1, aimZ: 0, moveDir: 3 };
    }

    canLaunchToConveyor(needSlots = 1) {
      const gp = this.cfg.gameplay;
      if (this.state.status !== "playing") return { ok: false, reason: "not_playing" };
      if (this.state.conveyorPods.length + (needSlots - 1) >= (gp.conveyorMaxCapacity || 5)) {
        return { ok: false, reason: "conveyor_full" };
      }
      const minSp = gp.minPodSpacing || 2.35;
      for (const pod of this.state.conveyorPods) {
        if (pod.dist < minSp && pod.entryTimer <= 0.25) return { ok: false, reason: "entry_busy" };
      }
      return { ok: true };
    }

    // Threat turn tick on every player launch (Bomb countdown + Spread slime growth!)
    _onPlayerLaunchTick() {
      if (!this.state || this.state.status !== "playing") return;
      const gCfg = this.cfg.gimmicks || {};

      // 1. 💣 Bomb Countdown Tick
      let explodedBomb = null;
      for (const px of this.state.pixels) {
        if (px.alive && px.gimmick === "bomb") {
          px.bombTurns = Math.max(0, (px.bombTurns || 1) - 1);
          if (px.bombTurns <= 0 && !explodedBomb) explodedBomb = px;
        }
      }
      if (explodedBomb) {
        this._emit("onSound", "bomb_explode");
        this._emit("onVfx", "blast_boom", { x: explodedBomb.wx, y: 0.65, z: explodedBomb.wz, color: 0xef4444 });
        this._enterRescueState("bomb_exploded");
        return;
      }

      // 2. 🦠 Spread Block Growth Tick (빨리 안 깨면 퍼짐 = 분노훅!)
      const aliveSpreads = this.state.pixels.filter((p) => p.alive && p.gimmick === "spread");
      this.state.spreadCount = aliveSpreads.length;
      if (aliveSpreads.length > 0) {
        this.state.spreadLaunchCounter += 1;
        const every = gCfg.spreadEveryLaunches || 3;
        if (this.state.spreadLaunchCounter >= every) {
          this.state.spreadLaunchCounter = 0;
          const b = this.board;
          const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          const candidates = [];
          for (const sp of aliveSpreads) {
            for (const [dr, dc] of dirs) {
              const nr = sp.r + dr;
              const nc = sp.c + dc;
              if (nr < 0 || nr >= b.rows || nc < 0 || nc >= b.cols) continue;
              const nb = b.pixelGrid[nr][nc];
              if (nb && nb.alive && nb.gimmick === null && nb.pendingHits === 0) {
                candidates.push(nb);
              }
            }
          }
          const maxNew = gCfg.spreadMaxNewPerWave || 1;
          let infected = 0;
          for (let k = 0; k < Math.min(maxNew, candidates.length); k++) {
            const pick = candidates[k];
            if (pick.gimmick === null) {
              pick.gimmick = "spread";
              infected++;
              this._emit("onVfx", "spread_ooze", { x: pick.wx, y: 0.6, z: pick.wz });
            }
          }
          if (infected > 0) {
            this.state.spreadCount = this.state.pixels.filter((p) => p.alive && p.gimmick === "spread").length;
            this._emit("onSound", "spread_grow");
            this._emit("onSpreadGrow", this.state.spreadCount, this.state.spreadFailLimit);
            if (this.state.spreadCount >= this.state.spreadFailLimit) {
              this._enterRescueState("spread_overrun");
              return;
            }
          }
        }
      }
    }

    _findFirstTrackDistForColor(color) {
      const perim = this.board.perimeter;
      const step = 0.36;
      for (let d = 0.15; d < perim - 0.15; d += step) {
        if (this._hasTargetAtTrackDist(color, d)) return d;
      }
      return -1;
    }

    _spawnPodOnConveyor(unit, extraDelaySec = 0) {
      const gp = this.cfg.gameplay || {};
      const baseEntry = gp.podEntrySec != null ? gp.podEntrySec : 0.05;
      const perim = this.board.perimeter;
      let startDist = 0.15;

      // ★ Eliminate 2~3s 0% slow start: on an empty belt, snap-spawn right before the nearest matching block!
      if (gp.instantSpawnNearTarget !== false && this.state.conveyorPods.length === 0 && extraDelaySec === 0) {
        const hitDist = this._findFirstTrackDistForColor(unit.color);
        if (hitDist >= 0) {
          const lead = gp.instantSnapLeadDist != null ? gp.instantSnapLeadDist : 0.25;
          startDist = ((hitDist - lead) % perim + perim) % perim;
        }
      }

      const pos = this.sampleTrack(startDist);
      const pod = {
        id: this.nextEntityId++,
        unitId: unit.id,
        color: unit.color,
        ammo: unit.ammo,
        maxAmmo: unit.maxAmmo,
        special: unit.special || null, // null | "pierce" | "aoe" | "blast"
        dist: startDist,
        travelled: 0,
        x: pos.x,
        z: pos.z,
        entryX: pos.x,
        entryZ: pos.z,
        entryTimer: baseEntry + extraDelaySec,
        entryDur: baseEntry + extraDelaySec,
        justLanded: false,
        edge: pos.edge,
        aimAngle: Math.atan2(pos.aimX, pos.aimZ),
        fireCooldown: 0.01,
        recoil: 0,
        bounce: 1.0,
        firingGlowTimer: 0,
        muzzleFlashTimer: 0,
        speedMult: 1.0,
        isFastPass: false,
        lapDone: false,
      };
      this.gameplayActive = true;
      this.state.conveyorPods.push(pod);
      this.state.launchesCount += 1;
      this.state.idleSec = 0;
      this.state.emptyBeltSec = 0;
      this.state.idleHint = null;
      this._emit("onSound", "launch");
      this._emit("onVfx", "launch_ring", { x: pos.x, z: pos.z, color: this.cfg.colors[unit.color].hex });
      this._onPlayerLaunchTick();
      this._emit("onStateChange");
      return pod;
    }

    findLinkedPartner(laneIndex) {
      const lane = this.state.lanes[laneIndex];
      const front = lane && lane[0];
      if (!front || !front.linkId) return { linked: false };
      for (let li = 0; li < this.state.lanes.length; li++) {
        if (li === laneIndex) continue;
        const idx = this.state.lanes[li].findIndex((u) => u && u.linkId === front.linkId);
        if (idx === 0) return { linked: true, ready: true, partnerLane: li };
        if (idx > 0) return { linked: true, ready: false, partnerLane: li };
      }
      return { linked: false };
    }

    launchFromLane(laneIndex) {
      const lane = this.state.lanes[laneIndex];
      if (!lane || lane.length === 0) return { ok: false, reason: "empty_lane" };

      const linkInfo = this.findLinkedPartner(laneIndex);
      if (linkInfo.linked && !linkInfo.ready) {
        this._emit("onSound", "error");
        return { ok: false, reason: "link_blocked" };
      }

      const needSlots = linkInfo.linked && linkInfo.ready ? 2 : 1;
      const check = this.canLaunchToConveyor(needSlots);
      if (!check.ok) {
        this._emit("onSound", "error");
        return check;
      }

      const unit1 = lane.shift();
      if (lane[0]) lane[0].hidden = false;
      this.state.lastRefilledLane = lane.length > 0 ? laneIndex : -1;
      const pod1 = this._spawnPodOnConveyor(unit1, 0);

      if (linkInfo.linked && linkInfo.ready) {
        const pLane = this.state.lanes[linkInfo.partnerLane];
        const unit2 = pLane.shift();
        if (pLane[0]) pLane[0].hidden = false;
        const pod2 = this._spawnPodOnConveyor(unit2, 0.24);
        return { ok: true, pod: pod1, twinPod: pod2 };
      }
      return { ok: true, pod: pod1 };
    }

    launchFromWaitingSlot(slotIndex) {
      const check = this.canLaunchToConveyor();
      if (!check.ok) {
        this._emit("onSound", "error");
        return check;
      }
      const unit = this.state.waitingSlots[slotIndex];
      if (!unit) return { ok: false, reason: "empty_slot" };
      this.state.waitingSlots[slotIndex] = null;
      this.state.lastRefilledLane = -1;
      const pod = this._spawnPodOnConveyor(unit);
      return { ok: true, pod };
    }

    // Check if any valid destructible target for `color` (or a Boss!) still exists on the board
    _boardHasAnyTargetForColor(color) {
      for (const px of this.state.pixels) {
        if (!px.alive || px.gimmick === "steel") continue;
        if (px.gimmick === "boss") return true;
        if (px.color === color || px.coverColor === color) return true;
      }
      return false;
    }

    // Line-of-sight targeting respecting ALL 7 Tiers:
    // - Steel: blocks shot & cannot be damaged (must bypass!)
    // - Locked: blocks shot until Keys are broken
    // - Covered: matches outer `coverColor` (max 1 pending hit until peeled!)
    // - Ice / Boss: accepts up to `hp` pendingHits; Boss accepts ANY color!
    // - Color Filter Belt: only allows firing when `pod.color === beltAllowedColor` (except Boss!)
    _findLineOfSightTarget(pod) {
      const b = this.board;
      const grid = b.pixelGrid;
      const snapTol = b.gap * 0.48;
      const colorFilterActive =
        this.state &&
        this.state.beltMode === "color_filter" &&
        this.state.beltAllowedColor;

      const checkCell = (px) => {
        if (!px || !px.alive) return "empty";
        if (px.gimmick === "steel" || px.gimmick === "locked") return "blocked";
        const availHp = (px.hp || 1) - (px.pendingHits || 0);
        if (availHp <= 0) return "blocked";
        if (px.gimmick === "boss") return "hit"; // Exposed Boss takes damage from ANY dragon!
        if (colorFilterActive && pod.color !== this.state.beltAllowedColor) return "blocked";
        if (px.gimmick === "covered") {
          if ((px.pendingHits || 0) >= 1) return "blocked"; // Wait for cover to peel first!
          return px.coverColor === pod.color ? "hit" : "blocked";
        }
        return px.color === pod.color ? "hit" : "blocked";
      };

      if (pod.edge === "bottom" || pod.edge === "top") {
        const cFloat = (pod.x + b.halfW) / b.gap;
        const c = Math.round(cFloat);
        if (c < 0 || c >= b.cols) return null;
        if (Math.abs((c * b.gap - b.halfW) - pod.x) > snapTol) return null;
        if (pod.edge === "bottom") {
          for (let r = b.rows - 1; r >= 0; r--) {
            const st = checkCell(grid[r][c]);
            if (st === "hit") return grid[r][c];
            if (st === "blocked") return null;
          }
        } else {
          for (let r = 0; r < b.rows; r++) {
            const st = checkCell(grid[r][c]);
            if (st === "hit") return grid[r][c];
            if (st === "blocked") return null;
          }
        }
      } else {
        const rFloat = (pod.z + b.halfH) / b.gap;
        const r = Math.round(rFloat);
        if (r < 0 || r >= b.rows) return null;
        if (Math.abs((r * b.gap - b.halfH) - pod.z) > snapTol) return null;
        if (pod.edge === "right") {
          for (let c = b.cols - 1; c >= 0; c--) {
            const st = checkCell(grid[r][c]);
            if (st === "hit") return grid[r][c];
            if (st === "blocked") return null;
          }
        } else {
          for (let c = 0; c < b.cols; c++) {
            const st = checkCell(grid[r][c]);
            if (st === "hit") return grid[r][c];
            if (st === "blocked") return null;
          }
        }
      }
      return null;
    }

    _hasTargetAtTrackDist(color, dist) {
      const perim = this.board.perimeter;
      const wrapped = ((dist % perim) + perim) % perim;
      const pos = this.sampleTrack(wrapped);
      return !!this._findLineOfSightTarget({
        x: pos.x,
        z: pos.z,
        edge: pos.edge,
        color,
      });
    }

    _podHasTargetNearby(pod) {
      if (pod.ammo <= 0) return false;
      if (this._findLineOfSightTarget(pod)) return true;
      const perim = this.board.perimeter;
      const remLap = Math.max(0, perim - 0.12 - (pod.travelled || 0));
      const lookAhead = Math.min(
        remLap,
        this.cfg.gameplay.conveyorFastPassLookAhead != null
          ? this.cfg.gameplay.conveyorFastPassLookAhead
          : 0.85
      );
      if (lookAhead <= 0.05) return false;
      for (let s = 1; s <= 3; s++) {
        const d = (pod.dist + (lookAhead * s) / 3) % perim;
        if (this._hasTargetAtTrackDist(pod.color, d)) return true;
      }
      return false;
    }

    getBestLaunchSuggestion() {
      if (!this.state || this.state.status !== "playing") return null;
      if (!this.canLaunchToConveyor().ok) return null;
      const exposed = this.getExposedColors();
      const filterColor = this.state.beltMode === "color_filter" ? this.state.beltAllowedColor : null;
      const bossExposed = this.state.pixels.some((p) => p.alive && p.exposed && p.gimmick === "boss");
      const matches = (col) => (bossExposed || exposed.has(col)) && (!filterColor || col === filterColor);

      for (let i = 0; i < this.state.waitingSlots.length; i++) {
        const u = this.state.waitingSlots[i];
        if (u && matches(u.color)) return { source: "slot", index: i, color: u.color };
      }
      for (let i = 0; i < this.state.lanes.length; i++) {
        const u = this.state.lanes[i][0];
        if (!u || !matches(u.color)) continue;
        const lk = this.findLinkedPartner(i);
        if (lk.linked && !lk.ready) continue;
        return { source: "lane", index: i, color: u.color };
      }
      if (this.state.conveyorPods.length === 0) {
        for (let i = 0; i < this.state.lanes.length; i++) {
          const u = this.state.lanes[i][0];
          if (u) return { source: "lane", index: i, color: u.color };
        }
      }
      return null;
    }

    _fireShot(pod, targetPixel) {
      const j = this.cfg.juice || {};
      targetPixel.pendingHits = (targetPixel.pendingHits || 0) + 1;
      pod.ammo -= 1;
      pod.fireCooldown = j.fireCooldownSec || this.cfg.gameplay.fireCooldownSec || 0.072;
      pod.recoil = 1.0;
      pod.bounce = 0.94;
      pod.firingGlowTimer = j.podFiringGlowSec != null ? j.podFiringGlowSec : 0.36;
      pod.muzzleFlashTimer = j.muzzleFlashDur != null ? j.muzzleFlashDur : 0.075;
      pod.aimAngle = Math.atan2(targetPixel.wx - pod.x, targetPixel.wz - pod.z);
      this.state.shotsFired += 1;

      const cCfg = this.cfg.colors[pod.color];
      const dx = targetPixel.wx - pod.x;
      const dz = targetPixel.wz - pod.z;
      const dist = Math.max(0.1, Math.hypot(dx, dz));
      const spd = this.cfg.gameplay.projectileSpeed || 42.0;

      // Grid ray direction for ⚡ Pierce special dragon!
      let dirR = 0, dirC = 0;
      if (pod.edge === "bottom") dirR = -1;
      else if (pod.edge === "top") dirR = 1;
      else if (pod.edge === "right") dirC = -1;
      else if (pod.edge === "left") dirC = 1;

      this.state.projectiles.push({
        id: this.nextEntityId++,
        color: pod.color,
        special: pod.special || null,
        dirR,
        dirC,
        kind: (cCfg && cCfg.projectile) || "orb",
        sx: pod.x,
        sz: pod.z,
        tx: targetPixel.wx,
        tz: targetPixel.wz,
        x: pod.x,
        y: 0.72,
        z: pod.z,
        t: 0,
        dur: Math.max(0.055, dist / spd),
        targetPixel,
        alive: true,
      });

      this._emit("onSound", "shoot");
      this._emit("onVfx", "muzzle", { x: pod.x, z: pod.z, color: cCfg ? cCfg.hex : 0xffffff });
      this._emit("onVfx", "aim_beam", {
        x1: pod.x,
        z1: pod.z,
        x2: targetPixel.wx,
        z2: targetPixel.wz,
        color: cCfg ? cCfg.hex : 0xffffff,
      });
    }

    _parkPodInWaitingSlot(pod) {
      // Zero-deadlock cleanup: if this pod's color has 0 targets left on the board, complete it cleanly!
      if (!this._boardHasAnyTargetForColor(pod.color)) {
        const cCfg = this.cfg.colors[pod.color];
        this._emit("onSound", "unit_clear");
        this._emit("onVfx", "pod_clear", { x: pod.x, z: pod.z, color: cCfg ? cCfg.hex : 0xfde047 });
        this._emit("onStateChange");
        return true;
      }
      const idx = this.state.waitingSlots.findIndex((s) => s === null);
      if (idx >= 0) {
        this.state.waitingSlots[idx] = {
          id: pod.unitId,
          color: pod.color,
          ammo: pod.ammo,
          maxAmmo: pod.maxAmmo,
          special: pod.special || null,
        };
        const filled = this.state.waitingSlots.filter(Boolean).length;
        this._emit("onSound", "slot_park", filled >= this.state.maxSlots - 1);
        this._emit("onStateChange");
        this._checkJamOrRescue();
        return true;
      }
      this._enterRescueState("slots_full");
      return false;
    }

    _enterRescueState(reason = "slots_full") {
      if (this.state.status !== "playing") return;
      this.state.status = "rescue";
      this.state.rescueReason = reason;
      this._emit("onSound", "oops");
      this._emit("onRescueTriggered", this.state);
      this._emit("onStateChange");
    }

    _checkJamOrRescue() {
      if (this.state.status !== "playing") return;
      const slotsFull = this.state.waitingSlots.every((s) => s !== null);
      if (!slotsFull) return;
      if (
        this.state.conveyorPods.length > 0 ||
        this.state.projectiles.length > 0 ||
        this.state.hittingPixels.length > 0
      ) {
        return;
      }
      const exposedColors = this.getExposedColors();
      const bossExposed = this.state.pixels.some((p) => p.alive && p.exposed && p.gimmick === "boss");
      const anyUseful = bossExposed || this.state.waitingSlots.some((u) => u && exposedColors.has(u.color));
      if (!anyUseful) {
        this._enterRescueState("slots_full");
      }
    }

    recomputeExposedPixels(silent = false) {
      if (!this.board || !this.state) return;
      const b = this.board;
      const grid = b.pixelGrid;
      const exposedSet = new Set();

      for (let c = 0; c < b.cols; c++) {
        for (let r = 0; r < b.rows; r++) {
          if (grid[r][c] && grid[r][c].alive) { exposedSet.add(grid[r][c].id); break; }
        }
        for (let r = b.rows - 1; r >= 0; r--) {
          if (grid[r][c] && grid[r][c].alive) { exposedSet.add(grid[r][c].id); break; }
        }
      }
      for (let r = 0; r < b.rows; r++) {
        for (let c = 0; c < b.cols; c++) {
          if (grid[r][c] && grid[r][c].alive) { exposedSet.add(grid[r][c].id); break; }
        }
        for (let c = b.cols - 1; c >= 0; c--) {
          if (grid[r][c] && grid[r][c].alive) { exposedSet.add(grid[r][c].id); break; }
        }
      }

      const j = this.cfg.juice || {};
      const revealSec = j.outerRevealSec != null ? j.outerRevealSec : 0.28;
      let revealedNow = 0;
      for (const px of this.state.pixels) {
        if (!px.alive) {
          px.exposed = false;
          px.revealTimer = 0;
          continue;
        }
        const nowExposed = exposedSet.has(px.id);
        if (!silent && !px.exposed && nowExposed && px.gimmick !== "steel") {
          px.revealTimer = revealSec;
          px.revealDur = revealSec;
          this.state.revealedCount += 1;
          revealedNow += 1;
          const cCfg = this.cfg.colors[this._pixelActiveColor(px)];
          this._emit("onVfx", "pixel_reveal", {
            x: px.wx,
            y: (this.cfg.graphics.cubeHeight || 0.62) * 0.7,
            z: px.wz,
            color: cCfg ? cCfg.hex : 0xffffff,
          });
        }
        px.exposed = nowExposed;
      }
      if (revealedNow > 0) {
        this._emit("onSound", "layer_reveal");
      }
    }

    getExposedColors() {
      const set = new Set();
      if (!this.state) return set;
      for (const px of this.state.pixels) {
        if (px.alive && px.exposed && px.gimmick !== "locked" && px.gimmick !== "steel") {
          if (px.gimmick === "boss") {
            // Exposed Boss can be hit by any active dragon color!
            for (const c of Object.keys(this.cfg.colors)) set.add(c);
          } else {
            set.add(this._pixelActiveColor(px));
          }
        }
      }
      return set;
    }

    // ------------------------------------------------------------------------
    // Boosters (also cleanly defuse Bomb/Spread rescues!)
    // ------------------------------------------------------------------------
    _defuseThreatsOnRevive() {
      for (const px of this.state.pixels) {
        if (px.alive && px.gimmick === "bomb" && px.bombTurns <= 2) {
          px.bombTurns = 5;
        }
      }
      if (this.state.rescueReason === "spread_overrun") {
        // Clear half the spread infection to give fair breathing room!
        const sp = this.state.pixels.filter((p) => p.alive && p.gimmick === "spread");
        for (let i = 0; i < Math.ceil(sp.length / 2); i++) {
          sp[i].gimmick = null;
        }
        this.state.spreadCount = this.state.pixels.filter((p) => p.alive && p.gimmick === "spread").length;
      }
    }

    useExtraSlot(freeViaAd = false) {
      const bCfg = this.cfg.boosters.extra_slot;
      if (this.state.maxSlots >= (this.cfg.gameplay.maxWaitingSlots || 6)) {
        return { ok: false, reason: "already_max" };
      }
      if (!freeViaAd) {
        if (this.coins < bCfg.coinCost) return { ok: false, reason: "no_coins" };
        this.coins -= bCfg.coinCost;
        this.state.coins = this.coins;
      }
      this.state.maxSlots += 1;
      this.state.waitingSlots.push(null);
      this.state.extraSlotUsed = true;
      if (this.state.status === "rescue") {
        this._defuseThreatsOnRevive();
        this.state.status = "playing";
      }
      this._emit("onSound", "booster");
      this._emit("onMetaChange", this.exportMeta());
      this._emit("onStateChange");
      return { ok: true };
    }

    useColorBomb(freeViaAd = false) {
      const bCfg = this.cfg.boosters.color_bomb;
      if (!freeViaAd) {
        if (this.coins < bCfg.coinCost) return { ok: false, reason: "no_coins" };
        this.coins -= bCfg.coinCost;
        this.state.coins = this.coins;
      }
      const limit = bCfg.clearCount || 14;
      const candidates = [];
      for (const px of this.state.pixels) {
        if (!px.alive || px.gimmick === "steel") continue;
        if (px.pendingHits >= (px.hp || 1)) continue;
        const score =
          (px.gimmick === "bomb" ? 50 : 0) +
          (px.gimmick === "spread" ? 40 : 0) +
          (px.gimmick === "key" ? 25 : 0) +
          (px.exposed ? 10 : 1);
        candidates.push({ px, score });
      }
      candidates.sort((a, b2) => b2.score - a.score);
      const picked = candidates.slice(0, limit).map((x) => x.px);
      for (const px of picked) {
        if (px.gimmick === "boss") {
          px.hp = Math.max(1, px.hp - 3);
          this.state.bossHp = px.hp;
        } else {
          px.hp = 1;
          px.coverColor = null;
          this._destroyPixel(px);
        }
      }
      this._reconcileExcessAmmo();
      if (this.state.status === "rescue") {
        this._defuseThreatsOnRevive();
        this.state.status = "playing";
      }
      this._emit("onSound", "booster");
      this._emit("onMetaChange", this.exportMeta());
      this._emit("onStateChange");
      return { ok: true, cleared: picked.length };
    }

    useShuffle(freeViaAd = false) {
      const bCfg = this.cfg.boosters.shuffle;
      if (!freeViaAd) {
        if (this.coins < bCfg.coinCost) return { ok: false, reason: "no_coins" };
        this.coins -= bCfg.coinCost;
        this.state.coins = this.coins;
      }
      const exposed = this.getExposedColors();
      const all = [];
      for (const lane of this.state.lanes) {
        while (lane.length > 0) all.push(lane.shift());
      }
      for (const u of all) u.linkId = null;
      all.sort((a, b2) => (exposed.has(b2.color) ? 1 : 0) - (exposed.has(a.color) ? 1 : 0));
      for (let i = 0; i < all.length; i++) {
        this.state.lanes[i % this.state.lanes.length].push(all[i]);
      }
      for (const ln of this.state.lanes) { if (ln[0]) ln[0].hidden = false; }
      if (this.state.status === "rescue") {
        const slotIdx = this.state.waitingSlots.findIndex((s) => s !== null);
        if (slotIdx >= 0) {
          this.state.lanes[0].push(this.state.waitingSlots[slotIdx]);
          this.state.waitingSlots[slotIdx] = null;
        }
        this._defuseThreatsOnRevive();
        this.state.status = "playing";
      }
      this._emit("onSound", "booster");
      this._emit("onMetaChange", this.exportMeta());
      this._emit("onStateChange");
      return { ok: true };
    }

    _reconcileExcessAmmo() {
      for (let i = 0; i < this.state.waitingSlots.length; i++) {
        const u = this.state.waitingSlots[i];
        if (u && !this._boardHasAnyTargetForColor(u.color)) {
          this.state.waitingSlots[i] = null;
        }
      }
    }

    claimDoubleReward() {
      if (this.state.status !== "victory" || this.state.doubledReward) return false;
      this.state.doubledReward = true;
      this.coins += this.state.lastClearReward;
      this.state.coins = this.coins;
      this._emit("onSound", "booster");
      this._emit("onMetaChange", this.exportMeta());
      this._emit("onStateChange");
      return true;
    }

    // Apply 1 damage from Special Dragon splash (pierce / aoe / blast) without infinite recursion!
    _damageSplashPixel(npx) {
      if (!npx || !npx.alive || npx.gimmick === "steel" || npx.gimmick === "locked") return;
      if (npx.gimmick === "covered") {
        const oldCol = this.cfg.colors[npx.coverColor];
        npx.gimmick = null;
        npx.coverColor = null;
        npx.hp = 1;
        npx.iceCrackTimer = 0.16;
        this._emit("onVfx", "cover_peel", { x: npx.wx, y: 0.55, z: npx.wz, color: oldCol ? oldCol.hex : 0xfde047 });
        return;
      }
      if ((npx.hp || 1) > 1) {
        npx.hp -= 1;
        if (npx.gimmick === "ice") npx.gimmick = null;
        if (npx.gimmick === "boss") this.state.bossHp = npx.hp;
        npx.iceCrackTimer = 0.16;
        this._emit("onVfx", "ice_crack", { x: npx.wx, y: 0.55, z: npx.wz });
        return;
      }
      this._destroyPixel(npx);
    }

    // Trigger Special Dragon extra hits (⚡ Pierce / 🌀 AoE / 💥 Blast)!
    _triggerSpecialImpact(px, proj) {
      if (!proj || !proj.special) return;
      const gCfg = this.cfg.gimmicks || {};
      const b = this.board;
      const grid = b.pixelGrid;
      const cCfg = this.cfg.colors[proj.color];
      const hex = cCfg ? cCfg.hex : 0xfde047;

      if (proj.special === "pierce") {
        const extra = gCfg.pierceExtraHits || 2;
        const dr = proj.dirR || 0;
        const dc = proj.dirC || 0;
        if (dr !== 0 || dc !== 0) {
          let r = px.r + dr;
          let c = px.c + dc;
          let hits = 0;
          let endX = px.wx, endZ = px.wz;
          while (hits < extra && r >= 0 && r < b.rows && c >= 0 && c < b.cols) {
            const np = grid[r][c];
            if (np && np.alive) {
              if (np.gimmick === "steel") break; // Steel stops piercing laser!
              endX = np.wx;
              endZ = np.wz;
              this._damageSplashPixel(np);
              hits++;
            }
            r += dr;
            c += dc;
          }
          if (hits > 0) {
            this._emit("onVfx", "pierce_beam", { x1: px.wx, z1: px.wz, x2: endX, z2: endZ, color: hex });
          }
        }
      } else if (proj.special === "aoe") {
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of dirs) {
          const nr = px.r + dr;
          const nc = px.c + dc;
          if (nr >= 0 && nr < b.rows && nc >= 0 && nc < b.cols) {
            this._damageSplashPixel(grid[nr][nc]);
          }
        }
        this._emit("onVfx", "aoe_ring", { x: px.wx, y: 0.45, z: px.wz, color: hex });
      } else if (proj.special === "blast") {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = px.r + dr;
            const nc = px.c + dc;
            if (nr >= 0 && nr < b.rows && nc >= 0 && nc < b.cols) {
              this._damageSplashPixel(grid[nr][nc]);
            }
          }
        }
        this._emit("onSound", "special_blast");
        this._emit("onVfx", "blast_boom", { x: px.wx, y: 0.55, z: px.wz, color: 0xf97316 });
      }
      this._reconcileExcessAmmo();
    }

    _hitPixel(px, proj = null) {
      if (!px || !px.alive || px.gimmick === "steel") return;
      px.pendingHits = Math.max(0, (px.pendingHits || 1) - 1);
      const j = this.cfg.juice || {};

      // Trigger Special Dragon splash immediately alongside primary hit!
      if (proj && proj.special) {
        this._triggerSpecialImpact(px, proj);
      }

      // Gimmick: 🎁 Covered Block (한 겹 벗기기: outer coverColor peels -> reveals inner color!)
      if (px.gimmick === "covered") {
        const oldCol = this.cfg.colors[px.coverColor];
        px.gimmick = null;
        px.coverColor = null;
        px.hp = 1;
        px.iceCrackTimer = 0.18;
        this._emit("onSound", "cover_peel");
        this._emit("onVfx", "cover_peel", {
          x: px.wx,
          y: (this.cfg.graphics.cubeHeight || 0.62) * 0.65,
          z: px.wz,
          color: oldCol ? oldCol.hex : 0xfde047,
        });
        this._emit("onStateChange");
        return;
      }

      // Multi-HP: 🧊 Ice Armor (hp 2->1) OR 👑 Boss Block (hp N->N-1)!
      if ((px.hp || 1) > 1) {
        px.hp -= 1;
        if (px.gimmick === "ice") {
          px.gimmick = null;
          px.iceCrackTimer = 0.16;
          this._emit("onSound", "ice_crack");
          this._emit("onVfx", "ice_crack", {
            x: px.wx,
            y: (this.cfg.graphics.cubeHeight || 0.62) * 0.65,
            z: px.wz,
          });
        } else if (px.gimmick === "boss") {
          this.state.bossHp = px.hp;
          px.iceCrackTimer = 0.14;
          this._emit("onSound", "boss_hit");
          this._emit("onVfx", "pixel_hit", {
            x: px.wx,
            y: 1.05,
            z: px.wz,
            color: 0xfacc15,
          });
        }
        this._emit("onStateChange");
        return;
      }

      const squashSec = j.hitSquashSec != null ? j.hitSquashSec : 0.066;
      if (squashSec <= 0.001) {
        this._destroyPixel(px);
        return;
      }
      px.hitSquashTimer = squashSec;
      px.hitSquashDur = squashSec;
      px.hitFlashing = true;
      if (!this.state.hittingPixels.includes(px)) {
        this.state.hittingPixels.push(px);
      }

      const cCfg = this.cfg.colors[px.color];
      this._emit("onSound", "impact", this.state.comboCount);
      this._emit("onVfx", "pixel_hit", {
        x: px.wx,
        y: (this.cfg.graphics.cubeHeight || 0.62) * 0.55,
        z: px.wz,
        color: cCfg ? cCfg.hex : 0xffffff,
      });
    }

    _checkLineClear(px) {
      const b = this.board;
      const j = this.cfg.juice || {};
      const minPx = j.lineMinPixels != null ? j.lineMinPixels : 2;
      const cCfg = this.cfg.colors[px.color];
      const colorHex = cCfg ? cCfg.hex : 0x38bdf8;
      let triggered = false;

      if (!b.clearedRows.has(px.r) && b.rowInitialCounts[px.r] >= minPx) {
        let rowEmpty = true;
        for (let c = 0; c < b.cols; c++) {
          const cell = b.pixelGrid[px.r][c];
          if (cell && cell.alive && cell.gimmick !== "steel") {
            rowEmpty = false;
            break;
          }
        }
        if (rowEmpty) {
          b.clearedRows.add(px.r);
          this.state.lineClearsCount += 1;
          triggered = true;
          this._emit("onLineClear", {
            axis: "row",
            index: px.r,
            x: 0,
            z: px.wz,
            span: b.cols * b.gap + 0.4,
            color: colorHex,
            lineClearsCount: this.state.lineClearsCount,
          });
        }
      }

      if (!b.clearedCols.has(px.c) && b.colInitialCounts[px.c] >= minPx) {
        let colEmpty = true;
        for (let r = 0; r < b.rows; r++) {
          const cell = b.pixelGrid[r][px.c];
          if (cell && cell.alive && cell.gimmick !== "steel") {
            colEmpty = false;
            break;
          }
        }
        if (colEmpty) {
          b.clearedCols.add(px.c);
          this.state.lineClearsCount += 1;
          triggered = true;
          this._emit("onLineClear", {
            axis: "col",
            index: px.c,
            x: px.wx,
            z: 0,
            span: b.rows * b.gap + 0.4,
            color: colorHex,
            lineClearsCount: this.state.lineClearsCount,
          });
        }
      }

      if (triggered) {
        const gp = this.cfg.gameplay || {};
        const lcBonus = gp.lineClearBonusCoins != null ? gp.lineClearBonusCoins : 15;
        if (lcBonus > 0) {
          this.coins += lcBonus;
          this.state.coins = this.coins;
          this.state.stageCoinsEarned = (this.state.stageCoinsEarned || 0) + lcBonus;
        }
        this._emit("onSound", "line_clear");
        if (j.lineClearSlowSec > 0 && this.state.clearedPixels < this.state.totalPixels) {
          this.state.slowMoTimer = Math.max(this.state.slowMoTimer, j.lineClearSlowSec);
          this.state.slowMoScale = j.lineClearSlowScale || 0.4;
        }
      }
    }

    _destroyPixel(px) {
      if (!px || !px.alive || px.gimmick === "steel") return;
      const j = this.cfg.juice || {};
      const wasKey = px.gimmick === "key";
      const wasSpread = px.gimmick === "spread";
      const wasBoss = px.gimmick === "boss";

      px.alive = false;
      px.hp = 0;
      px.gimmick = null;
      px.coverColor = null;
      px.pendingHits = 0;
      px.hitSquashTimer = 0;
      px.hitFlashing = false;
      const popSec = j.hitPopSec != null ? j.hitPopSec : 0.056;
      px.popTimer = popSec;
      px.popDur = popSec;
      this.state.clearedPixels += 1;
      this.state.comboCount = Math.min(30, this.state.comboCount + 1);
      if (this.state.comboCount > this.state.maxCombo) this.state.maxCombo = this.state.comboCount;
      this.state.comboTimer = this.cfg.gameplay.comboWindowSec || 0.95;

      // V4.2.0 Real-time Progression Feel: instant per-block + combo bonus coins & surged progress %!
      const gpProg = this.cfg.gameplay || {};
      const baseCoin = gpProg.perBlockCoin != null ? gpProg.perBlockCoin : 1;
      const comboThr = gpProg.comboCoinThreshold != null ? gpProg.comboCoinThreshold : 3;
      const comboStep = gpProg.comboBonusCoinStep != null ? gpProg.comboBonusCoinStep : 2;
      const comboExtra = this.state.comboCount >= comboThr
        ? comboStep * (this.state.comboCount >= comboThr * 2 ? 2 : 1)
        : 0;
      const earnedNow = baseCoin + comboExtra;
      if (earnedNow > 0) {
        this.coins += earnedNow;
        this.state.coins = this.coins;
        this.state.stageCoinsEarned = (this.state.stageCoinsEarned || 0) + earnedNow;
      }
      this.state.displayProgressPct = this.computeDisplayProgressPct();

      const cCfg = this.cfg.colors[px.color];
      this._emit("onSound", wasBoss ? "special_blast" : "pop", this.state.comboCount - 1);
      this._emit("onVfx", wasBoss ? "blast_boom" : "pixel_shatter", {
        x: px.wx,
        y: (this.cfg.graphics.cubeHeight || 0.62) * (wasBoss ? 1.0 : 0.55),
        z: px.wz,
        color: wasBoss ? 0xfacc15 : (cCfg ? cCfg.hex : 0xffffff),
        combo: this.state.comboCount,
      });

      if (wasBoss) {
        this.state.bossHp = 0;
        this._emit("onBossDefeated");
      }

      if (wasSpread) {
        this.state.spreadCount = this.state.pixels.filter((p) => p.alive && p.gimmick === "spread").length;
      }

      if (wasKey) {
        const remKeys = this.state.pixels.filter((p) => p.alive && p.gimmick === "key").length;
        this.state.keysRemaining = remKeys;
        if (remKeys === 0) {
          const revealSec = j.outerRevealSec != null ? j.outerRevealSec : 0.28;
          let unlockedAny = 0;
          for (const lp of this.state.pixels) {
            if (lp.alive && lp.gimmick === "locked") {
              lp.gimmick = null;
              lp.revealTimer = revealSec;
              lp.revealDur = revealSec;
              unlockedAny++;
              this._emit("onVfx", "key_unlock", { x: lp.wx, y: 0.5, z: lp.wz });
            }
          }
          if (unlockedAny > 0) {
            this._emit("onSound", "key_unlock");
            this._emit("onKeysUnlocked", unlockedAny);
          }
        }
      }

      this._checkLineClear(px);
      this.recomputeExposedPixels(false);

      // If color_filter's current color just ran out of targets, switch immediately!
      if (this.state.beltMode === "color_filter" && this.state.beltAllowedColor) {
        if (!this.getExposedColors().has(this.state.beltAllowedColor)) {
          this._pickNextBeltFilterColor(true);
        }
      }

      if (this.state.clearedPixels >= this.state.totalPixels && this.state.status === "playing") {
        this.state.status = "victory";
        this.state.slowMoTimer = 0;
        this.state.slowMoScale = 1.0;
        const gp = this.cfg.gameplay;
        const reward = (gp.clearCoinBase || 45) + this.state.stageId * (gp.clearCoinPerStage || 10);
        this.state.lastClearReward = reward;
        this.coins += reward;
        this.state.coins = this.coins;
        if (this.state.stageId >= this.unlockedStage && this.unlockedStage < this.stagesApi.count) {
          this.unlockedStage = this.state.stageId + 1;
        }
        this.bestStages[this.state.stageId] = true;
        this._emit("onSound", "victory");
        this._emit("onVictory", this.state);
        this._emit("onMetaChange", this.exportMeta());
        this._emit("onStateChange");
      } else {
        this._emit("onStateChange");
      }
    }

    update(dt) {
      if (!this.state || this.state.status !== "playing") return;
      const j = this.cfg.juice || {};
      const gCfg = this.cfg.gimmicks || {};
      const rawStep = Math.min(0.05, Math.max(0.001, dt));

      let step = rawStep;
      if (this.state.slowMoTimer > 0) {
        this.state.slowMoTimer = Math.max(0, this.state.slowMoTimer - rawStep);
        step = rawStep * (this.state.slowMoScale || 0.4);
        if (this.state.slowMoTimer <= 0) this.state.slowMoScale = 1.0;
      }

      this.state.elapsed += step;

      // Belt Color Filter rotation timer (Lv.56~60 + Boss stages!)
      let changed = false;
      if (this.state.beltMode === "color_filter") {
        this.state.beltColorTimer -= rawStep;
        if (this.state.beltColorTimer <= 0) {
          this._pickNextBeltFilterColor(true);
          changed = true;
        }
      }

      if (this.state.comboTimer > 0) {
        this.state.comboTimer -= rawStep;
        if (this.state.comboTimer <= 0) {
          this.state.comboCount = 0;
          changed = true;
        }
      }

      const filledSlots = this.state.waitingSlots.filter(Boolean).length;
      if (filledSlots >= this.state.maxSlots - 1) {
        const isCritical = filledSlots >= this.state.maxSlots;
        const interval = isCritical
          ? (j.danger5BeepIntervalSec || 0.5)
          : (j.danger4BeepIntervalSec || 1.15);
        this.state.dangerBeepTimer += rawStep;
        if (this.state.dangerBeepTimer >= interval) {
          this.state.dangerBeepTimer = 0;
          this._emit("onSound", "danger_beep", isCritical);
        }
      } else {
        this.state.dangerBeepTimer = 0;
      }

      // 0. Resolve Phase-1 Hit-Squashed Pixels -> Phase-2 Shatter Pop!
      for (let i = this.state.hittingPixels.length - 1; i >= 0; i--) {
        const px = this.state.hittingPixels[i];
        if (!px.alive) {
          this.state.hittingPixels.splice(i, 1);
          continue;
        }
        px.hitSquashTimer -= step;
        if (px.hitSquashTimer <= 0) {
          this.state.hittingPixels.splice(i, 1);
          this._destroyPixel(px);
        }
      }

      // 1. Update Projectiles
      for (let i = this.state.projectiles.length - 1; i >= 0; i--) {
        const pr = this.state.projectiles[i];
        pr.t += step / pr.dur;
        if (pr.t >= 1) {
          pr.alive = false;
          this._hitPixel(pr.targetPixel, pr);
          this.state.projectiles.splice(i, 1);
        } else {
          const u = pr.t;
          pr.x = pr.sx + (pr.tx - pr.sx) * u;
          pr.z = pr.sz + (pr.tz - pr.sz) * u;
          pr.y = 0.72 + Math.sin(u * Math.PI) * 0.65;
        }
      }

      // 2. Update Conveyor Pods (V4.2.0 Snappy Pace + Lv.1~5 Early Boost + 3.15x Empty-Stretch Fast-Pass!)
      const gp = this.cfg.gameplay || {};
      const spd = this.getEffectiveConveyorSpeed();
      const fastMult = gp.conveyorFastPassMult != null ? gp.conveyorFastPassMult : 3.15;
      const fastAccel = gp.conveyorFastPassAccel != null ? gp.conveyorFastPassAccel : 28.0;
      const minSp = gp.minPodSpacing || 1.75;
      const perim = this.board.perimeter;

      for (let i = this.state.conveyorPods.length - 1; i >= 0; i--) {
        const pod = this.state.conveyorPods[i];
        if (pod.entryTimer > 0) {
          pod.entryTimer = Math.max(0, pod.entryTimer - step);
          if (pod.entryTimer <= 0 && !pod.justLanded) {
            pod.justLanded = true;
            pod.bounce = j.boardingBounce != null ? j.boardingBounce : 1.18;
            const cCfg = this.cfg.colors[pod.color];
            this._emit("onSound", "boarding");
            this._emit("onVfx", "boarding_sparkle", {
              x: pod.x,
              z: pod.z,
              color: cCfg ? cCfg.hex : 0xfde047,
            });
          }
          continue;
        }

        const hasTargetNearby = this._podHasTargetNearby(pod) || pod.firingGlowTimer > 0.14;
        let targetMult = hasTargetNearby ? 1.0 : fastMult;

        for (const other of this.state.conveyorPods) {
          if (other === pod || other.entryTimer > 0) continue;
          const gapAhead = ((other.dist - pod.dist) % perim + perim) % perim;
          if (gapAhead > 0 && gapAhead < minSp * 0.92) {
            targetMult = Math.min(targetMult, other.speedMult || 1.0);
          }
        }

        pod.speedMult += (targetMult - (pod.speedMult || 1.0)) * Math.min(1, fastAccel * step);
        pod.isFastPass = pod.speedMult > 1.25;
        if (pod.isFastPass) this.state.fastPassTicks += 1;

        const deltaDist = spd * pod.speedMult * step;
        pod.dist = (pod.dist + deltaDist) % perim;
        pod.travelled = (pod.travelled || 0) + deltaDist;
        if (pod.recoil > 0) pod.recoil = Math.max(0, pod.recoil - step * 8.2);
        if (pod.bounce > 0) pod.bounce = Math.max(0, pod.bounce - step * 5.2);
        if (pod.firingGlowTimer > 0) pod.firingGlowTimer = Math.max(0, pod.firingGlowTimer - rawStep);
        if (pod.muzzleFlashTimer > 0) pod.muzzleFlashTimer = Math.max(0, pod.muzzleFlashTimer - rawStep);
        if (pod.fireCooldown > 0) pod.fireCooldown -= step;

        const pos = this.sampleTrack(pod.dist);
        pod.x = pos.x;
        pod.z = pos.z;
        pod.edge = pos.edge;
        pod.aimAngle = Math.atan2(pos.aimX, pos.aimZ);

        if (pod.ammo > 0 && pod.fireCooldown <= 0 && this.state.status === "playing") {
          const target = this._findLineOfSightTarget(pod);
          if (target) {
            this._fireShot(pod, target);
            changed = true;
          }
        }

        // Ammo depleted OR no targets left for this color -> clean celebratory exit!
        if (pod.ammo <= 0 || !this._boardHasAnyTargetForColor(pod.color)) {
          const cCfg = this.cfg.colors[pod.color];
          this._emit("onSound", "unit_clear");
          this._emit("onVfx", "pod_clear", { x: pod.x, z: pod.z, color: cCfg ? cCfg.hex : 0xfde047 });
          this.state.conveyorPods.splice(i, 1);
          changed = true;
          continue;
        }

        if ((pod.travelled || 0) >= perim - 0.12) {
          this.state.conveyorPods.splice(i, 1);
          this._parkPodInWaitingSlot(pod);
          changed = true;
        }
      }

      // 3. Zero-Dead-Time Auto-Boarding (when belt is empty & a matching dragon is ready!) + Idle Tap Hint
      if (this.state.conveyorPods.length === 0 && this.state.clearedPixels < this.state.totalPixels) {
        this.state.emptyBeltSec = (this.state.emptyBeltSec || 0) + rawStep;
        const canAutoNow =
          gp.autoBoardEnabled !== false &&
          this.gameplayActive &&
          (!gp.autoBoardRequireFirstTapOnLv1 || this.state.stageId > 1 || this.state.launchesCount >= 1);
        const autoDelay = gp.autoBoardDelaySec != null ? gp.autoBoardDelaySec : 0.68;
        if (canAutoNow && this.state.emptyBeltSec >= autoDelay && this.canLaunchToConveyor().ok) {
          const exposed = this.getExposedColors();
          const filterColor = this.state.beltMode === "color_filter" ? this.state.beltAllowedColor : null;
          const bossExposed = this.state.pixels.some((p) => p.alive && p.exposed && p.gimmick === "boss");
          const canShootNow = (col) => (bossExposed || exposed.has(col)) && (!filterColor || col === filterColor);

          let autoRes = null;
          // Priority 1: Waiting slot dragon that can shoot immediately!
          for (let si = 0; si < this.state.waitingSlots.length; si++) {
            const u = this.state.waitingSlots[si];
            if (u && canShootNow(u.color)) {
              autoRes = this.launchFromWaitingSlot(si);
              break;
            }
          }
          // Priority 2: Front queue lane dragon that can shoot immediately!
          if (!autoRes) {
            for (let li = 0; li < this.state.lanes.length; li++) {
              const u = this.state.lanes[li][0];
              if (!u || !canShootNow(u.color)) continue;
              const lk = this.findLinkedPartner(li);
              if (lk.linked && !lk.ready) continue;
              autoRes = this.launchFromLane(li);
              break;
            }
          }
          if (autoRes && autoRes.ok) {
            this.state.autoBoardCount = (this.state.autoBoardCount || 0) + 1;
            this.state.emptyBeltSec = 0;
            this._emit("onAutoBoard", autoRes.pod);
            changed = true;
          }
        }
      } else {
        this.state.emptyBeltSec = 0;
      }

      this.state.idleSec += rawStep;
      const hintDelay = this.state.conveyorPods.length === 0
        ? (gp.idleHintEmptyBeltSec != null ? gp.idleHintEmptyBeltSec : 0.55)
        : (gp.idleHintBusyBeltSec != null ? gp.idleHintBusyBeltSec : 2.20);
      const prevHint = this.state.idleHint;
      const nextHint = this.state.idleSec >= hintDelay ? this.getBestLaunchSuggestion() : null;
      const hintChanged =
        (!!prevHint !== !!nextHint) ||
        (prevHint && nextHint && (prevHint.source !== nextHint.source || prevHint.index !== nextHint.index || prevHint.color !== nextHint.color));
      if (hintChanged) {
        this.state.idleHint = nextHint;
        changed = true;
      }

      if (changed) {
        this._emit("onStateChange");
      }
      this._checkJamOrRescue();
    }
  }

  window.KPFEngine = KPFEngine;
})();
