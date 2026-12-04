// ============================================================================
// 🌀 DOCTOR STRANGE CIRCULAR PORTAL ENGINE (60fps)
// Tight circular portal crop around her wooden ring + eternal golden sparks
// ============================================================================

class SlingRingPortal {
  constructor(canvas, ambientCanvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: true });

    this.ambientCanvas = ambientCanvas;
    this.ambientCtx = ambientCanvas.getContext("2d", { alpha: true });

    this.imageSrc = options.imageSrc || "assets/her.jpg";
    this.onPortalOpened = options.onPortalOpened || (() => {});
    this.onImpact = options.onImpact || (() => {});

    // Source circle geometry on 1200x960 photo:
    // Center of circular wooden portal: (614.5, 473.5)
    // Inner bright opening radius: ~197px
    // Midline of woven wooden ring: ~225px
    // Outer edge of woven wooden ring: ~252px
    // Radiating dark twigs halo: ~252px .. 305px
    this.srcCenterX = 614.5;
    this.srcCenterY = 473.5;
    this.srcInnerR = 197;
    this.srcRingR = 225;
    this.srcOuterWoodR = 252;
    this.srcCropR = 308; // Full square cutout radius = 616x616 around portal center

    this.img = new Image();
    this.imgLoaded = false;
    this.portalCutout = document.createElement("canvas");
    this.maskCanvas = document.createElement("canvas");

    // Portal timeline state
    this.started = false;
    this.elapsed = 0;
    this.lastTime = 0;
    this.openedCallbackFired = false;
    this.supernovaTimer = 0;

    // Particle pools
    this.sparks = [];
    this.projectiles = [];
    this.ambientParticles = [];
    this.lanterns = [];

    // Viewport geometry
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 0;
    this.height = 0;
    this.cx = 0;
    this.cy = 0;
    this.innerR = 0;
    this.ringR = 0;
    this.cutoutDrawR = 0;
    this.prevRevealR = 0;

    this.lastPointer = null;

    this._initImage();
    this._initResize();
    this._initPointer();
    this._seedAmbient();
    this._startLoop();
  }

  _initImage() {
    this.img.onload = () => {
      this.imgLoaded = true;
      this._buildCircularCutout();
    };
    this.img.src = this.imageSrc;
  }

  /**
   * Builds a clean circular portal cutout centered at (srcCenterX, srcCenterY):
   * - Inside the wooden ring (r <= 246px): 100% crisp portrait + ocean + woven wood ring
   * - Just outside the wooden ring (246px..305px): suppresses bright white sky between twigs
   *   and feathers smoothly into pure transparency so ONLY the circular portal floats in space!
   */
  _buildCircularCutout() {
    if (!this.imgLoaded) return;
    const R = this.srcCropR;
    const size = R * 2;
    this.portalCutout.width = size;
    this.portalCutout.height = size;
    const pctx = this.portalCutout.getContext("2d");

    pctx.clearRect(0, 0, size, size);

    // Draw the 616x616 region centered on the wooden ring
    pctx.drawImage(
      this.img,
      this.srcCenterX - R,
      this.srcCenterY - R,
      size,
      size,
      0,
      0,
      size,
      size
    );

    // Soft circular alpha mask + remove washed-out white sky outside the wooden ring
    // Using radial destination-in mask so it works cleanly even on file:// without getImageData!
    pctx.save();
    pctx.globalCompositeOperation = "destination-in";
    const alphaGrad = pctx.createRadialGradient(
      R,
      R,
      this.srcRingR * 0.98,
      R,
      R,
      this.srcOuterWoodR * 1.12
    );
    alphaGrad.addColorStop(0, "rgba(0, 0, 0, 1)");
    alphaGrad.addColorStop(0.58, "rgba(0, 0, 0, 0.98)"); // Solid through entire wooden ring (~252px)
    alphaGrad.addColorStop(0.84, "rgba(0, 0, 0, 0.38)"); // Subtle twig halo
    alphaGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    pctx.fillStyle = alphaGrad;
    pctx.fillRect(0, 0, size, size);
    pctx.restore();

    // Warm golden-amber portal rim tint right along the outer wooden ring so twigs glow like embers
    pctx.save();
    pctx.globalCompositeOperation = "source-atop";
    const warmRim = pctx.createRadialGradient(
      R,
      R,
      this.srcInnerR * 0.98,
      R,
      R,
      this.srcOuterWoodR * 1.12
    );
    warmRim.addColorStop(0, "rgba(255, 183, 3, 0)");
    warmRim.addColorStop(0.45, "rgba(251, 133, 0, 0.08)");
    warmRim.addColorStop(0.82, "rgba(232, 93, 4, 0.28)");
    warmRim.addColorStop(1, "rgba(12, 6, 18, 0.72)");
    pctx.fillStyle = warmRim;
    pctx.fillRect(0, 0, size, size);
    pctx.restore();
  }

  _initResize() {
    const resize = () => {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(280, rect.width);
      this.height = Math.max(280, rect.height);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);

      this.maskCanvas.width = this.canvas.width;
      this.maskCanvas.height = this.canvas.height;

      // Center circular portal right in the middle of the stage!
      // Leave generous space around the circle (~32% margin) so fiery tangential sparks fly far out!
      const minDim = Math.min(this.width, this.height);
      this.cx = this.width * 0.5;
      this.cy = this.height * 0.5;

      // Scale so the wooden ring diameter is ~62% of stage min-dimension (big, bold, unmistakable!)
      this.ringR = minDim * 0.305;
      const scale = this.ringR / this.srcRingR;
      this.innerR = this.srcInnerR * scale;
      this.cutoutDrawR = this.srcCropR * scale;

      // Ambient full-window canvas
      this.ambientW = window.innerWidth;
      this.ambientH = window.innerHeight;
      this.ambientCanvas.width = Math.round(this.ambientW * this.dpr);
      this.ambientCanvas.height = Math.round(this.ambientH * this.dpr);
    };

    resize();
    window.addEventListener("resize", resize);
  }

  _initPointer() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: clientX - rect.left,
        y: clientY - rect.top
      };
    };

    const onMove = (e) => {
      if (!this.started) return;
      const pos = getPos(e);
      if (this.lastPointer) {
        const dx = pos.x - this.lastPointer.x;
        const dy = pos.y - this.lastPointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 3) {
          const count = Math.min(6, Math.ceil(dist / 8));
          for (let i = 0; i < count; i++) {
            this._spawnSpark({
              x: pos.x + (Math.random() - 0.5) * 6,
              y: pos.y + (Math.random() - 0.5) * 6,
              vx: dx * 2.4 + (Math.random() - 0.5) * 70,
              vy: dy * 2.4 + (Math.random() - 0.5) * 70,
              life: 0.35 + Math.random() * 0.35,
              size: 1.4 + Math.random() * 1.5,
              streak: 0.032
            });
          }
        }
      }
      this.lastPointer = pos;
    };

    this.canvas.addEventListener("mousemove", onMove);
    this.canvas.addEventListener("mouseleave", () => {
      this.lastPointer = null;
    });
    this.canvas.addEventListener("touchmove", onMove, { passive: true });
    this.canvas.addEventListener("touchend", () => {
      this.lastPointer = null;
    });

    this.canvas.addEventListener("click", (e) => {
      if (!this.started) return;
      const pos = getPos(e);
      this.burstAt(pos.x, pos.y, 52);
    });
  }

  _seedAmbient() {
    this.ambientParticles = [];
    for (let i = 0; i < 55; i++) {
      this.ambientParticles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 14,
        vy: -8 - Math.random() * 18,
        size: 0.9 + Math.random() * 2.1,
        alpha: 0.2 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  startPortal() {
    this.started = true;
    this.elapsed = 0;
    this.prevRevealR = 0;
    this.openedCallbackFired = false;
    this.sparks = [];
    this.burstAt(this.cx, this.cy, 50);
  }

  replayPortal() {
    this.startPortal();
  }

  burstAt(x, y, count = 60) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 75 + Math.random() * 230;
      const tang = 0.45;
      const vx = (Math.cos(angle) - Math.sin(angle) * tang) * speed;
      const vy = (Math.sin(angle) + Math.cos(angle) * tang) * speed;
      this._spawnSpark({
        x,
        y,
        vx,
        vy,
        life: 0.45 + Math.random() * 0.55,
        size: 1.5 + Math.random() * 2.2,
        streak: 0.042
      });
    }
  }

  launchBadVibeOrb(label) {
    if (!this.started) this.startPortal();
    const startX = this.width * (0.25 + Math.random() * 0.5);
    const startY = this.height + 20;
    this.projectiles.push({
      x: startX,
      y: startY,
      targetX: this.cx,
      targetY: this.cy,
      progress: 0,
      duration: 0.68,
      startX,
      startY,
      label
    });
  }

  triggerWishSupernova() {
    if (!this.started) this.startPortal();
    this.supernovaTimer = 5.0;
    this.burstAt(this.cx, this.cy, 145);

    // Floating golden sky lanterns across screen
    for (let i = 0; i < 26; i++) {
      this.lanterns.push({
        x: Math.random() * this.ambientW,
        y: this.ambientH + 20 + Math.random() * 260,
        vx: (Math.random() - 0.5) * 18,
        vy: -38 - Math.random() * 44,
        size: 6 + Math.random() * 10,
        swayPhase: Math.random() * Math.PI * 2
      });
    }
  }

  _spawnSpark(opts) {
    if (this.sparks.length > 1800) return;
    this.sparks.push({
      x: opts.x,
      y: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      life: opts.life || 0.6,
      maxLife: opts.life || 0.6,
      size: opts.size || 1.8,
      streak: opts.streak || 0.044,
      gravity: opts.gravity !== undefined ? opts.gravity : 90,
      drag: opts.drag !== undefined ? opts.drag : 0.978
    });
  }

  _emitSlingRingSparks(dt) {
    const t = this.elapsed;

    // Spin up from a point (0s -> 1.5s) out to exact wooden circle radius
    const growProgress = Math.min(1, t / 1.5);
    const easedGrow = 1 - Math.pow(1 - growProgress, 3);
    const currentR = 6 + (this.ringR - 6) * easedGrow;

    let rateMult = 1.15;
    if (t < 4.2) rateMult = 1.65;
    if (this.supernovaTimer > 0) rateMult = 2.5;

    const baseCount = Math.round(18 * rateMult * Math.min(2, dt * 60));
    const scaleFactor = Math.min(this.width, this.height) / 620;

    for (let i = 0; i < baseCount; i++) {
      // 3 blazing hot spots orbiting clockwise around the circle
      const cluster = (i % 3) * ((Math.PI * 2) / 3);
      const spinAngle = t * 6.4 + cluster + (Math.random() - 0.5) * 1.75;

      // Spawn right along the thick wooden ring band
      const radialJitter = (Math.random() - 0.45) * (this.ringR * 0.095);
      const r = currentR + radialJitter;

      const sx = this.cx + Math.cos(spinAngle) * r;
      const sy = this.cy + Math.sin(spinAngle) * r;

      // Clockwise tangent vector (-sin θ, +cos θ) -> shoots straight out into dark space!
      const tx = -Math.sin(spinAngle);
      const ty = Math.cos(spinAngle);

      // Outward push keeps 100% of sparks outside her portrait
      const ox = Math.cos(spinAngle);
      const oy = Math.sin(spinAngle);

      const speed = (165 + Math.random() * 260) * scaleFactor * (0.38 + 0.62 * easedGrow);
      const outwardPush = (16 + Math.random() * 52) * scaleFactor;

      this._spawnSpark({
        x: sx,
        y: sy,
        vx: tx * speed + ox * outwardPush,
        vy: ty * speed + oy * outwardPush,
        life: 0.36 + Math.random() * 0.62,
        size: (1.25 + Math.random() * 2.15) * Math.max(0.8, scaleFactor),
        streak: 0.048,
        gravity: 82,
        drag: 0.979
      });
    }

    // Fine crackling golden embers dripping down from the portal bottom
    if (Math.random() < 0.85) {
      const angle = Math.random() * Math.PI * 2;
      const sx = this.cx + Math.cos(angle) * currentR;
      const sy = this.cy + Math.sin(angle) * currentR;
      this._spawnSpark({
        x: sx,
        y: sy,
        vx: (Math.random() - 0.5) * 45,
        vy: 18 + Math.random() * 72,
        life: 0.72 + Math.random() * 0.75,
        size: 1.0 + Math.random() * 1.45,
        streak: 0.02,
        gravity: 125,
        drag: 0.985
      });
    }

    // Supernova outer counter-spinning halo
    if (this.supernovaTimer > 0) {
      const outerR = this.ringR * 1.2;
      for (let j = 0; j < 9; j++) {
        const a = -t * 5.2 + Math.random() * Math.PI * 2;
        const tx = -Math.sin(a);
        const ty = Math.cos(a);
        const speed = (210 + Math.random() * 210) * scaleFactor;
        this._spawnSpark({
          x: this.cx + Math.cos(a) * outerR,
          y: this.cy + Math.sin(a) * outerR,
          vx: tx * speed + Math.cos(a) * 60,
          vy: ty * speed + Math.sin(a) * 60,
          life: 0.45 + Math.random() * 0.45,
          size: 1.7 + Math.random() * 1.8,
          streak: 0.052
        });
      }
    }
  }

  _drawSacredMandala(ctx, t) {
    let alpha = 0;
    if (t < 0.3) {
      alpha = (t / 0.3) * 0.52;
    } else if (t < 3.5) {
      alpha = 0.52 - ((t - 0.3) / 3.2) * 0.3;
    } else {
      alpha = 0.22;
    }
    if (this.supernovaTimer > 0) {
      alpha = Math.min(0.6, alpha + 0.32);
    }

    const grow = Math.min(1, t / 1.5);
    const eased = 1 - Math.pow(1 - grow, 3);
    const r = 6 + (this.ringR - 6) * eased;

    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.globalCompositeOperation = "lighter";

    // Rotating Eldritch dashed rune circles OUTSIDE the inner portrait
    ctx.save();
    ctx.rotate(t * 0.5);
    ctx.strokeStyle = `rgba(255, 198, 75, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([10, 7, 2, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.07, 0, Math.PI * 2);
    ctx.stroke();

    // Outer sacred geometry squares (inscribed OUTSIDE innerR so her face stays 100% untouched!)
    const sqHalf = r * 0.96;
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(251, 133, 0, ${(alpha * 0.6).toFixed(3)})`;
    ctx.strokeRect(-sqHalf, -sqHalf, sqHalf * 2, sqHalf * 2);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-sqHalf, -sqHalf, sqHalf * 2, sqHalf * 2);
    ctx.restore();

    // Molten fiery golden ring bloom right along the wooden portal ring
    const ringGlow = ctx.createRadialGradient(0, 0, r * 0.86, 0, 0, r * 1.22);
    ringGlow.addColorStop(0, "rgba(255, 183, 3, 0)");
    ringGlow.addColorStop(0.45, `rgba(255, 172, 18, ${(alpha * 0.95).toFixed(3)})`);
    ringGlow.addColorStop(0.75, `rgba(232, 93, 4, ${(alpha * 0.52).toFixed(3)})`);
    ringGlow.addColorStop(1, "rgba(157, 2, 8, 0)");

    ctx.fillStyle = ringGlow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawMaterializingPortal(ctx, t) {
    if (!this.imgLoaded) return;

    // 0.0s -> 1.0s : Pure golden sparks spinning up in pitch darkness
    // 1.0s -> 3.6s : Circular portal iris expands from center (0 -> cutoutDrawR) in golden sparks!
    // 3.6s+        : Circular portal cutout stays open cleanly while golden sparks orbit forever!
    if (t < 1.0) return;

    const drawX = this.cx - this.cutoutDrawR;
    const drawY = this.cy - this.cutoutDrawR;
    const drawSize = this.cutoutDrawR * 2;

    if (t >= 3.75) {
      ctx.save();
      ctx.drawImage(this.portalCutout, drawX, drawY, drawSize, drawSize);
      ctx.restore();

      if (!this.openedCallbackFired) {
        this.openedCallbackFired = true;
        this.onPortalOpened();
      }
      return;
    }

    const p = Math.min(1, (t - 1.0) / 2.65);
    const ease = 1 - Math.pow(1 - p, 2.5);
    const currentRevealR = this.cutoutDrawR * ease;

    // Creation sparks along the opening circular iris
    if (currentRevealR - this.prevRevealR > 0.8) {
      for (let i = 0; i < 16; i++) {
        const ang = Math.random() * Math.PI * 2;
        const wx = this.cx + Math.cos(ang) * currentRevealR;
        const wy = this.cy + Math.sin(ang) * currentRevealR;
        const tx = -Math.sin(ang);
        const ty = Math.cos(ang);
        this._spawnSpark({
          x: wx,
          y: wy,
          vx: tx * 110 + Math.cos(ang) * 45,
          vy: ty * 110 + Math.sin(ang) * 45,
          life: 0.3 + Math.random() * 0.28,
          size: 1.5 + Math.random() * 1.5,
          streak: 0.036
        });
      }
      this.prevRevealR = currentRevealR;
    }

    // Mask expanding circular portal iris
    const mctx = this.maskCanvas.getContext("2d");
    mctx.save();
    mctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    mctx.clearRect(0, 0, this.width, this.height);
    mctx.drawImage(this.portalCutout, drawX, drawY, drawSize, drawSize);

    mctx.globalCompositeOperation = "destination-in";
    const feather = Math.max(14, currentRevealR * 0.16);
    const maskGrad = mctx.createRadialGradient(
      this.cx,
      this.cy,
      Math.max(0, currentRevealR - feather),
      this.cx,
      this.cy,
      currentRevealR + 2
    );
    maskGrad.addColorStop(0, "rgba(0,0,0,1)");
    maskGrad.addColorStop(0.75, "rgba(0,0,0,0.92)");
    maskGrad.addColorStop(1, "rgba(0,0,0,0)");
    mctx.fillStyle = maskGrad;
    mctx.fillRect(0, 0, this.width, this.height);
    mctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.maskCanvas, 0, 0);
    ctx.restore();

    if (t >= 3.55 && !this.openedCallbackFired) {
      this.openedCallbackFired = true;
      this.onPortalOpened();
    }
  }

  _updateAndDrawProjectiles(ctx, dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += dt / p.duration;

      if (p.progress >= 1) {
        this.burstAt(this.cx, this.cy, 195);
        this.onImpact(p.label);
        this.projectiles.splice(i, 1);
        continue;
      }

      const ease = p.progress * p.progress * (3 - 2 * p.progress);
      const arcOffset = Math.sin(p.progress * Math.PI) * -65;
      p.x = p.startX + (p.targetX - p.startX) * ease + arcOffset * 0.4;
      p.y = p.startY + (p.targetY - p.startY) * ease;

      this._spawnSpark({
        x: p.x,
        y: p.y,
        vx: (Math.random() - 0.5) * 60,
        vy: 30 + Math.random() * 50,
        life: 0.28,
        size: 2.0,
        streak: 0.025
      });

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const orbGrad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 18);
      orbGrad.addColorStop(0, "#ffffff");
      orbGrad.addColorStop(0.4, "#ffb703");
      orbGrad.addColorStop(1, "rgba(232, 93, 4, 0)");
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _updateAndDrawSparks(ctx, dt) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }

      const prevX = s.x - s.vx * s.streak;
      const prevY = s.y - s.vy * s.streak;

      s.vx *= s.drag;
      s.vy = s.vy * s.drag + s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      const lifeRatio = s.life / s.maxLife;

      // Outer fiery orange-gold streak
      ctx.strokeStyle = `rgba(251, 118, 8, ${(lifeRatio * 0.86).toFixed(3)})`;
      ctx.lineWidth = s.size * 1.75;
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();

      // White-hot welding-spark tip
      ctx.strokeStyle = `rgba(255, 246, 205, ${(Math.pow(lifeRatio, 0.7) * 0.96).toFixed(3)})`;
      ctx.lineWidth = s.size * 0.74;
      ctx.beginPath();
      ctx.moveTo(s.x - (s.x - prevX) * 0.45, s.y - (s.y - prevY) * 0.45);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderAmbient(dt) {
    const actx = this.ambientCtx;
    actx.save();
    actx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    actx.clearRect(0, 0, this.ambientW, this.ambientH);
    actx.globalCompositeOperation = "lighter";

    const now = performance.now() * 0.001;
    for (const p of this.ambientParticles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < -10) {
        p.y = this.ambientH + 10;
        p.x = Math.random() * this.ambientW;
      }
      if (p.x < -10) p.x = this.ambientW + 10;
      if (p.x > this.ambientW + 10) p.x = -10;

      const twinkle = 0.55 + 0.45 * Math.sin(now * 2.2 + p.phase);
      actx.fillStyle = `rgba(255, 198, 88, ${(p.alpha * twinkle * 0.55).toFixed(3)})`;
      actx.beginPath();
      actx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      actx.fill();
    }

    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      l.y += l.vy * dt;
      l.x += (l.vx + Math.sin(now * 1.6 + l.swayPhase) * 16) * dt;
      if (l.y < -40) {
        this.lanterns.splice(i, 1);
        continue;
      }

      const grad = actx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.size * 2.4);
      grad.addColorStop(0, "rgba(255, 250, 220, 0.95)");
      grad.addColorStop(0.35, "rgba(255, 183, 3, 0.65)");
      grad.addColorStop(1, "rgba(251, 133, 0, 0)");
      actx.fillStyle = grad;
      actx.beginPath();
      actx.arc(l.x, l.y, l.size * 2.4, 0, Math.PI * 2);
      actx.fill();
    }

    actx.restore();
  }

  _startLoop() {
    this.lastTime = performance.now();

    const frame = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this._renderAmbient(dt);

      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);

      if (this.started) {
        this.elapsed += dt;
        if (this.supernovaTimer > 0) {
          this.supernovaTimer = Math.max(0, this.supernovaTimer - dt);
        }

        this._drawMaterializingPortal(ctx, this.elapsed);
        this._drawSacredMandala(ctx, this.elapsed);
        this._emitSlingRingSparks(dt);
        this._updateAndDrawProjectiles(ctx, dt);
        this._updateAndDrawSparks(ctx, dt);
      }

      ctx.restore();
      requestAnimationFrame(frame);
    };

    requestAnimationFrame(frame);
  }
}

window.SlingRingPortal = SlingRingPortal;
