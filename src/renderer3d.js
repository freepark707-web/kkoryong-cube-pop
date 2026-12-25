// ============================================================================
// 꼬룡이 픽셀 플로우 3D — Commercial 3D Studio Renderer (Three.js PBR + 3-View Pods)
// ============================================================================
(function () {
  "use strict";

  class KPFRenderer3D {
    constructor(canvas, cfg) {
      this.canvas = canvas;
      this.cfg = cfg;
      this.time = 0;
      this.textures = {};
      this.ammoBadgeCache = new Map();
      this.podVisuals = new Map();
      this.projVisuals = new Map();
      this.gimmickOverlays = new Map();
      this.gimmickIconCache = new Map();
      this.shards = [];
      this.rings = [];
      this.beams = [];
      this.popStars = [];
      this.lineFlashes = [];
      this.victoryDancers = [];
      this.victoryActive = false;
      this.victoryElapsed = 0;
      this.victoryWavesFired = 0;
      this.onFireworkPop = null;
      this.conveyorMats = [];
      this.cornerRollers = [];
      this.ledBulbs = [];
      this.pixelMeshes = null;
      this.pixelIndexMap = new Map();
      this.dummy = new THREE.Object3D();
      this.tmpColor = new THREE.Color();
      this.flashTintColor = new THREE.Color(0xfffbeb);
      this.lockedShadowColor = new THREE.Color(0x334155);
      this.shakeTime = 0;
      this.shakeDur = 0.06;
      this.shakePower = 0;
      this.zoomPunchTime = 0;
      this.zoomPunchDur = 0.25;
      this.zoomPunchAmt = 0;
      this.camDirTmp = new THREE.Vector3();

      this._initThree();
      this._initLightingAndEnv();
      this._initGeometries();
      this._preloadTextures();
    }

    _initThree() {
      this.scene = new THREE.Scene();
      this.scene.background = null; // Transparent so crisp CSS studio gradient shines through!

      this.camera = new THREE.PerspectiveCamera(this.cfg.graphics.cameraFov || 36, 1, 0.5, 160);
      this.cameraBasePos = new THREE.Vector3(0, 17.5, 12.2);
      this.cameraLookAt = new THREE.Vector3(0, 0.2, 0.35);
      this.camera.position.copy(this.cameraBasePos);
      this.camera.lookAt(this.cameraLookAt);

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = this.cfg.graphics.toneExposure || 1.04;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.worldGroup = new THREE.Group();
      this.scene.add(this.worldGroup);
      this.fxGroup = new THREE.Group();
      this.scene.add(this.fxGroup);

      this.resize();
    }

    _initLightingAndEnv() {
      // Calibrated Apple-Arcade studio lighting: deep rich candy colors, ZERO washout!
      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 0.56);
      hemi.position.set(0, 25, 0);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfffbeb, 0.84);
      key.position.set(8, 22, 12);
      key.castShadow = true;
      key.shadow.mapSize.width = 1024;
      key.shadow.mapSize.height = 1024;
      key.shadow.camera.near = 4;
      key.shadow.camera.far = 52;
      const d = 12;
      key.shadow.camera.left = -d;
      key.shadow.camera.right = d;
      key.shadow.camera.top = d;
      key.shadow.camera.bottom = -d;
      key.shadow.bias = -0.0006;
      this.scene.add(key);

      const rim = new THREE.DirectionalLight(0x93c5fd, 0.34);
      rim.position.set(-10, 12, -10);
      this.scene.add(rim);

      // Subtle studio reflection environment (kept restrained so colors stay vivid & saturated!)
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0x64748b);
        const topPanel = new THREE.Mesh(
          new THREE.PlaneGeometry(18, 18),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide })
        );
        topPanel.position.set(0, 12, 0);
        topPanel.rotation.x = Math.PI / 2;
        envScene.add(topPanel);
        const warmPanel = new THREE.Mesh(
          new THREE.PlaneGeometry(12, 8),
          new THREE.MeshBasicMaterial({ color: 0xfef3c7, side: THREE.DoubleSide })
        );
        warmPanel.position.set(12, 6, 8);
        warmPanel.lookAt(0, 0, 0);
        envScene.add(warmPanel);
        this.envRT = pmrem.fromScene(envScene, 0.04);
        this.scene.environment = this.envRT.texture;
        pmrem.dispose();
      } catch (_) {}
    }

    _createRoundedRectShape(w, h, r) {
      const s = new THREE.Shape();
      const hw = w * 0.5;
      const hh = h * 0.5;
      const rr = Math.min(r, hw * 0.9, hh * 0.9);
      s.moveTo(-hw + rr, -hh);
      s.lineTo(hw - rr, -hh);
      s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
      s.lineTo(hw, hh - rr);
      s.quadraticCurveTo(hw, hh, hw - rr, hh);
      s.lineTo(-hw + rr, hh);
      s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
      s.lineTo(-hw, -hh + rr);
      s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
      return s;
    }

    _initGeometries() {
      const g = this.cfg.graphics;
      const sz = g.cubeSize || 0.72;
      const h = g.cubeHeight || 0.56;
      const bev = g.cubeBevel || 0.075;

      // Glossy rounded-bevel toy pixel cube!
      const inner = sz - bev * 2;
      const shape = this._createRoundedRectShape(inner, inner, 0.11);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.12, h - bev * 2),
        bevelEnabled: true,
        bevelThickness: bev,
        bevelSize: bev,
        bevelSegments: 3,
        curveSegments: 6,
      });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, bev, 0);
      geo.computeVertexNormals();
      this.roundedCubeGeo = geo;

      // Mini shard, spark, 3D star-coin, and muzzle-flash geometries for V1.2.0 Juice!
      this.shardGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
      this.sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
      this.starGeo = new THREE.OctahedronGeometry(0.28, 0);
      this.muzzleGeo = new THREE.ConeGeometry(0.24, 0.56, 7);
      this.muzzleGeo.rotateX(Math.PI / 2);

      // Projectile geometries
      this.projGeos = {
        orb: new THREE.SphereGeometry(0.24, 14, 12),
        star: new THREE.OctahedronGeometry(0.27, 0),
        bubble: new THREE.SphereGeometry(0.26, 14, 12),
        donut: new THREE.TorusGeometry(0.22, 0.095, 10, 18),
        gem: new THREE.OctahedronGeometry(0.25, 0),
      };
    }

    getTexture(path, flipX = false) {
      const key = flipX ? `${path}__flipX` : path;
      if (this.textures[key]) return this.textures[key];
      const embedded = window.KPF_SPRITE_DATA && window.KPF_SPRITE_DATA[path];
      const tex = new THREE.Texture();
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      const img = new Image();
      img.onload = () => {
        if (flipX) {
          const c = document.createElement("canvas");
          c.width = img.naturalWidth || img.width;
          c.height = img.naturalHeight || img.height;
          const ctx = c.getContext("2d");
          ctx.translate(c.width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, 0);
          tex.image = c;
        } else {
          tex.image = img;
        }
        tex.needsUpdate = true;
      };
      img.src = embedded || path;
      this.textures[key] = tex;
      return tex;
    }

    _preloadTextures() {
      for (const c of Object.values(this.cfg.colors || {})) {
        if (c.sprites) {
          this.getTexture(c.sprites.front, false);
          this.getTexture(c.sprites.side, false);
          this.getTexture(c.sprites.side, true);
          this.getTexture(c.sprites.back, false);
        }
      }
    }

    _makeConveyorTexture(direction = "right") {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#263347";
      ctx.fillRect(0, 0, 128, 128);

      // Clean perpendicular rubber belt treads (NO rotation stretching!)
      ctx.fillStyle = "#1d2838";
      if (direction === "right" || direction === "left") {
        for (let x = 0; x < 128; x += 32) ctx.fillRect(x, 0, 10, 128);
      } else {
        for (let y = 0; y < 128; y += 32) ctx.fillRect(0, y, 128, 10);
      }

      // Crisp directional chevron arrow
      ctx.save();
      ctx.translate(64, 64);
      if (direction === "left") ctx.rotate(Math.PI);
      else if (direction === "up") ctx.rotate(-Math.PI / 2);
      else if (direction === "down") ctx.rotate(Math.PI / 2);

      ctx.strokeStyle = "rgba(254, 240, 138, 0.85)";
      ctx.lineWidth = 11;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-18, -30);
      ctx.lineTo(22, 0);
      ctx.lineTo(-18, 30);
      ctx.stroke();
      ctx.restore();

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    _makeAmmoBadgeTexture(num, cssHex, special = null) {
      const spIco = special === "pierce" ? "⚡" : special === "aoe" ? "🌀" : special === "blast" ? "💥" : "";
      const key = `${num}_${cssHex}_${spIco}`;
      if (this.ammoBadgeCache.has(key)) return this.ammoBadgeCache.get(key);
      const c = document.createElement("canvas");
      c.width = 148;
      c.height = 72;
      const ctx = c.getContext("2d");
      const r = 30;
      ctx.beginPath();
      ctx.moveTo(8 + r, 8);
      ctx.lineTo(140 - r, 8);
      ctx.quadraticCurveTo(140, 8, 140, 8 + r);
      ctx.lineTo(140, 64 - r);
      ctx.quadraticCurveTo(140, 64, 140 - r, 64);
      ctx.lineTo(8 + r, 64);
      ctx.quadraticCurveTo(8, 64, 8, 64 - r);
      ctx.lineTo(8, 8 + r);
      ctx.quadraticCurveTo(8, 8, 8 + r, 8);
      ctx.closePath();
      ctx.fillStyle = spIco ? "#1e1b4b" : "#0f172a";
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = spIco ? "#fde047" : (cssHex || "#fde047");
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "900 28px 'Pretendard', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${spIco}${num}발`, 74, 38);

      const tex = new THREE.CanvasTexture(c);
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      this.ammoBadgeCache.set(key, tex);
      return tex;
    }

    _makeBoardGridTexture(rows, cols) {
      const cell = 48;
      const pad = 16;
      const c = document.createElement("canvas");
      c.width = cols * cell + pad * 2;
      c.height = rows * cell + pad * 2;
      const ctx = c.getContext("2d");

      // Rich deep slate-indigo puzzle board mat so bright 3D candy cubes POP 3x sharper!
      const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
      grad.addColorStop(0, "#1e293b");
      grad.addColorStop(0.5, "#243247");
      grad.addColorStop(1, "#1a2436");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, c.width, c.height);

      // Subtle rounded inner border trim
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, c.width - 8, c.height - 8);

      // Tactile 1:1 recessed dimple slots for every pixel cell!
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const x = pad + col * cell + 5;
          const y = pad + r * cell + 5;
          const w = cell - 10;
          ctx.fillStyle = "rgba(15, 23, 42, 0.42)";
          ctx.beginPath();
          ctx.roundRect(x, y, w, w, 9);
          ctx.fill();
          ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      const tex = new THREE.CanvasTexture(c);
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      return tex;
    }

    _makeSoftShadowTexture() {
      if (this._softShadowTex) return this._softShadowTex;
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(128, 128, 42, 128, 128, 124);
      g.addColorStop(0, "rgba(15, 23, 42, 0.78)");
      g.addColorStop(0.65, "rgba(15, 23, 42, 0.36)");
      g.addColorStop(1, "rgba(15, 23, 42, 0.0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      this._softShadowTex = new THREE.CanvasTexture(c);
      return this._softShadowTex;
    }

    // Photorealistic warm sunlit oak wood-grain texture for the tabletop machine frame!
    _makeWoodGrainTexture() {
      if (this._woodTex) return this._woodTex;
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      const grad = ctx.createLinearGradient(0, 0, 256, 256);
      grad.addColorStop(0, "#b87a44");
      grad.addColorStop(0.5, "#a46634");
      grad.addColorStop(1, "#8d5224");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 42; i++) {
        const y = (i / 42) * 256;
        ctx.strokeStyle = i % 3 === 0 ? "rgba(74, 38, 12, 0.24)" : "rgba(254, 215, 170, 0.14)";
        ctx.lineWidth = 1.5 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(85, y + Math.sin(i) * 5, 170, y - Math.cos(i) * 5, 256, y);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(0.28, 0.28);
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      this._woodTex = tex;
      return tex;
    }

    _makeGimmickIconTexture(kind, subVal = "") {
      const cacheKey = `${kind}_${subVal}`;
      if (this.gimmickIconCache.has(cacheKey)) return this.gimmickIconCache.get(cacheKey);
      const isWide = kind === "boss";
      const c = document.createElement("canvas");
      c.width = isWide ? 180 : 96;
      c.height = isWide ? 84 : 96;
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, c.width, c.height);

      const drawCircleBadge = (fill, stroke, emoji, fontSize = 44) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(48, 48, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = `900 ${fontSize}px 'Segoe UI Emoji', system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(emoji, 48, 51);
      };

      if (kind === "ice") {
        drawCircleBadge("rgba(224, 242, 254, 0.92)", "#38bdf8", "❄️", 42);
      } else if (kind === "covered") {
        drawCircleBadge("rgba(254, 249, 195, 0.94)", "#f59e0b", "🎁", 42);
      } else if (kind === "steel") {
        drawCircleBadge("rgba(51, 65, 85, 0.96)", "#cbd5e1", "🔩", 42);
      } else if (kind === "key") {
        drawCircleBadge("rgba(254, 240, 138, 0.96)", "#d97706", "🔑", 44);
      } else if (kind === "locked") {
        drawCircleBadge("rgba(30, 41, 59, 0.94)", "#94a3b8", "🔒", 40);
      } else if (kind === "spread") {
        drawCircleBadge("rgba(76, 29, 149, 0.92)", "#a3e635", "🦠", 44);
      } else if (kind === "bomb") {
        const turns = Number(subVal) || 0;
        const urgent = turns <= 2;
        ctx.fillStyle = urgent ? "rgba(220, 38, 38, 0.96)" : "rgba(15, 23, 42, 0.94)";
        ctx.strokeStyle = urgent ? "#fef08a" : "#ef4444";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(48, 48, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = "900 28px 'Segoe UI Emoji', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("💣", 48, 30);
        ctx.fillStyle = urgent ? "#fef08a" : "#ffffff";
        ctx.font = "900 34px 'Pretendard', system-ui, sans-serif";
        ctx.fillText(`${turns}`, 48, 63);
      } else if (kind === "boss") {
        const [hp, maxHp] = String(subVal).split("/").map((n) => Number(n) || 1);
        const pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
        ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(6, 6, 168, 72, 20);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fef08a";
        ctx.font = "900 26px 'Pretendard', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`👑 ${hp}/${maxHp}`, 90, 31);
        // Live mini HP bar
        ctx.fillStyle = "#334155";
        ctx.beginPath();
        ctx.roundRect(18, 52, 144, 15, 7);
        ctx.fill();
        ctx.fillStyle = pct > 0.35 ? "#f59e0b" : "#ef4444";
        ctx.beginPath();
        ctx.roundRect(18, 52, Math.max(8, 144 * pct), 15, 7);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      this.gimmickIconCache.set(cacheKey, tex);
      return tex;
    }

    _ensureGimmickOverlay(px) {
      if (!px || !px.alive || !px.gimmick) return;
      if (this.gimmickOverlays.has(px.id)) return;
      if (!this._gimmickCapGeo) {
        this._gimmickCapGeo = new THREE.BoxGeometry(0.74, 0.22, 0.74);
        this._iceCapMat = new THREE.MeshStandardMaterial({
          color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.28,
          roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.76,
        });
        this._steelCapMat = new THREE.MeshStandardMaterial({
          color: 0x475569, emissive: 0x0f172a, emissiveIntensity: 0.2,
          roughness: 0.28, metalness: 0.82,
        });
        this._spreadCapMat = new THREE.MeshStandardMaterial({
          color: 0x84cc16, emissive: 0x4d7c0f, emissiveIntensity: 0.45,
          roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.78,
        });
        this._bossCrownMat = new THREE.MeshStandardMaterial({
          color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.35,
          roughness: 0.22, metalness: 0.65,
        });
      }

      const grp = new THREE.Group();
      grp.position.set(px.wx, 0, px.wz);
      const baseY = px.exposed ? 0.62 : 0.44;

      if (px.gimmick === "ice") {
        const cap = new THREE.Mesh(this._gimmickCapGeo, this._iceCapMat);
        cap.position.y = baseY;
        grp.add(cap);
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._makeGimmickIconTexture("ice"), transparent: true, depthTest: false }));
        spr.position.y = baseY + 0.30;
        spr.scale.set(0.54, 0.54, 1);
        grp.add(spr);
        grp.userData = { kind: "ice", cap, spr };
      } else if (px.gimmick === "covered") {
        const cCfg = this.cfg.colors[px.coverColor] || this.cfg.colors.orange;
        const wrapMat = new THREE.MeshStandardMaterial({
          color: cCfg.hex, roughness: 0.34, metalness: 0.06,
        });
        const cap = new THREE.Mesh(this._gimmickCapGeo, wrapMat);
        cap.position.y = baseY;
        grp.add(cap);
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._makeGimmickIconTexture("covered"), transparent: true, depthTest: false }));
        spr.position.y = baseY + 0.30;
        spr.scale.set(0.54, 0.54, 1);
        grp.add(spr);
        grp.userData = { kind: "covered", cap, spr };
      } else if (px.gimmick === "steel") {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 0.76), this._steelCapMat);
        cap.position.y = 0.66;
        grp.add(cap);
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._makeGimmickIconTexture("steel"), transparent: true, depthTest: false }));
        spr.position.y = 0.96;
        spr.scale.set(0.54, 0.54, 1);
        grp.add(spr);
        grp.userData = { kind: "steel", cap, spr };
      } else if (px.gimmick === "key") {
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._makeGimmickIconTexture("key"), transparent: true, depthTest: false }));
        spr.position.y = 0.98;
        spr.scale.set(0.66, 0.66, 1);
        grp.add(spr);
        grp.userData = { kind: "key", spr };
      } else if (px.gimmick === "locked") {
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._makeGimmickIconTexture("locked"), transparent: true, depthTest: false }));
        spr.position.y = px.exposed ? 0.88 : 0.72;
        spr.scale.set(0.56, 0.56, 1);
        grp.add(spr);
        grp.userData = { kind: "locked", spr };
      } else if (px.gimmick === "bomb") {
        const sprMat = new THREE.SpriteMaterial({ map: this._makeGimmickIconTexture("bomb", px.bombTurns), transparent: true, depthTest: false });
        const spr = new THREE.Sprite(sprMat);
        spr.position.y = px.exposed ? 0.98 : 0.82;
        spr.scale.set(0.76, 0.76, 1);
        grp.add(spr);
        grp.userData = { kind: "bomb", spr, sprMat, lastVal: px.bombTurns };
      } else if (px.gimmick === "spread") {
        const cap = new THREE.Mesh(this._gimmickCapGeo, this._spreadCapMat);
        cap.position.y = baseY;
        grp.add(cap);
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._makeGimmickIconTexture("spread"), transparent: true, depthTest: false }));
        spr.position.y = baseY + 0.32;
        spr.scale.set(0.60, 0.60, 1);
        grp.add(spr);
        grp.userData = { kind: "spread", cap, spr };
      } else if (px.gimmick === "boss") {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.84), this._bossCrownMat);
        cap.position.y = 1.15;
        grp.add(cap);
        const val = `${px.hp}/${px.maxHp}`;
        const sprMat = new THREE.SpriteMaterial({ map: this._makeGimmickIconTexture("boss", val), transparent: true, depthTest: false });
        const spr = new THREE.Sprite(sprMat);
        spr.position.y = 1.68;
        spr.scale.set(1.55, 0.72, 1);
        grp.add(spr);
        grp.userData = { kind: "boss", cap, spr, sprMat, lastVal: val };
      }
      this.worldGroup.add(grp);
      this.gimmickOverlays.set(px.id, grp);
    }

    // ------------------------------------------------------------------------
    // Load Stage 3D Board + Conveyor Belt + Instanced Rounded Pixel Cubes
    // ------------------------------------------------------------------------
    loadStage(board, state) {
      // Clear previous world objects
      while (this.worldGroup.children.length > 0) {
        this.worldGroup.remove(this.worldGroup.children[0]);
      }
      this.podVisuals.clear();
      this.projVisuals.clear();
      this.gimmickOverlays.clear();
      this.conveyorMats = [];
      this.cornerRollers = [];
      this.ledBulbs = [];
      this.pixelIndexMap.clear();
      this._clearFx();

      const g = this.cfg.graphics;
      const trayW = board.halfW * 2 + 1.25;
      const trayD = board.halfH * 2 + 1.25;

      // 0. 3D Toy-Factory Studio Pedestal Base + Soft Contact Drop Shadow (Apple Arcade Tabletop Depth!)
      if (g.studioPedestal !== false) {
        const pedW = board.trackHalfX * 2 + (g.trackWidth || 1.52) + 0.85;
        const pedD = board.trackHalfZ * 2 + (g.trackWidth || 1.52) + 0.85;
        const pedShape = this._createRoundedRectShape(pedW, pedD, 0.95);
        const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
          depth: 0.56,
          bevelEnabled: true,
          bevelThickness: 0.14,
          bevelSize: 0.14,
          bevelSegments: 3,
        });
        pedGeo.rotateX(-Math.PI / 2);
        pedGeo.translate(0, -0.84, 0);
        const usePastelPed = g.pedestalStyle === "pastel_ceramic";
        const pedMat = new THREE.MeshStandardMaterial({
          map: usePastelPed ? null : this._makeWoodGrainTexture(),
          color: usePastelPed ? 0xf8fafc : 0xffffff,
          roughness: usePastelPed ? 0.36 : 0.46,
          metalness: 0.04,
          envMapIntensity: 0.35,
        });
        const pedMesh = new THREE.Mesh(pedGeo, pedMat);
        pedMesh.receiveShadow = true;
        this.worldGroup.add(pedMesh);

        const aoTex = this._makeSoftShadowTexture();
        const aoPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(pedW + 3.6, pedD + 3.6),
          new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0.54, depthWrite: false })
        );
        aoPlane.rotation.x = -Math.PI / 2;
        aoPlane.position.y = -0.96;
        this.worldGroup.add(aoPlane);
      }

      // 1. Glossy Ceramic Rim Tray (top cleanly at y = 0.015 so recessed puzzle deck sits crisply above!)
      const trayShape = this._createRoundedRectShape(trayW, trayD, 0.62);
      const trayGeo = new THREE.ExtrudeGeometry(trayShape, {
        depth: 0.38,
        bevelEnabled: true,
        bevelThickness: 0.10,
        bevelSize: 0.10,
        bevelSegments: 3,
      });
      trayGeo.rotateX(-Math.PI / 2);
      trayGeo.translate(0, -0.46, 0);
      const trayMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.28,
        metalness: 0.08,
        envMapIntensity: 0.35,
      });
      const trayMesh = new THREE.Mesh(trayGeo, trayMat);
      trayMesh.receiveShadow = true;
      trayMesh.castShadow = true;
      this.worldGroup.add(trayMesh);

      // Recessed Slate-Indigo Puzzle Mat with 1:1 Tactile Grid Slot Dimples -> Candy Cubes POP 3x Sharper!
      const deckW = board.cols * board.gap + 0.36;
      const deckD = board.rows * board.gap + 0.36;
      const floorGeo = new THREE.PlaneGeometry(deckW, deckD);
      floorGeo.rotateX(-Math.PI / 2);
      const gridTex = g.boardGridOverlay !== false ? this._makeBoardGridTexture(board.rows, board.cols) : null;
      const floorMat = new THREE.MeshStandardMaterial({
        color: gridTex ? 0xffffff : 0x1e293b,
        map: gridTex || null,
        roughness: 0.68,
        metalness: 0.06,
        envMapIntensity: 0.22,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.y = 0.024;
      floorMesh.receiveShadow = true;
      this.worldGroup.add(floorMesh);

      // 2. 3D Conveyor Belt Perimeter + Live Chasing LED Rim Lights around all 4 sides!
      this.activeBeltMode = (state && state.beltMode) || "normal";
      this._buildConveyorTrack(board, this.activeBeltMode);

      // 3. Instanced Rounded-Bevel 3D Candy Pixel Cubes (Glossy Ceramic-Gummy PBR!)
      const count = Math.max(1, state.pixels.length);
      const cubeMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.20,
        metalness: 0.04,
        envMapIntensity: 0.42,
      });
      this.pixelMeshes = new THREE.InstancedMesh(this.roundedCubeGeo, cubeMat, count);
      this.pixelMeshes.castShadow = true;
      this.pixelMeshes.receiveShadow = true;
      this.pixelMeshes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      const j = this.cfg.juice || {};
      const lockedScaleY = j.innerLockedScaleY != null ? j.innerLockedScaleY : 0.70;
      state.pixels.forEach((px, idx) => {
        this.pixelIndexMap.set(px.id, idx);
        const visColKey = this._pixelVisualColorKey(px);
        const isLocked = !px.exposed && px.gimmick !== "steel" && px.gimmick !== "boss";
        this._computePixelColor(visColKey, isLocked ? 1.0 : 0.0, 0.0, this.tmpColor);
        this.pixelMeshes.setColorAt(idx, this.tmpColor);
        const sy = px.gimmick === "boss" ? 1.75 : px.gimmick === "steel" ? 1.04 : (isLocked ? lockedScaleY : 1.0);
        const sxz = px.gimmick === "boss" ? 1.12 : 1.0;
        px._visState = isLocked ? "locked" : "exposed";
        px._visColorKey = visColKey;
        px.scale = sy;
        this.dummy.position.set(px.wx, isLocked ? 0.01 : 0.03, px.wz);
        this.dummy.scale.set(sxz, sy, sxz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.pixelMeshes.setMatrixAt(idx, this.dummy.matrix);
      });
      if (this.pixelMeshes.instanceColor) this.pixelMeshes.instanceColor.needsUpdate = true;
      this.pixelMeshes.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(this.pixelMeshes);

      // 3-A. Instanced Soft Contact Shadows beneath EVERY 3D Cube (Plump Bouncy Tactile Depth!)
      this.cubeShadowMeshes = null;
      if (g.cubeContactShadows !== false) {
        const shScale = (g.cubeSize || 0.72) * (g.cubeContactShadowScale != null ? g.cubeContactShadowScale : 1.12);
        const shGeo = new THREE.PlaneGeometry(shScale, shScale);
        shGeo.rotateX(-Math.PI / 2);
        const shMat = new THREE.MeshBasicMaterial({
          map: this._makeSoftShadowTexture(),
          transparent: true,
          opacity: g.cubeContactShadowOpacity != null ? g.cubeContactShadowOpacity : 0.44,
          depthWrite: false,
        });
        this.cubeShadowMeshes = new THREE.InstancedMesh(shGeo, shMat, count);
        this.cubeShadowMeshes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        state.pixels.forEach((px, idx) => {
          const sc = px.gimmick === "boss" ? 1.24 : (px.exposed ? 1.04 : 0.90);
          this.dummy.position.set(px.wx + 0.05, 0.032, px.wz + 0.07);
          this.dummy.scale.set(sc, 1, sc);
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.updateMatrix();
          this.cubeShadowMeshes.setMatrixAt(idx, this.dummy.matrix);
        });
        this.cubeShadowMeshes.instanceMatrix.needsUpdate = true;
        this.worldGroup.add(this.cubeShadowMeshes);
      }

      // 3-B. Build 3D Gimmick Overlays (🧊 Ice, 🎁 Covered, 🔩 Steel, 🔑 Key, 🔒 Lock, 💣 Bomb, 🦠 Spread, 👑 Boss)
      for (const px of state.pixels) {
        if (px.gimmick) this._ensureGimmickOverlay(px);
      }

      // 4. Auto-frame camera so the ENTIRE conveyor + pods fit with commercial breathing room!
      this.activeBoard = board;
      this._fitCameraToBoard();
    }

    _pixelVisualColorKey(px) {
      if (!px) return "blue";
      if (px.gimmick === "steel") return "__steel__";
      if (px.gimmick === "boss") return "__boss__";
      if (px.gimmick === "covered" && px.coverColor) return px.coverColor;
      return px.color;
    }

    // Compute calibrated linear-space cube color for:
    // - lockedAmt (0 = bright outer shootable, 1 = shadowed inner locked)
    // - flashAmt  (0..1 brief per-hit flash blend, zero screen overexposure)
    _computePixelColor(colorKey, lockedAmt, flashAmt, outCol) {
      const j = this.cfg.juice || {};
      const shade = j.innerLockedShade != null ? j.innerLockedShade : 0.42;
      const desat = j.innerLockedDesat != null ? j.innerLockedDesat : 0.35;
      if (colorKey === "__steel__") {
        outCol.setHex(0x64748b);
      } else if (colorKey === "__boss__") {
        outCol.setHex(0x1e1b4b);
      } else {
        const cCfg = this.cfg.colors[colorKey];
        outCol.setHex(cCfg ? cCfg.hex : 0xffffff);
      }
      if (lockedAmt > 0.001) {
        outCol.lerp(this.lockedShadowColor, desat * lockedAmt);
        const mult = 1 - (1 - shade) * lockedAmt;
        outCol.multiplyScalar(mult);
      }
      if (flashAmt > 0.001) {
        outCol.lerp(this.flashTintColor, flashAmt);
      }
      if (outCol.convertSRGBToLinear) outCol.convertSRGBToLinear();
      return outCol;
    }

    _buildConveyorTrack(board, beltMode = "normal") {
      const tw = this.cfg.graphics.trackWidth || 1.48;
      const hx = board.trackHalfX;
      const hz = board.trackHalfZ;
      const lenX = hx * 2 + tw;
      const lenZ = hz * 2 + tw;
      const isRev = beltMode === "reverse";

      const railMat = new THREE.MeshStandardMaterial({
        color: beltMode === "fast" ? 0xfde68a : isRev ? 0xc4b5fd : 0xe2e8f0,
        roughness: 0.25,
        metalness: 0.65,
      });
      const rollerMat = new THREE.MeshStandardMaterial({
        color: beltMode === "fast" ? 0xf97316 : isRev ? 0x8b5cf6 : 0xf59e0b,
        roughness: 0.28,
        metalness: 0.55,
      });

      const sides = isRev ? [
        // Reverse: Bottom moves R->L, Top moves L->R, Right moves T->B, Left moves B->T
        { x: 0, z: hz, w: lenX, d: tw, dir: "left", repX: Math.round(lenX / 1.15), repY: 1, axis: "u", sign: 1 },
        { x: 0, z: -hz, w: lenX, d: tw, dir: "right", repX: Math.round(lenX / 1.15), repY: 1, axis: "u", sign: -1 },
        { x: hx, z: 0, w: tw, d: lenZ - tw * 0.9, dir: "down", repX: 1, repY: Math.round(lenZ / 1.15), axis: "v", sign: 1 },
        { x: -hx, z: 0, w: tw, d: lenZ - tw * 0.9, dir: "up", repX: 1, repY: Math.round(lenZ / 1.15), axis: "v", sign: -1 },
      ] : [
        { x: 0, z: hz, w: lenX, d: tw, dir: "right", repX: Math.round(lenX / 1.15), repY: 1, axis: "u", sign: -1 },
        { x: 0, z: -hz, w: lenX, d: tw, dir: "left", repX: Math.round(lenX / 1.15), repY: 1, axis: "u", sign: 1 },
        { x: hx, z: 0, w: tw, d: lenZ - tw * 0.9, dir: "up", repX: 1, repY: Math.round(lenZ / 1.15), axis: "v", sign: -1 },
        { x: -hx, z: 0, w: tw, d: lenZ - tw * 0.9, dir: "down", repX: 1, repY: Math.round(lenZ / 1.15), axis: "v", sign: 1 },
      ];

      for (const s of sides) {
        const tex = this._makeConveyorTexture(s.dir);
        tex.repeat.set(s.repX, s.repY);
        const beltMat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.62,
          metalness: 0.08,
          envMapIntensity: 0.22,
        });
        const belt = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.24, s.d), beltMat);
        belt.position.set(s.x, -0.14, s.z);
        belt.receiveShadow = true;
        this.worldGroup.add(belt);
        this.conveyorMats.push({ tex, axis: s.axis, sign: s.sign });
      }

      // Outer chrome trim frame
      const outerX = hx + tw * 0.52;
      const outerZ = hz + tw * 0.52;
      const rails = [
        { x: 0, z: outerZ, w: outerX * 2 + 0.16, d: 0.16 },
        { x: 0, z: -outerZ, w: outerX * 2 + 0.16, d: 0.16 },
        { x: outerX, z: 0, w: 0.16, d: outerZ * 2 },
        { x: -outerX, z: 0, w: 0.16, d: outerZ * 2 },
      ];
      for (const r of rails) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.34, r.d), railMat);
        mesh.position.set(r.x, -0.06, r.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.worldGroup.add(mesh);
      }

      // 4 Corner spinning brass rollers + glossy dark cap bolts
      for (const [cx, cz] of [
        [-hx, hz],
        [hx, hz],
        [hx, -hz],
        [-hx, -hz],
      ]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.34, 14), rollerMat);
        cap.position.set(cx, -0.04, cz);
        cap.castShadow = true;
        this.worldGroup.add(cap);
        this.cornerRollers.push(cap);
      }

      // Live Chasing Toy-Arcade LED Rim Bulbs along outer conveyor frame!
      const ledTotal = this.cfg.graphics.conveyorLedCount != null ? this.cfg.graphics.conveyorLedCount : 16;
      if (ledTotal >= 4) {
        const perSide = Math.max(2, Math.round(ledTotal / 4));
        const ledGeo = new THREE.SphereGeometry(0.11, 10, 8);
        const bulbCoords = [];
        for (let i = 0; i < perSide; i++) {
          const t = (i + 0.5) / perSide;
          bulbCoords.push([-outerX + t * outerX * 2, outerZ]);
        }
        for (let i = 0; i < perSide; i++) {
          const t = (i + 0.5) / perSide;
          bulbCoords.push([outerX, outerZ - t * outerZ * 2]);
        }
        for (let i = 0; i < perSide; i++) {
          const t = (i + 0.5) / perSide;
          bulbCoords.push([outerX - t * outerX * 2, -outerZ]);
        }
        for (let i = 0; i < perSide; i++) {
          const t = (i + 0.5) / perSide;
          bulbCoords.push([-outerX, -outerZ + t * outerZ * 2]);
        }
        bulbCoords.forEach(([bx, bz], idx) => {
          const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
          const bulb = new THREE.Mesh(ledGeo, mat);
          bulb.position.set(bx, 0.14, bz);
          this.worldGroup.add(bulb);
          this.ledBulbs.push({ mesh: bulb, mat, idx });
        });
      }

      // Glowing Entry Launch Gate pad + crisp "▲ 탑승" 3D sign at bottom-left corner (-hx, hz)
      const gateRing = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.78, 24),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
      );
      gateRing.rotation.x = -Math.PI / 2;
      gateRing.position.set(-hx + 0.15, 0.03, hz);
      this.worldGroup.add(gateRing);
      this.entryGateRing = gateRing;

      // Floating "▲ 벨트 탑승" sign right at the launch gate so the conveyor role is unmistakable!
      const signCanvas = document.createElement("canvas");
      signCanvas.width = 256;
      signCanvas.height = 72;
      const sctx = signCanvas.getContext("2d");
      sctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      sctx.beginPath();
      sctx.roundRect(6, 8, 244, 56, 28);
      sctx.fill();
      sctx.lineWidth = 5;
      sctx.strokeStyle = "#4ade80";
      sctx.stroke();
      sctx.fillStyle = "#bbf7d0";
      sctx.font = "900 30px 'Pretendard', system-ui, sans-serif";
      sctx.textAlign = "center";
      sctx.textBaseline = "middle";
      sctx.fillText("▲ 벨트 탑승", 128, 37);
      const signTex = new THREE.CanvasTexture(signCanvas);
      if (THREE.sRGBEncoding) signTex.encoding = THREE.sRGBEncoding;
      const signSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex, transparent: true, depthTest: false }));
      signSpr.position.set(-hx + 0.45, 0.92, hz + 1.15);
      signSpr.scale.set(2.55, 0.72, 1);
      this.worldGroup.add(signSpr);
    }

    _fitCameraToBoard() {
      if (!this.activeBoard) return;
      const g = this.cfg.graphics || {};
      const w = this.canvas.clientWidth || 390;
      const h = this.canvas.clientHeight || 480;
      const aspect = Math.max(0.45, w / Math.max(1, h));
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();

      const padX = g.cameraPadX != null ? g.cameraPadX : 0.68;
      const padZ = g.cameraPadZ != null ? g.cameraPadZ : 0.72;
      const fitZoom = g.cameraFitZoom != null ? g.cameraFitZoom : 0.85;
      const minDist = g.cameraMinDist != null ? g.cameraMinDist : 10.6;
      const spanX = (this.activeBoard.trackHalfX + padX) * 2;
      const spanZ = (this.activeBoard.trackHalfZ + padZ) * 2;
      const fovRad = (this.camera.fov * Math.PI) / 180;
      const tanV = Math.tan(fovRad / 2);
      const tanH = tanV * aspect;

      const distV = (spanZ * 0.56 * fitZoom) / tanV;
      const distH = (spanX * 0.54 * fitZoom) / tanH;
      const dist = Math.max(distV, distH, minDist);

      // Larger, centered high-angle 3/4 isometric studio view!
      this.cameraBasePos.set(0, dist * 0.85, dist * 0.53);
      this.cameraLookAt.set(0, g.cameraLookY != null ? g.cameraLookY : 0.08, g.cameraLookZ != null ? g.cameraLookZ : 0.14);
      this.camera.position.copy(this.cameraBasePos);
      this.camera.lookAt(this.cameraLookAt);
    }

    resize() {
      const parent = this.canvas.parentElement;
      const w = (parent && parent.clientWidth) || window.innerWidth;
      const h = (parent && parent.clientHeight) || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, this.cfg.graphics.pixelRatioMax || 2.0);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
      this._fitCameraToBoard();
    }

    // ------------------------------------------------------------------------
    // 3D Toy Cannon Pod + 3-View Original 4-Dragon Visuals
    // ------------------------------------------------------------------------
    _createPodVisual(pod) {
      const cCfg = this.cfg.colors[pod.color] || this.cfg.colors.blue;
      const g = new THREE.Group();

      // 0. Active Firing Glow Aura Ring (lights up brightly while THIS dragon is shooting!)
      const auraMat = new THREE.MeshBasicMaterial({
        color: cCfg.hex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.0,
      });
      const firingAura = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.16, 26), auraMat);
      firingAura.rotation.x = -Math.PI / 2;
      firingAura.position.y = 0.045;
      g.add(firingAura);

      // 1. Glossy vivid color-matched toy capsule base + crisp dark skirt for sharp contrast!
      const hullColor = new THREE.Color(cCfg.hex);
      const hullMat = new THREE.MeshStandardMaterial({
        color: hullColor,
        roughness: 0.24,
        metalness: 0.1,
        envMapIntensity: 0.35,
      });
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.80, 0.12, 18),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.2 })
      );
      skirt.position.y = 0.06;
      g.add(skirt);

      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.42, 18), hullMat);
      hull.position.y = 0.28;
      hull.castShadow = true;
      hull.receiveShadow = true;
      g.add(hull);

      // Pearl-white bumper collar (pulses brightly while firing!)
      const rimMat = new THREE.MeshStandardMaterial({
        color: cCfg.podRim || 0xffffff,
        emissive: cCfg.hex,
        emissiveIntensity: 0.0,
        roughness: 0.28,
        metalness: 0.15,
        envMapIntensity: 0.3,
      });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.09, 10, 22), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.48;
      g.add(rim);

      // 2. Aiming 3D Turret Barrel + 3D Muzzle Flash Cone (pivots toward target & recoils on fire!)
      const turret = new THREE.Group();
      turret.position.y = 0.46;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.2, 0.66, 12),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.55, envMapIntensity: 0.4 })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.06, 0.60);
      barrel.castShadow = true;
      turret.add(barrel);

      const muzzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.05, 8, 14),
        hullMat
      );
      muzzleRing.position.set(0, 0.06, 0.93);
      turret.add(muzzleRing);

      const muzzleMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
      });
      const muzzleFlash = new THREE.Mesh(this.muzzleGeo, muzzleMat);
      muzzleFlash.position.set(0, 0.06, 1.18);
      muzzleFlash.visible = false;
      turret.add(muzzleFlash);
      g.add(turret);

      // 3. Original 3-View Dragon Rider (large & unmistakable Pixar silhouette!)
      let riderSpr = null;
      let riderMat = null;
      let gemCore = null;
      if (cCfg.isDragon && cCfg.sprites) {
        riderMat = new THREE.SpriteMaterial({
          map: this.getTexture(cCfg.sprites.back),
          transparent: true,
          alphaTest: 0.08,
        });
        riderSpr = new THREE.Sprite(riderMat);
        riderSpr.position.set(0, 1.32, 0);
        riderSpr.scale.set(1.92, 1.92, 1);
        g.add(riderSpr);
      } else {
        gemCore = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.52, 0),
          new THREE.MeshStandardMaterial({
            color: cCfg.hex,
            emissive: cCfg.emissive || 0x111111,
            emissiveIntensity: 0.4,
            roughness: 0.16,
            metalness: 0.3,
            envMapIntensity: 0.4,
          })
        );
        gemCore.position.y = 1.06;
        gemCore.castShadow = true;
        g.add(gemCore);
      }

      // 4. Floating glossy Ammo Counter Pill (shows ⚡/🌀/💥 badge for Special Dragons!)
      const badgeMat = new THREE.SpriteMaterial({
        map: this._makeAmmoBadgeTexture(pod.ammo, cCfg.cssHex, pod.special),
        transparent: true,
        depthTest: false,
      });
      const badgeSpr = new THREE.Sprite(badgeMat);
      badgeSpr.position.set(0, 2.38, 0);
      badgeSpr.scale.set(pod.special ? 1.42 : 1.22, 0.68, 1);
      g.add(badgeSpr);

      g.userData = {
        color: pod.color,
        cCfg,
        turret,
        barrel,
        muzzleRing,
        muzzleFlash,
        muzzleMat,
        firingAura,
        auraMat,
        rimMat,
        riderSpr,
        riderMat,
        gemCore,
        badgeSpr,
        badgeMat,
        lastAmmo: pod.ammo,
        lastEdge: "",
      };
      this.worldGroup.add(g);
      return g;
    }

    _syncPodVisual(vis, pod) {
      const u = vis.userData;
      const j = this.cfg.juice || {};
      if (pod.entryTimer > 0 && pod.entryDur > 0) {
        // Parabolic leap from bottom queue deck right onto conveyor entry gate!
        const p = 1 - pod.entryTimer / pod.entryDur;
        const ease = 1 - Math.pow(1 - p, 3);
        const startZ = (this.activeBoard ? this.activeBoard.trackHalfZ : 5) + 3.4;
        const curZ = startZ + (pod.z - startZ) * ease;
        const arcY = Math.sin(p * Math.PI) * 2.1;
        vis.position.set(pod.x, 0.04 + arcY, curZ);
      } else {
        vis.position.set(pod.x, 0.04, pod.z);
      }

      // Turret aims inward & kicks back cleanly on fire
      const recoilDist = j.podRecoilDist != null ? j.podRecoilDist : 0.30;
      const rec = pod.recoil || 0;
      u.turret.rotation.y = pod.aimAngle;
      u.barrel.position.z = 0.60 - rec * recoilDist;
      if (u.muzzleRing) u.muzzleRing.position.z = 0.93 - rec * recoilDist;

      // 3D Muzzle Flash cone right at cannon mouth!
      if (u.muzzleFlash) {
        if (pod.muzzleFlashTimer > 0) {
          const mDur = j.muzzleFlashDur || 0.075;
          const mFrac = Math.min(1, pod.muzzleFlashTimer / mDur);
          const mSc = (j.muzzleFlashScale || 1.0) * (0.75 + mFrac * 0.55);
          u.muzzleFlash.visible = true;
          u.muzzleFlash.position.z = 1.14 - rec * (recoilDist * 0.5);
          u.muzzleFlash.rotation.z = this.time * 42 + pod.id;
          u.muzzleFlash.scale.set(mSc, mSc, mSc * 1.15);
          u.muzzleMat.opacity = Math.min(0.95, mFrac * 1.2);
        } else {
          u.muzzleFlash.visible = false;
        }
      }

      // Active Firing Glow Aura ("내가 보낸 꼬룡이가 지금 열일 중!" 즉시 인식!)
      const glowDur = j.podFiringGlowSec || 0.36;
      const glowFrac = pod.firingGlowTimer > 0 ? Math.min(1, pod.firingGlowTimer / glowDur) : 0;
      if (u.firingAura && u.auraMat) {
        if (glowFrac > 0.01) {
          u.firingAura.visible = true;
          const pulse = 1.0 + Math.sin(this.time * 24 + pod.id) * 0.1 + glowFrac * 0.16;
          u.firingAura.scale.set(pulse, pulse, 1);
          u.auraMat.opacity = 0.35 + glowFrac * 0.58;
        } else {
          u.firingAura.visible = false;
          u.auraMat.opacity = 0;
        }
      }
      if (u.rimMat) {
        u.rimMat.emissiveIntensity = glowFrac * 0.85;
      }

      // Squash & stretch firing bounce + active glow scale boost!
      const b = pod.bounce || 0;
      const bounceAmp = j.podBounceAmp != null ? j.podBounceAmp : 0.24;
      const boostScale = glowFrac > 0 ? 1 + ((j.podFiringScaleBoost || 1.09) - 1) * glowFrac : 1.0;
      const sx = (1 + b * 0.16) * boostScale;
      const sy = (1 - b * 0.12) * boostScale;
      if (u.riderSpr && u.cCfg.sprites) {
        // Switch 3-view original master sprite by conveyor edge!
        if (u.lastEdge !== pod.edge) {
          u.lastEdge = pod.edge;
          let view = "front";
          let flipX = false;
          if (pod.edge === "bottom") {
            view = "back";
          } else if (pod.edge === "top") {
            view = "front";
          } else if (pod.edge === "left") {
            view = "side";
            flipX = false; // side sprite faces RIGHT (+X) into the board!
          } else if (pod.edge === "right") {
            view = "side";
            flipX = true; // horizontally flipped canvas texture faces LEFT (-X) into the board!
          }
          u.riderMat.map = this.getTexture(u.cCfg.sprites[view], flipX);
          u.riderMat.needsUpdate = true;
        }
        const bobSpd = pod.isFastPass ? 16 : 10;
        const bob = Math.sin(this.time * bobSpd + pod.id) * (pod.isFastPass ? 0.08 : 0.05);
        u.riderSpr.position.y = 1.32 + bob + b * bounceAmp;
        u.riderSpr.scale.set(1.92 * sx, 1.92 * sy, 1);
        const tiltAmp = j.fastPassTiltRad != null ? j.fastPassTiltRad : 0.14;
        const tiltDir = pod.edge === "bottom" || pod.edge === "left" ? -1 : 1;
        u.riderMat.rotation = pod.isFastPass ? tiltDir * tiltAmp : 0;
      } else if (u.gemCore) {
        u.gemCore.rotation.y += 0.06 + glowFrac * 0.12;
        u.gemCore.position.y = 0.96 + Math.sin(this.time * 6 + pod.id) * 0.08 + b * bounceAmp;
      }

      // Refresh ammo pill only when number changes
      if (u.lastAmmo !== pod.ammo) {
        u.lastAmmo = pod.ammo;
        u.badgeMat.map = this._makeAmmoBadgeTexture(pod.ammo, u.cCfg.cssHex, pod.special);
        u.badgeMat.needsUpdate = true;
      }
    }

    // ------------------------------------------------------------------------
    // V1.2.0 VFX: Hit Sparks, Shatter Shards, 3D Pop Stars, Line Flash, Fireworks
    // ------------------------------------------------------------------------
    triggerShake(power, dur) {
      if (power <= 0 || dur <= 0) return;
      if (power >= this.shakePower || this.shakeTime <= 0) {
        this.shakePower = power;
        this.shakeDur = dur;
        this.shakeTime = dur;
      }
    }

    triggerZoomPunch(amt, dur) {
      if (amt <= 0 || dur <= 0) return;
      this.zoomPunchAmt = Math.max(this.zoomPunchAmt, amt);
      this.zoomPunchDur = dur;
      this.zoomPunchTime = dur;
    }

    spawnHitSparks(x, y, z, colorHex) {
      const j = this.cfg.juice || {};
      const cnt = j.hitSparkCount != null ? j.hitSparkCount : 3;
      const maxS = this.cfg.graphics.maxShards || 260;
      const linCol = new THREE.Color(colorHex);
      if (linCol.convertSRGBToLinear) linCol.convertSRGBToLinear();
      const mat = new THREE.MeshStandardMaterial({
        color: linCol,
        emissive: linCol,
        emissiveIntensity: 0.22,
        roughness: 0.24,
      });
      for (let i = 0; i < cnt; i++) {
        if (this.shards.length >= maxS) {
          const old = this.shards.shift();
          this.fxGroup.remove(old.mesh);
        }
        const m = new THREE.Mesh(this.sparkGeo, mat);
        m.position.set(x, y + 0.16, z);
        const ang = (i / Math.max(1, cnt)) * Math.PI * 2 + Math.random() * 0.9;
        const spd = 2.6 + Math.random() * 2.2;
        this.fxGroup.add(m);
        this.shards.push({
          mesh: m,
          vx: Math.cos(ang) * spd,
          vy: 3.1 + Math.random() * 2.0,
          vz: Math.sin(ang) * spd,
          rx: (Math.random() - 0.5) * 18,
          ry: (Math.random() - 0.5) * 18,
          life: 0.28 + Math.random() * 0.12,
          maxLife: 0.4,
          gravity: 16.0,
        });
      }
      // Subtle crisp per-hit ripple so EVERY single block impact feels tactile (zero whiteout!)
      this.spawnPopRing(x, z, colorHex, 0.62, 0.16);
    }

    // 🧊 Ice Armor Crack VFX (frosty white-cyan crystal burst on hit #1!)
    spawnIceCrack(x, y, z) {
      const maxS = this.cfg.graphics.maxShards || 260;
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.45,
        roughness: 0.12,
      });
      for (let i = 0; i < 8; i++) {
        if (this.shards.length >= maxS) {
          const old = this.shards.shift();
          this.fxGroup.remove(old.mesh);
        }
        const m = new THREE.Mesh(this.sparkGeo, iceMat);
        m.position.set(x, y + 0.18, z);
        const ang = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 2.8 + Math.random() * 2.4;
        this.fxGroup.add(m);
        this.shards.push({
          mesh: m,
          vx: Math.cos(ang) * spd,
          vy: 3.4 + Math.random() * 2.0,
          vz: Math.sin(ang) * spd,
          rx: 16,
          ry: 18,
          life: 0.36 + Math.random() * 0.14,
          maxLife: 0.5,
          gravity: 15.0,
        });
      }
      this.spawnPopRing(x, z, 0x7dd3fc, 1.05, 0.24);
    }

    // 🔑 Golden Key Unlock Burst VFX!
    spawnKeyUnlock(x, y, z) {
      this.spawnPopStar(x, y + 0.25, z);
      this.spawnPopRing(x, z, 0xfacc15, 1.35, 0.32);
    }

    // Tiny crisp sparkle when a previously blocked inner cube pops open & lights up!
    spawnRevealSpark(x, y, z, colorHex) {
      const j = this.cfg.juice || {};
      const cnt = j.outerRevealSparkCount != null ? j.outerRevealSparkCount : 2;
      if (cnt <= 0) return;
      const maxS = this.cfg.graphics.maxShards || 260;
      const linCol = new THREE.Color(colorHex);
      if (linCol.convertSRGBToLinear) linCol.convertSRGBToLinear();
      const mat = new THREE.MeshStandardMaterial({
        color: linCol,
        emissive: linCol,
        emissiveIntensity: 0.38,
        roughness: 0.2,
      });
      for (let i = 0; i < cnt; i++) {
        if (this.shards.length >= maxS) {
          const old = this.shards.shift();
          this.fxGroup.remove(old.mesh);
        }
        const m = new THREE.Mesh(this.sparkGeo, mat);
        m.scale.set(0.75, 0.75, 0.75);
        m.position.set(x, y + 0.14, z);
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.1 + Math.random() * 1.1;
        this.fxGroup.add(m);
        this.shards.push({
          mesh: m,
          vx: Math.cos(ang) * spd,
          vy: 2.3 + Math.random() * 1.3,
          vz: Math.sin(ang) * spd,
          rx: 12,
          ry: 14,
          life: 0.26 + Math.random() * 0.1,
          maxLife: 0.36,
          gravity: 11.0,
        });
      }
    }

    spawnPixelShatter(x, y, z, colorHex, combo = 1) {
      const j = this.cfg.juice || {};
      const maxS = this.cfg.graphics.maxShards || 260;
      const count = j.shatterCount != null ? j.shatterCount : 5;
      const baseSpd = j.shatterSpeed != null ? j.shatterSpeed : 3.5;
      const linCol = new THREE.Color(colorHex);
      if (linCol.convertSRGBToLinear) linCol.convertSRGBToLinear();
      const shardMat = new THREE.MeshStandardMaterial({
        color: linCol,
        roughness: 0.22,
        metalness: 0.08,
        envMapIntensity: 0.28,
      });
      for (let i = 0; i < count; i++) {
        if (this.shards.length >= maxS) {
          const old = this.shards.shift();
          this.fxGroup.remove(old.mesh);
        }
        const m = new THREE.Mesh(this.shardGeo, shardMat);
        m.position.set(x, y, z);
        const ang = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.65;
        const spd = baseSpd * (0.65 + Math.random() * 0.72);
        this.fxGroup.add(m);
        this.shards.push({
          mesh: m,
          vx: Math.cos(ang) * spd,
          vy: 3.6 + Math.random() * 3.1,
          vz: Math.sin(ang) * spd,
          rx: (Math.random() - 0.5) * 16,
          ry: (Math.random() - 0.5) * 16,
          life: 0.42 + Math.random() * 0.2,
          maxLife: 0.62,
          gravity: 18.5,
        });
      }
      this.spawnPopRing(x, z, colorHex, 0.96, 0.26);

      // Juicy golden 3D Star/Coin popping upward on block break!
      const starChance = j.popStarChance != null ? j.popStarChance : 0.55;
      if (combo >= 3 || Math.random() < starChance) {
        this.spawnPopStar(x, y + 0.18, z);
      }

      this.triggerShake(
        j.shakeHitPower != null ? j.shakeHitPower : 0.065,
        j.shakeHitDur != null ? j.shakeHitDur : 0.055
      );
    }

    spawnPopStar(x, y, z) {
      const j = this.cfg.juice || {};
      const dur = j.popStarDur != null ? j.popStarDur : 0.62;
      const peakH = j.popStarHeight != null ? j.popStarHeight : 2.35;
      if (this.popStars.length >= 28) {
        const old = this.popStars.shift();
        this.fxGroup.remove(old.mesh);
      }
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.52,
        roughness: 0.16,
        metalness: 0.45,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.starGeo, mat);
      mesh.scale.set(1.0, 1.0, 0.45); // Glossy coin/star facet!
      mesh.position.set(x, y, z);
      this.fxGroup.add(mesh);
      this.popStars.push({
        mesh,
        mat,
        sx: x,
        sy: y,
        sz: z,
        dx: (Math.random() - 0.5) * 0.75,
        dz: (Math.random() - 0.5) * 0.75,
        peakH: peakH * (0.88 + Math.random() * 0.25),
        t: 0,
        dur,
      });
    }

    spawnBoardingSparkle(x, z, colorHex) {
      const j = this.cfg.juice || {};
      const cnt = j.boardingSparkleCount != null ? j.boardingSparkleCount : 10;
      const maxS = this.cfg.graphics.maxShards || 260;
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.5,
        roughness: 0.2,
      });
      const colMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.35,
        roughness: 0.2,
      });
      for (let i = 0; i < cnt; i++) {
        if (this.shards.length >= maxS) {
          const old = this.shards.shift();
          this.fxGroup.remove(old.mesh);
        }
        const m = new THREE.Mesh(this.sparkGeo, i % 2 === 0 ? goldMat : colMat);
        m.position.set(x, 0.35, z);
        const ang = (i / Math.max(1, cnt)) * Math.PI * 2;
        const spd = 2.0 + Math.random() * 2.0;
        this.fxGroup.add(m);
        this.shards.push({
          mesh: m,
          vx: Math.cos(ang) * spd,
          vy: 3.2 + Math.random() * 2.2,
          vz: Math.sin(ang) * spd,
          rx: 12,
          ry: 15,
          life: 0.38 + Math.random() * 0.15,
          maxLife: 0.53,
          gravity: 13.0,
        });
      }
      this.spawnPopRing(x, z, 0xfef08a, 1.45, 0.30);
      this.spawnPopRing(x, z, colorHex, 1.05, 0.22);
    }

    spawnLineFlash(axis, x, z, span, colorHex) {
      const j = this.cfg.juice || {};
      const dur = j.lineFlashDur != null ? j.lineFlashDur : 0.36;
      const maxOp = j.lineFlashOpacity != null ? j.lineFlashOpacity : 0.78;
      const w = axis === "row" ? span : 0.78;
      const d = axis === "row" ? 0.78 : span;

      const geo = new THREE.BoxGeometry(w, 0.24, d);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: maxOp,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, 0.52, z);
      this.fxGroup.add(mesh);
      this.lineFlashes.push({ mesh, mat, t: 0, dur, maxOp, axis });

      // Sparkling stars flying off the cleared line!
      const spkCount = j.lineFlashSparkles != null ? j.lineFlashSparkles : 10;
      const maxS = this.cfg.graphics.maxShards || 260;
      const spkMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: colorHex,
        emissiveIntensity: 0.55,
        roughness: 0.18,
      });
      for (let i = 0; i < spkCount; i++) {
        if (this.shards.length >= maxS) {
          const old = this.shards.shift();
          this.fxGroup.remove(old.mesh);
        }
        const frac = (i / Math.max(1, spkCount - 1)) - 0.5;
        const px = axis === "row" ? x + frac * span * 0.85 : x + (Math.random() - 0.5) * 0.5;
        const pz = axis === "col" ? z + frac * span * 0.85 : z + (Math.random() - 0.5) * 0.5;
        const m = new THREE.Mesh(this.sparkGeo, spkMat);
        m.position.set(px, 0.45, pz);
        this.fxGroup.add(m);
        this.shards.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 3.4,
          vy: 4.2 + Math.random() * 2.8,
          vz: (Math.random() - 0.5) * 3.4,
          rx: 14,
          ry: 16,
          life: 0.50 + Math.random() * 0.2,
          maxLife: 0.70,
          gravity: 14.0,
        });
      }

      // Micro camera zoom punch + hearty shake!
      this.triggerZoomPunch(
        j.lineClearZoomPunch != null ? j.lineClearZoomPunch : 1.08,
        j.lineClearZoomDur != null ? j.lineClearZoomDur : 0.26
      );
      this.triggerShake(
        j.shakeLineClearPower != null ? j.shakeLineClearPower : 0.24,
        j.shakeLineClearDur != null ? j.shakeLineClearDur : 0.22
      );
    }

    spawnFireworkBurst(x, y, z, colorHex) {
      const j = this.cfg.juice || {};
      const cnt = j.victoryFireworkParticles != null ? j.victoryFireworkParticles : 16;
      const maxS = this.cfg.graphics.maxShards || 260;
      // Vivid candy-jewel tones so 3D fireworks POP sharply against bright sky!
      const palette = [colorHex, 0xf59e0b, 0x0284c7, 0xec4899, 0x7c3aed, 0xf97316, 0x16a34a];
      for (let i = 0; i < cnt; i++) {
        if (this.shards.length >= maxS) {
          const old = this.shards.shift();
          this.fxGroup.remove(old.mesh);
        }
        const col = new THREE.Color(palette[i % palette.length]);
        if (col.convertSRGBToLinear) col.convertSRGBToLinear();
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.22,
          roughness: 0.22,
        });
        const m = new THREE.Mesh(i % 2 === 0 ? this.starGeo : this.shardGeo, mat);
        m.scale.set(1.25, 1.25, 1.25);
        m.position.set(x, y, z);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.75;
        const spd = 3.2 + Math.random() * 3.4;
        this.fxGroup.add(m);
        this.shards.push({
          mesh: m,
          vx: Math.cos(theta) * Math.sin(phi) * spd,
          vy: Math.cos(phi) * spd + 2.4,
          vz: Math.sin(theta) * Math.sin(phi) * spd,
          rx: (Math.random() - 0.5) * 16,
          ry: (Math.random() - 0.5) * 16,
          life: 0.75 + Math.random() * 0.35,
          maxLife: 1.08,
          gravity: 8.5,
        });
      }
      this.spawnPopRing(x, z, colorHex, 2.2, 0.45);
      if (typeof this.onFireworkPop === "function") this.onFireworkPop();
    }

    // Shorts-Thumbnail-Worthy Victory Finale: All 4 Original Kkoryong Dragons Dance + 3D Fireworks!
    startVictoryCelebration() {
      this._clearVictoryDancers();
      this.victoryActive = true;
      this.victoryElapsed = 0;
      this.victoryWavesFired = 0;

      const dragonKeys = ["blue", "pink", "purple", "orange"];
      const positions = [
        { x: -2.25, z: 0.45, phase: 0.0 },
        { x: -0.75, z: -0.55, phase: 1.55 },
        { x: 0.75, z: -0.55, phase: 3.1 },
        { x: 2.25, z: 0.45, phase: 4.65 },
      ];

      dragonKeys.forEach((key, idx) => {
        const cCfg = this.cfg.colors[key];
        if (!cCfg || !cCfg.sprites) return;
        const p = positions[idx];
        const grp = new THREE.Group();
        grp.position.set(p.x, 0.05, p.z);

        // Golden spotlight stage disc under each dancing dragon!
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.76, 0.84, 0.12, 20),
          new THREE.MeshStandardMaterial({
            color: cCfg.hex,
            emissive: cCfg.hex,
            emissiveIntensity: 0.28,
            roughness: 0.25,
          })
        );
        disc.position.y = 0.06;
        grp.add(disc);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.84, 1.02, 24),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.13;
        grp.add(ring);

        // Large joyful original front-view dragon sprite!
        const sprMat = new THREE.SpriteMaterial({
          map: this.getTexture(cCfg.sprites.front, false),
          transparent: true,
          alphaTest: 0.08,
        });
        const spr = new THREE.Sprite(sprMat);
        spr.position.set(0, 1.38, 0);
        spr.scale.set(2.35, 2.35, 1);
        grp.add(spr);

        this.fxGroup.add(grp);
        this.victoryDancers.push({ grp, spr, ring, baseX: p.x, baseZ: p.z, phase: p.phase });
      });

      // Immediate opening firework burst + celebratory zoom!
      this.spawnFireworkBurst(0, 3.2, -0.4, 0xfacc15);
      this.victoryWavesFired = 1;
      this.triggerZoomPunch(1.3, 0.45);
    }

    _clearVictoryDancers() {
      for (const d of this.victoryDancers) {
        this.fxGroup.remove(d.grp);
      }
      this.victoryDancers = [];
      this.victoryActive = false;
      this.victoryElapsed = 0;
      this.victoryWavesFired = 0;
    }

    spawnPopRing(x, z, colorHex, maxRad = 1.2, dur = 0.28) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.34, 20), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.14, z);
      this.fxGroup.add(mesh);
      this.rings.push({ mesh, mat, t: 0, dur, maxRad });
    }

    spawnAimBeam(x1, z1, x2, z2, colorHex) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.max(0.2, Math.hypot(dx, dz));
      const geo = new THREE.BoxGeometry(0.14, 0.08, len);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((x1 + x2) * 0.5, 0.56, (z1 + z2) * 0.5);
      mesh.rotation.y = Math.atan2(dx, dz);
      this.fxGroup.add(mesh);
      this.beams.push({ mesh, mat, t: 0, dur: 0.14 });
    }

    spawnCoverPeel(x, y, z, colorHex = 0xfde047) {
      this.spawnPopRing(x, z, colorHex, 1.05, 0.24);
      this.spawnHitSparks(x, y + 0.1, z, colorHex);
    }

    spawnPierceBeam(x1, z1, x2, z2, colorHex = 0x38bdf8) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.max(0.5, Math.hypot(dx, dz));
      const geo = new THREE.BoxGeometry(0.28, 0.20, len + 0.5);
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((x1 + x2) * 0.5, 0.62, (z1 + z2) * 0.5);
      mesh.rotation.y = Math.atan2(dx, dz);
      this.fxGroup.add(mesh);
      this.beams.push({ mesh, mat, t: 0, dur: 0.28 });
    }

    spawnAoeRing(x, y, z, colorHex = 0xa78bfa) {
      this.spawnPopRing(x, z, colorHex, 1.85, 0.34);
      this.spawnHitSparks(x, y, z, colorHex);
    }

    spawnBlastBoom(x, y, z, colorHex = 0xf97316) {
      this.spawnPopRing(x, z, colorHex, 2.4, 0.42);
      this.spawnFireworkBurst(x, y + 0.3, z, colorHex);
      this.triggerShake(0.28, 0.24);
    }

    spawnSpreadOoze(x, y, z) {
      this.spawnPopRing(x, z, 0x84cc16, 1.35, 0.36);
      this.triggerShake(0.16, 0.16);
    }

    _clearFx() {
      while (this.fxGroup.children.length > 0) {
        this.fxGroup.remove(this.fxGroup.children[0]);
      }
      this.shards = [];
      this.rings = [];
      this.beams = [];
      this.popStars = [];
      this.lineFlashes = [];
      this.victoryDancers = [];
      this.victoryActive = false;
      this.victoryElapsed = 0;
      this.victoryWavesFired = 0;
      this.shakeTime = 0;
      this.zoomPunchTime = 0;
    }

    // ------------------------------------------------------------------------
    // Frame Sync & Render
    // ------------------------------------------------------------------------
    syncAndRender(state, dt) {
      const step = Math.min(0.05, Math.max(0.001, dt));
      const j = this.cfg.juice || {};
      this.time += step;

      // 1. Animate Conveyor Belt Chevrons & Corner Rollers (synced with V4.2.0 Early-Stage + Fast Belt speed!)
      const gp = this.cfg.gameplay || {};
      const gCfg = this.cfg.gimmicks || {};
      const bMode = (state && state.beltMode) || "normal";
      const earlyMax = gp.earlyStageBoostMaxStage != null ? gp.earlyStageBoostMaxStage : 5;
      const earlyMult = state && state.stageId <= earlyMax ? (gp.earlyStageSpeedMult || 1.24) : 1.0;
      const beltMult = (bMode === "fast" ? (gCfg.beltFastSpeedMult || 1.48) : 1.0) * earlyMult;
      const beltScroll = step * (gp.conveyorSpeed || 15.6) * beltMult * 0.24;
      for (const cm of this.conveyorMats) {
        if (cm.axis === "u") cm.tex.offset.x += beltScroll * cm.sign;
        else cm.tex.offset.y += beltScroll * cm.sign;
      }
      const rollerDir = bMode === "reverse" ? -1 : 1;
      for (const r of this.cornerRollers) {
        r.rotation.y += step * 2.4 * beltMult * rollerDir;
      }
      if (this.ledBulbs.length > 0) {
        const waveSpd = bMode === "fast" ? 11.0 : 6.5;
        const rawPos = (this.time * waveSpd * (bMode === "reverse" ? -1 : 1)) % this.ledBulbs.length;
        const wavePos = (rawPos + this.ledBulbs.length) % this.ledBulbs.length;
        let baseLedHex = bMode === "fast" ? 0xf97316 : bMode === "reverse" ? 0xa78bfa : 0x38bdf8;
        let hiLedHex = 0xfef08a;
        if (bMode === "color_filter" && state && state.beltAllowedColor) {
          const fc = this.cfg.colors[state.beltAllowedColor];
          if (fc) { baseLedHex = fc.hex; hiLedHex = 0xffffff; }
        }
        for (const b of this.ledBulbs) {
          const dist = Math.min(
            Math.abs(b.idx - wavePos),
            this.ledBulbs.length - Math.abs(b.idx - wavePos)
          );
          if (dist < 1.3) {
            b.mat.color.setHex(hiLedHex);
            b.mesh.scale.setScalar(1.26);
          } else {
            b.mat.color.setHex(baseLedHex);
            b.mesh.scale.setScalar(bMode === "color_filter" ? 1.04 : 0.88);
          }
        }
      }
      if (this.entryGateRing) {
        const s = 1 + Math.sin(this.time * 5.2) * 0.1;
        this.entryGateRing.scale.set(s, s, 1);
      }

      // 2. Sync Rounded Pixel Cubes (supports Covered Peel, Steel Pillar, Boss Tower, Outer/Inner Contrast!)
      if (this.pixelMeshes && state && state.pixels) {
        let dirtyMat = false;
        let dirtyCol = false;
        const hlColor = state.highlightColor || null;
        const pulseScale = 1 + (0.5 + 0.5 * Math.sin(this.time * 6.5)) * 0.07;
        const sqXZ = j.hitSquashScaleXZ != null ? j.hitSquashScaleXZ : 1.32;
        const sqY = j.hitSquashScaleY != null ? j.hitSquashScaleY : 0.42;
        const flashMix = j.hitFlashMix != null ? j.hitFlashMix : 0.36;
        const lockedScaleY = j.innerLockedScaleY != null ? j.innerLockedScaleY : 0.70;
        const revealPopH = j.outerRevealPopHeight != null ? j.outerRevealPopHeight : 0.24;

        for (const px of state.pixels) {
          const idx = this.pixelIndexMap.get(px.id);
          if (idx == null) continue;
          if (px.alive) {
            const visColKey = this._pixelVisualColorKey(px);
            const colChanged = px._visColorKey !== visColKey;
            if (colChanged) {
              px._visColorKey = visColKey;
              px._visState = "dirty";
            }

            if (px.gimmick === "boss") {
              const hitPulse = px.iceCrackTimer > 0 ? 1 + Math.sin((px.iceCrackTimer / 0.14) * Math.PI) * 0.16 : 1.0;
              if (px.iceCrackTimer > 0) px.iceCrackTimer = Math.max(0, px.iceCrackTimer - step);
              if (px._visState !== "boss" || hitPulse !== 1.0) {
                px._visState = hitPulse !== 1.0 ? "boss_hit" : "boss";
                this._computePixelColor("__boss__", 0.0, hitPulse > 1.0 ? 0.55 : 0.0, this.tmpColor);
                this.pixelMeshes.setColorAt(idx, this.tmpColor);
                dirtyCol = true;
                this.dummy.position.set(px.wx, 0.03, px.wz);
                this.dummy.scale.set(1.12 * hitPulse, 1.75 * (2 - hitPulse * 0.9), 1.12 * hitPulse);
                this.dummy.rotation.set(0, 0, 0);
                this.dummy.updateMatrix();
                this.pixelMeshes.setMatrixAt(idx, this.dummy.matrix);
                dirtyMat = true;
              }
            } else if (px.gimmick === "steel") {
              if (px._visState !== "steel") {
                px._visState = "steel";
                this._computePixelColor("__steel__", 0.0, 0.0, this.tmpColor);
                this.pixelMeshes.setColorAt(idx, this.tmpColor);
                dirtyCol = true;
                this.dummy.position.set(px.wx, 0.03, px.wz);
                this.dummy.scale.set(1.0, 1.04, 1.0);
                this.dummy.rotation.set(0, 0, 0);
                this.dummy.updateMatrix();
                this.pixelMeshes.setMatrixAt(idx, this.dummy.matrix);
                dirtyMat = true;
              }
            } else if (px.hitSquashTimer > 0 && px.hitSquashDur > 0) {
              const u = 1 - px.hitSquashTimer / px.hitSquashDur;
              const env = Math.sin(Math.min(1, u) * Math.PI * 0.85);
              const sxz = 1 + (sqXZ - 1) * env;
              const sy = 1 - (1 - sqY) * env;
              px.scale = -1;
              px._visState = "squash";
              this.dummy.position.set(px.wx, 0.03, px.wz);
              this.dummy.scale.set(sxz, sy, sxz);
              this.dummy.rotation.set(0, 0, 0);
              this.dummy.updateMatrix();
              this.pixelMeshes.setMatrixAt(idx, this.dummy.matrix);
              dirtyMat = true;

              this._computePixelColor(visColKey, 0.0, flashMix * env, this.tmpColor);
              this.pixelMeshes.setColorAt(idx, this.tmpColor);
              dirtyCol = true;
            } else if (px.revealTimer > 0 && px.revealDur > 0) {
              px.revealTimer = Math.max(0, px.revealTimer - step);
              const u = 1 - px.revealTimer / px.revealDur;
              const popEnv = Math.sin(u * Math.PI);
              const lockedAmt = Math.max(0, 1 - u * 1.5);
              const sy = lockedScaleY + (1 - lockedScaleY) * Math.min(1, u * 1.35) + popEnv * 0.16;
              const sxz = 1.0 + popEnv * 0.12;
              px.scale = -1;
              px._visState = "reveal";
              this.dummy.position.set(px.wx, 0.03 + popEnv * revealPopH, px.wz);
              this.dummy.scale.set(sxz, sy, sxz);
              this.dummy.rotation.set(0, 0, 0);
              this.dummy.updateMatrix();
              this.pixelMeshes.setMatrixAt(idx, this.dummy.matrix);
              dirtyMat = true;

              this._computePixelColor(visColKey, lockedAmt, popEnv * 0.22, this.tmpColor);
              this.pixelMeshes.setColorAt(idx, this.tmpColor);
              dirtyCol = true;
            } else if (!px.exposed) {
              if (px._visState !== "locked") {
                px._visState = "locked";
                px.scale = lockedScaleY;
                this._computePixelColor(visColKey, 1.0, 0.0, this.tmpColor);
                this.pixelMeshes.setColorAt(idx, this.tmpColor);
                dirtyCol = true;
                this.dummy.position.set(px.wx, 0.01, px.wz);
                this.dummy.scale.set(1, lockedScaleY, 1);
                this.dummy.rotation.set(0, 0, 0);
                this.dummy.updateMatrix();
                this.pixelMeshes.setMatrixAt(idx, this.dummy.matrix);
                dirtyMat = true;
              }
            } else {
              if (px._visState !== "exposed") {
                px._visState = "exposed";
                this._computePixelColor(visColKey, 0.0, 0.0, this.tmpColor);
                this.pixelMeshes.setColorAt(idx, this.tmpColor);
                dirtyCol = true;
                px.scale = -1;
              }
              const wantS = hlColor && visColKey === hlColor ? pulseScale : 1.0;
              if (Math.abs((px.scale || 1.0) - wantS) > 0.004) {
                px.scale = wantS;
                this.dummy.position.set(px.wx, 0.03 + (wantS - 1) * 0.45, px.wz);
                this.dummy.scale.set(wantS, wantS, wantS);
                this.dummy.rotation.set(0, 0, 0);
                this.dummy.updateMatrix();
                this.pixelMeshes.setMatrixAt(idx, this.dummy.matrix);
                dirtyMat = true;
              }
            }
          } else {
            if (px.popTimer > 0) {
              const pDur = px.popDur || 0.058;
              px.popTimer = Math.max(0, px.popTimer - step);
              const frac = px.popTimer / pDur;
              const popS = px.popTimer > 0 ? 1.32 * frac : 0;
              this.dummy.position.set(px.wx, 0.03 + (1 - frac) * 0.34, px.wz);
              this.dummy.scale.set(popS, popS, popS);
              this.dummy.rotation.set(0, (1 - frac) * 0.5, 0);
              this.dummy.updateMatrix();
              this.pixelMeshes.setMatrixAt(idx, this.dummy.matrix);
              dirtyMat = true;
            } else if (px.scale !== 0) {
              px.scale = 0;
              this.dummy.position.set(px.wx, -5, px.wz);
              this.dummy.scale.set(0, 0, 0);
              this.dummy.updateMatrix();
              this.pixelMeshes.setMatrixAt(idx, this.dummy.matrix);
              dirtyMat = true;
            }
          }
        }
        if (dirtyMat) this.pixelMeshes.instanceMatrix.needsUpdate = true;
        if (dirtyCol && this.pixelMeshes.instanceColor) this.pixelMeshes.instanceColor.needsUpdate = true;

        // 2-A. Sync Per-Cube Soft Contact Shadows whenever cubes squash, pop, or clear!
        if (this.cubeShadowMeshes && dirtyMat) {
          for (const px of state.pixels) {
            const idx = this.pixelIndexMap.get(px.id);
            if (idx == null) continue;
            if (px.alive) {
              const sc = px.gimmick === "boss" ? 1.24 : px.hitSquashTimer > 0 ? 1.26 : (px.exposed ? 1.04 : 0.90);
              this.dummy.position.set(px.wx + 0.05, 0.032, px.wz + 0.07);
              this.dummy.scale.set(sc, 1, sc);
            } else {
              this.dummy.position.set(px.wx, -5, px.wz);
              this.dummy.scale.set(0, 0, 0);
            }
            this.dummy.rotation.set(0, 0, 0);
            this.dummy.updateMatrix();
            this.cubeShadowMeshes.setMatrixAt(idx, this.dummy.matrix);
          }
          this.cubeShadowMeshes.instanceMatrix.needsUpdate = true;
        }

        // 2-B. Sync, Dynamically Create (e.g. Spread infection!), Update & Clean Up 3D Gimmick Overlays
        for (const px of state.pixels) {
          if (px.alive && px.gimmick && !this.gimmickOverlays.has(px.id)) {
            this._ensureGimmickOverlay(px);
          }
          const ov = this.gimmickOverlays.get(px.id);
          if (!ov) continue;
          if (!px.alive || !px.gimmick || ov.userData.kind !== px.gimmick) {
            this.worldGroup.remove(ov);
            this.gimmickOverlays.delete(px.id);
            if (px.alive && px.gimmick) this._ensureGimmickOverlay(px);
            continue;
          }
          const u = ov.userData;
          if (u.kind === "ice" || u.kind === "covered" || u.kind === "spread") {
            const baseY = px.exposed ? 0.62 : 0.44;
            if (u.cap) u.cap.position.y = baseY;
            if (u.spr) {
              const bob = u.kind === "spread" ? Math.sin(this.time * 6.5 + px.id) * 0.06 : 0;
              u.spr.position.y = baseY + 0.30 + bob;
            }
          } else if (u.kind === "key" && u.spr) {
            u.spr.position.y = 0.96 + Math.sin(this.time * 5.2 + px.id) * 0.12;
          } else if (u.kind === "locked" && u.spr) {
            u.spr.position.y = px.exposed ? 0.88 : 0.72;
          } else if (u.kind === "bomb" && u.spr) {
            if (u.lastVal !== px.bombTurns) {
              u.lastVal = px.bombTurns;
              u.sprMat.map = this._makeGimmickIconTexture("bomb", px.bombTurns);
              u.sprMat.needsUpdate = true;
            }
            const pulseSpd = px.bombTurns <= 2 ? 12.0 : 4.5;
            const sc = 0.76 + Math.sin(this.time * pulseSpd) * (px.bombTurns <= 2 ? 0.12 : 0.04);
            u.spr.scale.set(sc, sc, 1);
            u.spr.position.y = (px.exposed ? 0.98 : 0.82) + Math.abs(Math.sin(this.time * 4)) * 0.05;
          } else if (u.kind === "boss" && u.spr) {
            const val = `${px.hp}/${px.maxHp}`;
            if (u.lastVal !== val) {
              u.lastVal = val;
              u.sprMat.map = this._makeGimmickIconTexture("boss", val);
              u.sprMat.needsUpdate = true;
            }
            u.spr.position.y = 1.68 + Math.sin(this.time * 3.8) * 0.08;
          }
        }
      }

      // 3. Sync Conveyor Pods
      const activePodIds = new Set();
      for (const pod of (state && state.conveyorPods) || []) {
        activePodIds.add(pod.id);
        let vis = this.podVisuals.get(pod.id);
        if (!vis) {
          vis = this._createPodVisual(pod);
          this.podVisuals.set(pod.id, vis);
        }
        this._syncPodVisual(vis, pod);
      }
      for (const [id, vis] of this.podVisuals.entries()) {
        if (!activePodIds.has(id)) {
          this.worldGroup.remove(vis);
          this.podVisuals.delete(id);
        }
      }

      // 4. Sync 3D Projectiles (Donut / Star / Plasma Orb / Bubble)
      const activeProjIds = new Set();
      for (const pr of (state && state.projectiles) || []) {
        if (!pr.alive) continue;
        activeProjIds.add(pr.id);
        let mesh = this.projVisuals.get(pr.id);
        if (!mesh) {
          const cCfg = this.cfg.colors[pr.color] || this.cfg.colors.blue;
          const geo = this.projGeos[pr.kind] || this.projGeos.orb;
          const mat = new THREE.MeshStandardMaterial({
            color: pr.kind === "donut" ? 0xf472b6 : cCfg.hex,
            emissive: cCfg.emissive || 0x111111,
            emissiveIntensity: 0.35,
            roughness: 0.18,
            metalness: 0.12,
          });
          mesh = new THREE.Mesh(geo, mat);
          mesh.castShadow = true;
          this.worldGroup.add(mesh);
          this.projVisuals.set(pr.id, mesh);
        }
        mesh.position.set(pr.x, pr.y, pr.z);
        mesh.rotation.x += step * 14;
        mesh.rotation.y += step * 11;
      }
      for (const [id, mesh] of this.projVisuals.entries()) {
        if (!activeProjIds.has(id)) {
          this.worldGroup.remove(mesh);
          this.projVisuals.delete(id);
        }
      }

      // 5. Update 3D Shards, Pop Stars, Rings, Aim Beams & Line Flashes
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const sh = this.shards[i];
        sh.life -= step;
        if (sh.life <= 0) {
          this.fxGroup.remove(sh.mesh);
          this.shards.splice(i, 1);
          continue;
        }
        sh.vy -= (sh.gravity || 18.0) * step;
        sh.mesh.position.x += sh.vx * step;
        sh.mesh.position.y = Math.max(0.1, sh.mesh.position.y + sh.vy * step);
        sh.mesh.position.z += sh.vz * step;
        sh.mesh.rotation.x += sh.rx * step;
        sh.mesh.rotation.y += sh.ry * step;
        const sc = Math.max(0.01, sh.life / sh.maxLife);
        sh.mesh.scale.set(sc, sc, sc);
      }

      for (let i = this.popStars.length - 1; i >= 0; i--) {
        const st = this.popStars[i];
        st.t += step;
        if (st.t >= st.dur) {
          this.fxGroup.remove(st.mesh);
          st.mat.dispose();
          this.popStars.splice(i, 1);
          continue;
        }
        const u = st.t / st.dur;
        const arc = Math.sin(u * Math.PI);
        st.mesh.position.set(
          st.sx + st.dx * u,
          st.sy + arc * st.peakH + u * 0.45,
          st.sz + st.dz * u
        );
        st.mesh.rotation.y += step * 15;
        st.mesh.rotation.z += step * 5;
        const sc = u < 0.18 ? 0.5 + (u / 0.18) * 0.72 : Math.max(0.05, 1.22 * (1 - (u - 0.18) / 0.82));
        st.mesh.scale.set(sc, sc, sc * 0.45);
        st.mat.opacity = u > 0.7 ? (1 - u) / 0.3 : 1;
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        rg.t += step;
        if (rg.t >= rg.dur) {
          this.fxGroup.remove(rg.mesh);
          this.rings.splice(i, 1);
          continue;
        }
        const u = rg.t / rg.dur;
        const sc = 0.6 + u * rg.maxRad * 3.0;
        rg.mesh.scale.set(sc, sc, 1);
        rg.mat.opacity = (1 - u) * 0.85;
      }

      for (let i = this.beams.length - 1; i >= 0; i--) {
        const bm = this.beams[i];
        bm.t += step;
        if (bm.t >= bm.dur) {
          this.fxGroup.remove(bm.mesh);
          bm.mesh.geometry.dispose();
          this.beams.splice(i, 1);
          continue;
        }
        const u = bm.t / bm.dur;
        bm.mat.opacity = (1 - u) * 0.92;
        bm.mesh.scale.set(1 - u * 0.65, 1, 1);
      }

      for (let i = this.lineFlashes.length - 1; i >= 0; i--) {
        const lf = this.lineFlashes[i];
        lf.t += step;
        if (lf.t >= lf.dur) {
          this.fxGroup.remove(lf.mesh);
          lf.mesh.geometry.dispose();
          lf.mat.dispose();
          this.lineFlashes.splice(i, 1);
          continue;
        }
        const u = lf.t / lf.dur;
        const thick = 1 + u * 0.65;
        if (lf.axis === "row") lf.mesh.scale.set(1, 1 + (1 - u) * 1.4, thick);
        else lf.mesh.scale.set(thick, 1 + (1 - u) * 1.4, 1);
        lf.mat.opacity = lf.maxOp * (1 - u * u);
      }

      // 6. Victory Celebration Finale Animation (4-Dragon Dance + Periodic 3D Fireworks!)
      if (this.victoryActive) {
        this.victoryElapsed += step;
        const danceAmp = j.victoryDanceAmp != null ? j.victoryDanceAmp : 0.44;
        for (const d of this.victoryDancers) {
          const hop = Math.abs(Math.sin(this.victoryElapsed * 7.2 + d.phase));
          const tilt = Math.sin(this.victoryElapsed * 7.2 + d.phase) * 0.14;
          d.spr.position.y = 1.35 + hop * danceAmp;
          const sx = 2.35 * (1 + (1 - hop) * 0.10);
          const sy = 2.35 * (1 + hop * 0.12);
          d.spr.scale.set(sx, sy, 1);
          d.spr.material.rotation = tilt;
          const rs = 1 + hop * 0.16;
          d.ring.scale.set(rs, rs, 1);
        }

        const totalWaves = j.victoryFireworkWaves != null ? j.victoryFireworkWaves : 6;
        const waveInterval = j.victoryFireworkIntervalSec != null ? j.victoryFireworkIntervalSec : 0.28;
        if (this.victoryWavesFired < totalWaves && this.victoryElapsed >= this.victoryWavesFired * waveInterval) {
          const fwSpots = [
            { x: -2.4, y: 3.4, z: -1.4, col: 0x38bdf8 },
            { x: 2.3, y: 3.5, z: -1.2, col: 0xf472b6 },
            { x: 0.0, y: 4.1, z: -1.9, col: 0xfacc15 },
            { x: -1.8, y: 3.2, z: 1.2, col: 0xa78bfa },
            { x: 1.9, y: 3.3, z: 1.1, col: 0xfb923c },
            { x: 0.0, y: 3.8, z: 0.0, col: 0x4ade80 },
          ];
          const sp = fwSpots[this.victoryWavesFired % fwSpots.length];
          this.spawnFireworkBurst(sp.x, sp.y, sp.z, sp.col);
          this.victoryWavesFired += 1;
        }
      }

      // 7. Camera Micro Zoom Punch + Smooth Configurable Camera Shake
      this.camera.position.copy(this.cameraBasePos);
      if (this.zoomPunchTime > 0) {
        this.zoomPunchTime = Math.max(0, this.zoomPunchTime - step);
        const zu = this.zoomPunchTime / Math.max(0.01, this.zoomPunchDur);
        const zCurve = Math.sin(zu * Math.PI);
        this.camDirTmp.subVectors(this.cameraLookAt, this.cameraBasePos).normalize();
        this.camera.position.addScaledVector(this.camDirTmp, this.zoomPunchAmt * zCurve);
        if (this.zoomPunchTime <= 0) this.zoomPunchAmt = 0;
      }

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - step);
        const frac = this.shakeTime / Math.max(0.01, this.shakeDur);
        const p = this.shakePower * frac;
        this.camera.position.x += (Math.random() - 0.5) * p;
        this.camera.position.y += (Math.random() - 0.5) * p;
        if (this.shakeTime <= 0) this.shakePower = 0;
      }
      this.camera.lookAt(this.cameraLookAt);

      this.renderer.render(this.scene, this.camera);
    }
  }

  window.KPFRenderer3D = KPFRenderer3D;
})();
