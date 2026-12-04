// ============================================================================
// 🎂 LUXURY INTERACTIVE BIRTHDAY CAKE ENGINE
// Step 1: Microphone Breath / Blow Detection (with live wind physics & meter)
// Step 2: Interactive Golden Pastry Knife Slicing (revealing 5-layer interior!)
// ============================================================================

class InteractiveBirthdayCake {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.onMicStatusChange = options.onMicStatusChange || (() => {});
    this.onBlowProgress = options.onBlowProgress || (() => {});
    this.onCandlesBlown = options.onCandlesBlown || (() => {});
    this.onSliceProgress = options.onSliceProgress || (() => {});
    this.onCakeCut = options.onCakeCut || (() => {});

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 500;
    this.height = 380;

    // Ceremony state:
    // 'awaiting_mic' -> 'listening_blow' -> 'ready_to_cut' -> 'cut_complete'
    this.state = "awaiting_mic";

    // Blow / Breath physics
    this.windStrength = 0; // 0..1.8 instantaneous flame bend
    this.blowProgress = 0; // 0..1 cumulative progress to extinguish
    this.noiseFloor = 0.012;
    this.calibrationFrames = 0;
    this.calibrationSum = 0;

    // 3 Tall Golden-Spiral Birthday Candles
    this.candles = [
      { offsetX: -54, height: 54, lit: true, emberGlow: 0, smoke: [] },
      { offsetX: 0, height: 64, lit: true, emberGlow: 0, smoke: [] },
      { offsetX: 54, height: 54, lit: true, emberGlow: 0, smoke: [] }
    ];

    // Interactive Knife Slicing state
    this.pointerPos = { x: 320, y: 110, active: false };
    this.isDraggingKnife = false;
    this.sliceDepth = 0; // 0..1 how far down through the cake she has sliced!
    this.cutSeparateAnim = 0; // 0..1 wedge separation animation after cut

    this.sparks = [];
    this.confetti = [];

    // Web Audio Microphone Analyser
    this.micStream = null;
    this.micCtx = null;
    this.analyser = null;
    this.timeData = null;
    this.freqData = null;
    this.micActive = false;

    this.lastTime = performance.now();
    this._initResize();
    this._initKnifeControls();
    this._loop();
  }

  _initResize() {
    const resize = () => {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(300, rect.width || 500);
      this.height = Math.max(320, rect.height || 380);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
    };
    resize();
    window.addEventListener("resize", resize);
  }

  _getPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    const clientX = e.touches && e.touches.length ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches && e.touches.length ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }

  _initKnifeControls() {
    const onDown = (e) => {
      const pos = this._getPos(e);
      this.pointerPos = { x: pos.x, y: pos.y, active: true };

      // If clicking cake while awaiting mic, start mic immediately!
      if (this.state === "awaiting_mic") {
        this.startMicBlowDetection();
        return;
      }

      if (this.state === "ready_to_cut") {
        this.isDraggingKnife = true;
        this._spawnSparks(pos.x, pos.y, 10);
      }
    };

    const onMove = (e) => {
      const pos = this._getPos(e);
      this.pointerPos = { x: pos.x, y: pos.y, active: true };

      if (this.state === "ready_to_cut" && this.isDraggingKnife) {
        if (e.cancelable) e.preventDefault();

        const cx = this.width * 0.5;
        const cakeTopY = this.height * 0.39;
        const cakeBottomY = this.height * 0.79;

        // Check if dragging somewhere across the cake width
        if (Math.abs(pos.x - cx) < 135 && pos.y >= cakeTopY - 35) {
          const targetDepth = Math.min(
            1,
            Math.max(0, (pos.y - cakeTopY) / (cakeBottomY - cakeTopY))
          );
          if (targetDepth > this.sliceDepth) {
            this.sliceDepth = Math.min(1, this.sliceDepth + 0.085);
            this._spawnSparks(cx + 22, cakeTopY + (cakeBottomY - cakeTopY) * this.sliceDepth, 7);
            this.onSliceProgress(this.sliceDepth);
          } else {
            // Horizontal/diagonal sawing motion also advances the cut!
            this.sliceDepth = Math.min(1, this.sliceDepth + 0.025);
            this._spawnSparks(pos.x, pos.y, 4);
            this.onSliceProgress(this.sliceDepth);
          }

          if (this.sliceDepth >= 0.94) {
            this.completeCakeCut();
          }
        }
      }
    };

    const onUp = () => {
      this.isDraggingKnife = false;
    };

    this.canvas.addEventListener("mousedown", onDown);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);

    this.canvas.addEventListener("touchstart", onDown, { passive: true });
    this.canvas.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
  }

  /**
   * Starts real-time Microphone Breath / Blowing Detection
   * Combines time-domain RMS + broadband air-turbulence energy + auto noise-floor calibration
   */
  async startMicBlowDetection() {
    if (this.state !== "awaiting_mic" && this.state !== "listening_blow") {
      return true;
    }
    if (this.micActive) {
      this.state = "listening_blow";
      this.onMicStatusChange("listening");
      return true;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onMicStatusChange("unsupported");
      return false;
    }

    try {
      this.onMicStatusChange("requesting");
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true
        }
      });

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.micCtx = new AudioCtx();
      if (this.micCtx.state === "suspended") {
        await this.micCtx.resume();
      }

      const source = this.micCtx.createMediaStreamSource(this.micStream);
      this.analyser = this.micCtx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.45;
      source.connect(this.analyser);

      this.timeData = new Float32Array(this.analyser.fftSize);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.calibrationFrames = 0;
      this.calibrationSum = 0;
      this.noiseFloor = 0.012;
      this.micActive = true;
      this.state = "listening_blow";
      this.onMicStatusChange("listening");
      return true;
    } catch (err) {
      this.micActive = false;
      this.onMicStatusChange("denied");
      return false;
    }
  }

  stopMic() {
    this.micActive = false;
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.micCtx) {
      this.micCtx.close().catch(() => {});
      this.micCtx = null;
    }
  }

  _pollMicBreath(dt) {
    if (!this.micActive || !this.analyser || this.state !== "listening_blow") return;

    // 1. Time-domain RMS amplitude (captures mic wind buffeting & puff directly!)
    let rms = 0;
    if (this.analyser.getFloatTimeDomainData) {
      this.analyser.getFloatTimeDomainData(this.timeData);
      let sq = 0;
      for (let i = 0; i < this.timeData.length; i++) {
        sq += this.timeData[i] * this.timeData[i];
      }
      rms = Math.sqrt(sq / this.timeData.length);
    }

    // 2. Frequency-domain broadband breath turbulence (low rumble + air rush)
    this.analyser.getByteFrequencyData(this.freqData);
    let lowMidSum = 0;
    for (let i = 1; i < 50; i++) {
      lowMidSum += this.freqData[i];
    }
    const specLevel = lowMidSum / (49 * 255); // 0..1

    const combinedSignal = Math.max(rms * 2.4, specLevel);

    // Quick initial ambient calibration (~12 frames = ~0.2s)
    if (this.calibrationFrames < 12) {
      this.calibrationSum += combinedSignal;
      this.calibrationFrames += 1;
      const measured = this.calibrationSum / this.calibrationFrames;
      // Clamp noiseFloor so even in noisy rooms threshold stays reachable
      this.noiseFloor = Math.min(0.055, Math.max(0.008, measured));
      return;
    }

    const threshold = Math.max(0.024, this.noiseFloor * 1.75);

    if (combinedSignal > threshold) {
      const intensity = Math.min(1.75, (combinedSignal - threshold) / 0.085 + 0.35);
      this.windStrength = Math.max(this.windStrength, intensity);

      // Fill breath meter smoothly (~0.55s of sustained blowing extinguishes candles!)
      this.blowProgress = Math.min(1, this.blowProgress + dt * (1.25 + intensity * 0.85));
      this.onBlowProgress(this.blowProgress, true);

      // Flicker sparks off bending flames while blowing!
      if (Math.random() < 0.45) {
        const cx = this.width * 0.5;
        const c = this.candles[Math.floor(Math.random() * this.candles.length)];
        this._spawnSparks(cx + c.offsetX + 12, this.height * 0.24, 2);
      }

      if (this.blowProgress >= 1) {
        this.extinguishCandles();
      }
    } else {
      // Gentle decay so taking a quick breath doesn't reset progress completely
      this.blowProgress = Math.max(0, this.blowProgress - dt * 0.22);
      this.onBlowProgress(this.blowProgress, false);
    }
  }

  extinguishCandles() {
    if (this.state === "ready_to_cut" || this.state === "cut_complete") return;
    this.state = "ready_to_cut";
    this.blowProgress = 1;
    this.windStrength = 1.65;
    this.onBlowProgress(1, false);
    this.stopMic();

    const cx = this.width * 0.5;
    const topSurfaceY = this.height * 0.41;

    this.candles.forEach((c, idx) => {
      setTimeout(() => {
        c.lit = false;
        c.emberGlow = 1.0;
        const fx = cx + c.offsetX;
        const fy = topSurfaceY - c.height;

        // Silvery curling smoke plumes + golden sparks
        for (let s = 0; s < 18; s++) {
          c.smoke.push({
            x: fx + (Math.random() - 0.5) * 4,
            y: fy - 6,
            vx: 14 + Math.random() * 24,
            vy: -24 - Math.random() * 34,
            size: 4 + Math.random() * 6,
            life: 1.4 + Math.random() * 1.0,
            maxLife: 2.4,
            phase: Math.random() * Math.PI * 2
          });
        }
        this._spawnSparks(fx, fy - 6, 30);
      }, idx * 115);
    });

    setTimeout(() => {
      this.onCandlesBlown();
    }, 360);
  }

  completeCakeCut() {
    if (this.state === "cut_complete") return;
    if (this.state !== "ready_to_cut") {
      this.extinguishCandles();
    }
    this.state = "cut_complete";
    this.sliceDepth = 1;
    this.isDraggingKnife = false;
    this.cutSeparateAnim = 0;
    this.onSliceProgress(1);

    const cx = this.width * 0.5;
    const cy = this.height * 0.55;
    this._spawnSparks(cx + 25, cy, 95);

    const palette = ["#ffd166", "#ffb703", "#fb8500", "#ff5d8f", "#fff3b0", "#e0aaff"];
    for (let i = 0; i < 80; i++) {
      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = 130 + Math.random() * 240;
      this.confetti.push({
        x: cx + (Math.random() - 0.5) * 70,
        y: cy,
        vx: Math.cos(ang) * spd + (Math.random() - 0.5) * 80,
        vy: Math.sin(ang) * spd - 50,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        w: 6 + Math.random() * 6,
        h: 3.5 + Math.random() * 4,
        color: palette[i % palette.length],
        life: 2.0 + Math.random() * 1.1
      });
    }

    this.onCakeCut();
  }

  resetCeremony() {
    this.stopMic();
    this.state = "awaiting_mic";
    this.windStrength = 0;
    this.blowProgress = 0;
    this.sliceDepth = 0;
    this.cutSeparateAnim = 0;
    this.candles.forEach((c) => {
      c.lit = true;
      c.emberGlow = 0;
      c.smoke = [];
    });
    this.onBlowProgress(0, false);
    this.onSliceProgress(0);
  }

  _spawnSparks(x, y, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 165;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 25,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        size: 1.5 + Math.random() * 2.0
      });
    }
  }

  // ==========================================================================
  // LUXURY 3D-SHADED BAKERY CAKE RENDERER
  // ==========================================================================
  _drawScene(ctx, now, dt) {
    const shiftLeft = this.cutSeparateAnim * 34;
    const cx = this.width * 0.5 - shiftLeft;
    const standBaseY = this.height * 0.83;

    // 1. Warm Golden Candlelight Radiance Behind Cake
    if (this.candles.some((c) => c.lit)) {
      const pulse = 1 + Math.sin(now * 7) * 0.04;
      const halo = ctx.createRadialGradient(
        cx,
        this.height * 0.26,
        10,
        cx,
        this.height * 0.46,
        195 * pulse
      );
      halo.addColorStop(0, "rgba(255, 224, 130, 0.34)");
      halo.addColorStop(0.45, "rgba(251, 133, 0, 0.13)");
      halo.addColorStop(1, "rgba(251, 133, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, this.height * 0.42, 195 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Ornate 24K Gold Cake Pedestal
    this._drawGoldPedestal(ctx, cx, standBaseY);

    // Tier dimensions
    const botW = 224;
    const botH = 74;
    const botTopY = standBaseY - botH - 4;

    const topW = 160;
    const topH = 62;
    const topTopY = botTopY - topH + 8;

    // 3. Bottom Tier (Creamy Ivory Vanilla Bean + Glossy Dark Chocolate Ganache + Strawberries)
    this._drawLuxuryTier(ctx, cx, botTopY, botW, botH, {
      isTop: false
    });

    // 4. Top Tier
    this._drawLuxuryTier(ctx, cx, topTopY, topW, topH, {
      isTop: true
    });

    // 5. Cursive Gold Wire Topper Plaque ("Happy Birthday")
    this._drawGoldTopper(ctx, cx, topTopY - 8);

    // 6. Active Cut Groove OR Exposed 5-Layer Sponge Interior!
    if (this.sliceDepth > 0.02 && this.state === "ready_to_cut") {
      const cutStartY = topTopY - 4;
      const cutEndY = standBaseY - 4;
      const currentCutY = cutStartY + (cutEndY - cutStartY) * this.sliceDepth;

      ctx.save();
      ctx.strokeStyle = "#2b120c";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx + 18, cutStartY);
      ctx.lineTo(cx + 26, currentCutY);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 215, 110, 0.85)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + 19.5, cutStartY);
      ctx.lineTo(cx + 27.5, currentCutY);
      ctx.stroke();
      ctx.restore();
    }

    if (this.state === "cut_complete") {
      this._drawInteriorCutCrossSection(ctx, cx, topTopY, botTopY, standBaseY - 4);
    }

    // 7. Tall Twisted Golden-Beeswax Candles & Realistic Flames
    this._drawCandles(ctx, cx, topTopY - 2, now, dt);

    // 8. Separated Luxury Cake Slice on Side Gold Dessert Plate!
    if (this.state === "cut_complete") {
      const sliceX = cx + 148 + this.cutSeparateAnim * 30;
      const sliceY = standBaseY + 4;
      this._drawSeparatedLuxurySlice(ctx, sliceX, sliceY);
    }

    // 9. Interactive Golden Pastry Knife (Shown ONLY after candles are blown out!)
    if (this.state === "ready_to_cut") {
      this._drawInteractiveKnife(ctx, cx, topTopY, standBaseY, now);
    }
  }

  _drawGoldPedestal(ctx, cx, baseY) {
    ctx.save();

    // Soft drop shadow beneath stand
    const shadow = ctx.createRadialGradient(cx, baseY + 34, 10, cx, baseY + 34, 130);
    shadow.addColorStop(0, "rgba(0, 0, 0, 0.65)");
    shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 34, 130, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted pedestal stem
    const stemGrad = ctx.createLinearGradient(cx - 45, 0, cx + 45, 0);
    stemGrad.addColorStop(0, "#7a4e12");
    stemGrad.addColorStop(0.32, "#ffd97d");
    stemGrad.addColorStop(0.55, "#fff3c4");
    stemGrad.addColorStop(0.82, "#c98a2c");
    stemGrad.addColorStop(1, "#6b420c");
    ctx.fillStyle = stemGrad;

    ctx.beginPath();
    ctx.moveTo(cx - 24, baseY);
    ctx.quadraticCurveTo(cx - 14, baseY + 18, cx - 52, baseY + 32);
    ctx.lineTo(cx + 52, baseY + 32);
    ctx.quadraticCurveTo(cx + 14, baseY + 18, cx + 24, baseY);
    ctx.closePath();
    ctx.fill();

    // Pedestal foot ellipse
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 32, 54, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wide Metallic Gold Platter Rim
    const rimGrad = ctx.createLinearGradient(cx - 138, baseY, cx + 138, baseY);
    rimGrad.addColorStop(0, "#7f5314");
    rimGrad.addColorStop(0.25, "#f7c969");
    rimGrad.addColorStop(0.5, "#fff8dc");
    rimGrad.addColorStop(0.75, "#e6aa3e");
    rimGrad.addColorStop(1, "#7f5314");

    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 3, 138, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fcf3de";
    ctx.beginPath();
    ctx.ellipse(cx, baseY, 128, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawLuxuryTier(ctx, cx, topY, w, h, opts) {
    const rx = w * 0.5;
    const ry = opts.isTop ? 15 : 18;

    ctx.save();

    // 1. Creamy Ivory-Champagne Buttercream Cylinder (bright & high-contrast!)
    const bodyGrad = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    bodyGrad.addColorStop(0, "#d4b08c");
    bodyGrad.addColorStop(0.22, "#f9ead7");
    bodyGrad.addColorStop(0.48, "#fffaf2");
    bodyGrad.addColorStop(0.78, "#f2dcc2");
    bodyGrad.addColorStop(1, "#c29972");
    ctx.fillStyle = bodyGrad;

    ctx.beginPath();
    ctx.moveTo(cx - rx, topY);
    ctx.lineTo(cx - rx, topY + h);
    ctx.ellipse(cx, topY + h, rx, ry, 0, Math.PI, 0, true);
    ctx.lineTo(cx + rx, topY);
    ctx.closePath();
    ctx.fill();

    // Subtle delicate strawberry-rose ribbon band around middle of tier
    ctx.strokeStyle = "rgba(229, 107, 138, 0.42)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, topY + h * 0.55, rx - 0.5, ry * 0.92, 0, 0, Math.PI);
    ctx.stroke();

    // 24K Edible Gold Leaf flecks on buttercream
    ctx.fillStyle = "#ffb703";
    for (let g = -3; g <= 3; g++) {
      const gx = cx + g * (rx * 0.22);
      const gy = topY + h * 0.46 + (g % 2) * 8;
      ctx.fillRect(gx, gy, 4, 2.5);
    }

    // 2. Piped Buttercream Pearl Border along bottom of tier!
    const pearlCount = Math.floor(w / 13);
    for (let i = 0; i <= pearlCount; i++) {
      const ang = (Math.PI * i) / pearlCount;
      const px = cx - Math.cos(ang) * (rx - 2);
      const py = topY + h + Math.sin(ang) * (ry * 0.95) - 1;
      const pGrad = ctx.createRadialGradient(px - 1.5, py - 1.5, 0.5, px, py, 6);
      pGrad.addColorStop(0, "#ffffff");
      pGrad.addColorStop(0.65, "#f8e2c8");
      pGrad.addColorStop(1, "#cfa57e");
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, 5.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Rich Glossy Dark-Chocolate Ganache Top Glaze + Drips!
    const chocGrad = ctx.createRadialGradient(cx - rx * 0.25, topY - 4, 6, cx, topY, rx);
    chocGrad.addColorStop(0, "#5c3024");
    chocGrad.addColorStop(0.45, "#381a12");
    chocGrad.addColorStop(1, "#210d08");
    ctx.fillStyle = chocGrad;
    ctx.beginPath();
    ctx.ellipse(cx, topY, rx + 1, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy white specular shine arc on chocolate glaze
    ctx.strokeStyle = "rgba(255, 245, 235, 0.26)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, topY - 1, rx * 0.78, ry * 0.68, 0, Math.PI * 1.1, Math.PI * 1.85);
    ctx.stroke();

    // Ganache drips hanging down the front
    const drips = opts.isTop
      ? [18, 30, 14, 36, 22, 28, 16, 32, 20]
      : [22, 38, 18, 42, 25, 16, 36, 24, 40, 20, 30];

    for (let i = 0; i < drips.length; i++) {
      const frac = (i + 0.6) / drips.length;
      const ang = frac * Math.PI;
      const dx = cx - Math.cos(ang) * (rx - 2);
      const dy = topY + Math.sin(ang) * (ry * 0.9);
      const len = drips[i];

      ctx.fillStyle = "#2b120b";
      ctx.beginPath();
      ctx.moveTo(dx - 4.5, dy - 2);
      ctx.lineTo(dx - 3.5, dy + len - 4);
      ctx.arc(dx, dy + len - 4, 4.2, Math.PI, 0, true);
      ctx.lineTo(dx + 4.5, dy - 2);
      ctx.closePath();
      ctx.fill();

      // Tiny gloss highlight dot on drip bulb
      ctx.fillStyle = "rgba(255, 240, 225, 0.35)";
      ctx.beginPath();
      ctx.arc(dx - 1.2, dy + len - 4.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Fresh Glossy Strawberries & Piped Cream Swirls around Rim!
    const berrySlots = opts.isTop ? 5 : 7;
    for (let b = 0; b < berrySlots; b++) {
      const ang = ((b + 0.5) / berrySlots) * Math.PI;
      const bx = cx - Math.cos(ang) * (rx * 0.78);
      const by = topY + Math.sin(ang) * (ry * 0.68) - 2;

      // Cream rosette cushion
      ctx.fillStyle = "#fff9f0";
      ctx.beginPath();
      ctx.arc(bx, by + 2, 6.2, 0, Math.PI * 2);
      ctx.fill();

      if (b % 2 === 0) {
        // Plump glossy strawberry
        const sbGrad = ctx.createRadialGradient(bx - 2, by - 3, 1, bx, by, 7);
        sbGrad.addColorStop(0, "#ff758f");
        sbGrad.addColorStop(0.5, "#e6193c");
        sbGrad.addColorStop(1, "#8c0b20");
        ctx.fillStyle = sbGrad;
        ctx.beginPath();
        ctx.arc(bx, by - 1, 5.8, 0, Math.PI * 2);
        ctx.fill();

        // Green crown leaf
        ctx.fillStyle = "#38b000";
        ctx.beginPath();
        ctx.ellipse(bx, by - 6.2, 4.5, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Golden sugar truffle pearl
        const gpGrad = ctx.createRadialGradient(bx - 1.5, by - 2, 0.5, bx, by, 5);
        gpGrad.addColorStop(0, "#ffffff");
        gpGrad.addColorStop(0.45, "#ffd166");
        gpGrad.addColorStop(1, "#b57614");
        ctx.fillStyle = gpGrad;
        ctx.beginPath();
        ctx.arc(bx, by - 1, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  _drawGoldTopper(ctx, cx, y) {
    ctx.save();
    // Delicate gold picks
    ctx.strokeStyle = "#e6aa3e";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 24, y + 6);
    ctx.lineTo(cx - 24, y - 14);
    ctx.moveTo(cx + 24, y + 6);
    ctx.lineTo(cx + 24, y - 14);
    ctx.stroke();

    // Glowing gold script badge
    ctx.font = "italic 600 15px 'Cormorant Garamond', Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe599";
    ctx.shadowColor = "rgba(255, 183, 3, 0.7)";
    ctx.shadowBlur = 8;
    ctx.fillText("✨ Happy Birthday ✨", cx, y - 15);
    ctx.restore();
  }

  _drawInteriorCutCrossSection(ctx, cx, topTopY, botTopY, bottomY) {
    ctx.save();
    // Wedge opening revealing 5 delicious bakery layers inside!
    const xLeft = cx + 10;
    const xRight = cx + 52;

    ctx.beginPath();
    ctx.moveTo(xLeft, topTopY);
    ctx.lineTo(xRight, topTopY + 8);
    ctx.lineTo(xRight, bottomY);
    ctx.lineTo(xLeft, bottomY - 2);
    ctx.closePath();
    ctx.clip();

    // Base warm golden sponge
    ctx.fillStyle = "#f3c98b";
    ctx.fillRect(xLeft, topTopY, 50, bottomY - topTopY + 10);

    // Alternating Strawberry Compote & Whipped Mascarpone Cream Stripes!
    const totalH = bottomY - topTopY;
    const layers = [0.16, 0.34, 0.52, 0.70, 0.86];
    layers.forEach((frac, i) => {
      const ly = topTopY + totalH * frac;
      ctx.fillStyle = i % 2 === 0 ? "#fffdf7" : "#d92648";
      ctx.fillRect(xLeft, ly, 50, i % 2 === 0 ? 6 : 5);
    });

    // Subtle inner shadow for depth
    const innerShade = ctx.createLinearGradient(xLeft, 0, xRight, 0);
    innerShade.addColorStop(0, "rgba(45, 18, 12, 0.55)");
    innerShade.addColorStop(1, "rgba(45, 18, 12, 0.08)");
    ctx.fillStyle = innerShade;
    ctx.fillRect(xLeft, topTopY, 50, totalH);

    ctx.restore();
  }

  _drawSeparatedLuxurySlice(ctx, sx, sy) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, this.cutSeparateAnim * 1.4);

    // Side Gold Dessert Plate
    const pGrad = ctx.createLinearGradient(sx - 56, sy, sx + 56, sy);
    pGrad.addColorStop(0, "#9e6b1b");
    pGrad.addColorStop(0.5, "#fff2b2");
    pGrad.addColorStop(1, "#9e6b1b");
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 56, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tall 5-Layer Cake Slice Wedge!
    const wLeft = sx - 32;
    const wRight = sx + 30;
    const wBot = sy - 2;
    const wTopL = sy - 44;
    const wTopR = sy - 54;

    ctx.fillStyle = "#f4cb8e";
    ctx.beginPath();
    ctx.moveTo(wLeft, wBot);
    ctx.lineTo(wRight, wBot - 3);
    ctx.lineTo(wRight, wTopR);
    ctx.lineTo(wLeft, wTopL);
    ctx.closePath();
    ctx.fill();

    // Cream + Strawberry jam stripes across the slice!
    const stripes = [
      { d: 0.22, col: "#fffdf9", w: 4.5 },
      { d: 0.42, col: "#e01e45", w: 4.0 },
      { d: 0.62, col: "#fffdf9", w: 4.5 },
      { d: 0.80, col: "#3d1c12", w: 4.0 }
    ];
    stripes.forEach((st) => {
      ctx.strokeStyle = st.col;
      ctx.lineWidth = st.w;
      ctx.beginPath();
      ctx.moveTo(wLeft + 2, wTopL + (wBot - wTopL) * st.d);
      ctx.lineTo(wRight - 2, wTopR + (wBot - 3 - wTopR) * st.d);
      ctx.stroke();
    });

    // Chocolate glaze roof on slice
    ctx.fillStyle = "#2e140c";
    ctx.beginPath();
    ctx.moveTo(wLeft, wTopL);
    ctx.lineTo(wRight, wTopR);
    ctx.lineTo(sx + 6, wTopR - 11);
    ctx.closePath();
    ctx.fill();

    // Fresh strawberry + cream dollop on the served slice!
    ctx.fillStyle = "#fff9f0";
    ctx.beginPath();
    ctx.arc(sx + 6, wTopR - 5, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e6193c";
    ctx.beginPath();
    ctx.arc(sx + 6, wTopR - 9, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawCandles(ctx, cx, surfaceY, now, dt) {
    this.candles.forEach((c, idx) => {
      const x = cx + c.offsetX;
      const botY = surfaceY - 12;
      const topY = botY - c.height;

      // Candle holder gold ring
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.ellipse(x, botY, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Candle wax body (ivory & gold spiral)
      const cGrad = ctx.createLinearGradient(x - 5.5, 0, x + 5.5, 0);
      cGrad.addColorStop(0, "#ddb892");
      cGrad.addColorStop(0.45, "#fffdf8");
      cGrad.addColorStop(1, "#c99b6d");
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.roundRect
        ? ctx.roundRect(x - 5, topY, 10, c.height, 3)
        : ctx.rect(x - 5, topY, 10, c.height);
      ctx.fill();

      // Metallic gold ribbon twists
      ctx.strokeStyle = "#f4a261";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let sy = topY + 6; sy < botY - 5; sy += 10) {
        ctx.moveTo(x - 5, sy);
        ctx.lineTo(x + 5, sy + 5);
      }
      ctx.stroke();

      // Wick
      ctx.strokeStyle = "#24160e";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, topY - 6);
      ctx.stroke();

      if (c.lit) {
        const natFlicker =
          Math.sin(now * 15 + idx * 2.3) * 2.2 +
          Math.cos(now * 27 + idx) * 1.1;
        const windBend = this.windStrength * 18 + natFlicker;
        const flameHeight = Math.max(9, 25 - this.windStrength * 6);

        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        // Multi-layer luminous flame halo
        const fHalo = ctx.createRadialGradient(
          x + windBend * 0.35,
          topY - 13,
          1,
          x + windBend * 0.35,
          topY - 13,
          28
        );
        fHalo.addColorStop(0, "rgba(255, 235, 150, 0.92)");
        fHalo.addColorStop(0.45, "rgba(251, 133, 0, 0.42)");
        fHalo.addColorStop(1, "rgba(251, 133, 0, 0)");
        ctx.fillStyle = fHalo;
        ctx.beginPath();
        ctx.arc(x + windBend * 0.35, topY - 13, 28, 0, Math.PI * 2);
        ctx.fill();

        // Outer golden-orange flame teardrop
        ctx.fillStyle = "#ff9f1c";
        ctx.beginPath();
        ctx.moveTo(x, topY - 5);
        ctx.quadraticCurveTo(
          x - 8,
          topY - 14,
          x + windBend,
          topY - 6 - flameHeight
        );
        ctx.quadraticCurveTo(
          x + 8 + windBend * 0.55,
          topY - 14,
          x,
          topY - 5
        );
        ctx.fill();

        // Inner blue-white hot core
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(
          x + windBend * 0.22,
          topY - 11,
          3.2,
          5.5,
          windBend * 0.03,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.restore();
      } else if (c.emberGlow > 0) {
        // Glowing red-orange wick ember fading out naturally right after blowing!
        c.emberGlow = Math.max(0, c.emberGlow - dt * 0.35);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(255, 110, 20, ${c.emberGlow.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, topY - 6, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
  }

  _drawInteractiveKnife(ctx, cx, topTopY, standBaseY, now) {
    // Shimmering dotted slice target line down the cake
    const pulse = 0.45 + 0.45 * Math.sin(now * 4.5);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 218, 120, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(cx + 20, topTopY - 22);
    ctx.lineTo(cx + 28, standBaseY - 4);
    ctx.stroke();
    ctx.restore();

    // Knife position: either tracks pointer if hovering/dragging inside canvas,
    // or bobs gently above the slice guide inviting her to drag it!
    let kx = cx + 68;
    let ky = topTopY - 18 + Math.sin(now * 3.4) * 9 + this.sliceDepth * 115;

    if (this.pointerPos.active && this.isDraggingKnife) {
      kx = this.pointerPos.x + 28;
      ky = this.pointerPos.y;
    }

    // Draw Gleaming Golden & Silver Pastry Knife!
    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(-0.28);

    // Metallic tapered blade pointing left into the cake
    const bladeGrad = ctx.createLinearGradient(-95, -8, 0, 12);
    bladeGrad.addColorStop(0, "#ffffff");
    bladeGrad.addColorStop(0.45, "#e9ecef");
    bladeGrad.addColorStop(0.75, "#adb5bd");
    bladeGrad.addColorStop(1, "#fff3b0");
    ctx.fillStyle = bladeGrad;

    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(-92, 0);
    ctx.quadraticCurveTo(-68, 15, 0, 10);
    ctx.closePath();
    ctx.fill();

    // Gold bolster & luxury pearl-gold handle
    ctx.fillStyle = "#ffb703";
    ctx.fillRect(0, -8, 8, 20);

    const handleGrad = ctx.createLinearGradient(8, -7, 56, 11);
    handleGrad.addColorStop(0, "#7f4f24");
    handleGrad.addColorStop(0.5, "#ffd166");
    handleGrad.addColorStop(1, "#9c6644");
    ctx.fillStyle = handleGrad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(8, -6, 48, 16, 7) : ctx.rect(8, -6, 48, 16);
    ctx.fill();

    ctx.restore();
  }

  _drawParticles(ctx, dt) {
    // Rising curling candle smoke
    for (const c of this.candles) {
      for (let i = c.smoke.length - 1; i >= 0; i--) {
        const sm = c.smoke[i];
        sm.life -= dt;
        if (sm.life <= 0) {
          c.smoke.splice(i, 1);
          continue;
        }
        sm.x += (sm.vx + Math.sin(sm.life * 5 + sm.phase) * 18) * dt;
        sm.y += sm.vy * dt;
        sm.size += dt * 7.5;
        const alpha = (sm.life / sm.maxLife) * 0.34;
        ctx.fillStyle = `rgba(235, 228, 248, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, sm.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Golden sparks
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      const px = sp.x;
      const py = sp.y;
      sp.vy += 190 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      const lr = sp.life / sp.maxLife;
      ctx.strokeStyle = `rgba(255, 210, 90, ${lr.toFixed(3)})`;
      ctx.lineWidth = sp.size;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(sp.x, sp.y);
      ctx.stroke();
    }
    ctx.restore();

    // Confetti
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const cf = this.confetti[i];
      cf.life -= dt;
      if (cf.life <= 0) {
        this.confetti.splice(i, 1);
        continue;
      }
      cf.vy += 245 * dt;
      cf.vx *= 0.99;
      cf.x += cf.vx * dt;
      cf.y += cf.vy * dt;
      cf.rot += cf.vrot * dt;

      ctx.save();
      ctx.translate(cf.x, cf.y);
      ctx.rotate(cf.rot);
      ctx.globalAlpha = Math.min(1, cf.life);
      ctx.fillStyle = cf.color;
      ctx.fillRect(-cf.w * 0.5, -cf.h * 0.5, cf.w, cf.h);
      ctx.restore();
    }
  }

  _loop() {
    const step = (nowMs) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastTime) / 1000));
      this.lastTime = nowMs;
      const now = nowMs * 0.001;

      this._pollMicBreath(dt);
      this.windStrength = Math.max(0, this.windStrength - dt * 2.2);

      if (this.state === "cut_complete" && this.cutSeparateAnim < 1) {
        this.cutSeparateAnim = Math.min(1, this.cutSeparateAnim + dt * 1.85);
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);

      this._drawScene(ctx, now, dt);
      this._drawParticles(ctx, dt);

      ctx.restore();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

window.InteractiveBirthdayCake = InteractiveBirthdayCake;
