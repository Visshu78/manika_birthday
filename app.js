// ============================================================================
// ✨ APP CONTROLLER: PORTAL + CAKE CEREMONY + HAPPY BIRTHDAY SONGS
// ============================================================================

document.addEventListener("DOMContentLoaded", () => {
  const cfg = window.BIRTHDAY_CONFIG || {};
  const music = new window.BirthdayMusicPlayer(cfg.customSongs || []);

  // Elements
  const introOverlay = document.getElementById("intro-overlay");
  const introLinesEl = document.getElementById("intro-lines");
  const openPortalBtn = document.getElementById("open-portal-btn");
  const topBar = document.getElementById("top-bar");
  const replayBtn = document.getElementById("replay-btn");

  const musicToggleBtn = document.getElementById("music-toggle-btn");
  const musicPlayIcon = document.getElementById("music-play-icon");
  const musicTrackLabel = document.getElementById("music-track-label");
  const musicNextBtn = document.getElementById("music-next-btn");
  const soundMuteBtn = document.getElementById("sound-mute-btn");
  const soundIcon = document.getElementById("sound-icon");
  const songSelectorRow = document.getElementById("song-selector-row");

  const orbitSigilsEl = document.getElementById("orbit-sigils");
  const sigilDockEl = document.getElementById("sigil-dock");
  const sparkHintEl = document.getElementById("spark-hint");
  const heroGreetingEl = document.getElementById("hero-greeting");
  const headlineEl = document.getElementById("birthday-headline");
  const subHeadlineEl = document.getElementById("birthday-subheadline");
  const interactiveDeckEl = document.getElementById("interactive-deck");

  // Cake ceremony elements
  const stepPillBlow = document.getElementById("step-pill-blow");
  const stepPillCut = document.getElementById("step-pill-cut");
  const cakeTitleEl = document.getElementById("cake-title");
  const cakeInstructionEl = document.getElementById("cake-instruction");
  const meterWrap = document.getElementById("meter-wrap");
  const meterLabel = document.getElementById("meter-label");
  const meterPct = document.getElementById("meter-pct");
  const meterFill = document.getElementById("meter-fill");
  const micBlowBtn = document.getElementById("mic-blow-btn");
  const fallbackBlowBtn = document.getElementById("fallback-blow-btn");
  const autoSliceBtn = document.getElementById("auto-slice-btn");
  const relightBtn = document.getElementById("relight-btn");
  const cakeStatusMsg = document.getElementById("cake-status-msg");

  // Bad vibes elements
  const vibeChipsEl = document.getElementById("vibe-chips");
  const customVibeForm = document.getElementById("custom-vibe-form");
  const customVibeInput = document.getElementById("custom-vibe-input");
  const vibeFeedbackEl = document.getElementById("vibe-feedback");
  const vibeFeedbackText = document.getElementById("vibe-feedback-text");
  const vibeCounterEl = document.getElementById("vibe-counter");

  // Letter elements
  const envelopeClosedEl = document.getElementById("envelope-closed");
  const openLetterBtn = document.getElementById("open-letter-btn");
  const letterOpenEl = document.getElementById("letter-open");
  const letterGreetingEl = document.getElementById("letter-greeting");
  const letterBodyEl = document.getElementById("letter-body");
  const letterSignoffEl = document.getElementById("letter-signoff");
  const letterSenderEl = document.getElementById("letter-sender");

  // Modal elements
  const modalEl = document.getElementById("sigil-modal");
  const modalBackdrop = document.getElementById("sigil-modal-backdrop");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const modalIconEl = document.getElementById("modal-icon");
  const modalTitleEl = document.getElementById("modal-title");
  const modalBodyEl = document.getElementById("modal-body");
  const modalSparkBtn = document.getElementById("modal-spark-btn");

  let burnedCount = 0;

  // 1. Populate Intro Lines
  (cfg.introLines || []).forEach((line, i) => {
    const p = document.createElement("p");
    p.className = "intro-line";
    p.style.animationDelay = `${0.2 + i * 0.65}s`;
    p.textContent = line;
    introLinesEl.appendChild(p);
  });

  // 2. Populate Headline & Letter
  const namePart = cfg.friendName ? `, ${cfg.friendName}` : "";
  headlineEl.textContent = `${cfg.headlinePrefix || "Happy Birthday"}${namePart} ✨`;
  subHeadlineEl.textContent = cfg.subHeadline || "";

  if (cfg.letter) {
    letterGreetingEl.textContent = cfg.friendName
      ? `Hey ${cfg.friendName},`
      : cfg.letter.greeting;
    (cfg.letter.paragraphs || []).forEach((para) => {
      const p = document.createElement("p");
      p.textContent = para;
      letterBodyEl.appendChild(p);
    });
    letterSignoffEl.textContent = cfg.letter.signOff || "";
    letterSenderEl.textContent = cfg.senderName || "";
  }

  // 3. Build Song Switcher Pills & Wire Top Music Dock
  const songPillButtons = [];
  const syncMusicUI = (track, playing) => {
    musicPlayIcon.textContent = playing ? "⏸️" : "▶️";
    musicTrackLabel.textContent = track ? track.title : "Birthday Music";
    songPillButtons.forEach((btn, idx) => {
      btn.classList.toggle("active", playing && idx === music.currentTrackIndex);
    });
  };
  music.onTrackChange = syncMusicUI;

  music.tracks.forEach((t, idx) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "song-pill-btn";
    pill.textContent = t.title;
    pill.addEventListener("click", () => {
      music.playSong(idx);
    });
    songPillButtons.push(pill);
    songSelectorRow.appendChild(pill);
  });

  musicToggleBtn.addEventListener("click", () => {
    music.togglePlayPause();
  });

  musicNextBtn.addEventListener("click", () => {
    music.nextTrack();
  });

  soundMuteBtn.addEventListener("click", () => {
    const unmuted = music.toggleMute();
    soundIcon.textContent = unmuted ? "🔊" : "🔇";
  });

  // 4. Initialize Circular Doctor Strange Portal Engine
  let cakeInstance = null;

  const portal = new window.SlingRingPortal(
    document.getElementById("portal-canvas"),
    document.getElementById("ambient-canvas"),
    {
      imageSrc: "assets/her.jpg",
      onPortalOpened: () => {
        orbitSigilsEl.classList.remove("hidden");
        sigilDockEl.classList.remove("hidden");
        sparkHintEl.classList.remove("hidden");
        heroGreetingEl.classList.remove("hidden");
        interactiveDeckEl.classList.remove("hidden");

        // Ensure cake canvas measures its newly visible dimensions cleanly!
        window.dispatchEvent(new Event("resize"));

        // Start the warm Happy Birthday song automatically as her portal opens!
        if (!music.isPlaying) {
          music.playSong(0);
        }
      },
      onImpact: () => {
        burnedCount += 1;
        music.playSparkChime(true);
        const replies = cfg.incinerationReplies || [
          "Incinerated into golden sparks ✨"
        ];
        const msg = replies[(burnedCount - 1) % replies.length];
        vibeFeedbackText.textContent = msg;
        vibeCounterEl.textContent = `🔥 ${burnedCount} bad ${
          burnedCount === 1 ? "vibe" : "vibes"
        } turned into stardust today`;
        vibeFeedbackEl.classList.remove("hidden");
      }
    }
  );

  // 5. Initialize Strict Step-by-Step Birthday Cake Ceremony:
  //    Step 1: Enable Mic -> Detect Her Blowing Breath -> Extinguish Candles
  //    Step 2: Only AFTER blowing is detected -> Prompt Her to Drag Golden Knife & Cut Cake!
  cakeInstance = new window.InteractiveBirthdayCake(
    document.getElementById("cake-canvas"),
    {
      onMicStatusChange: (status) => {
        if (status === "requesting") {
          micBlowBtn.textContent = "🎙️ Opening Microphone...";
        } else if (status === "listening") {
          // Gently duck background music while listening so speakers don't interfere
          music.setDucking(true);
          micBlowBtn.classList.add("hidden");
          fallbackBlowBtn.classList.add("hidden");
          meterWrap.classList.remove("hidden");
          meterLabel.textContent = "🎙️ Mic Live! Now blow steadily toward your screen 💨";
          meterPct.textContent = "0%";
          meterFill.style.width = "0%";
          cakeInstructionEl.innerHTML =
            "Close your eyes, make your birthday wish, and <strong>blow into your microphone</strong> until the flames go out!";
        } else if (status === "denied" || status === "unsupported") {
          music.setDucking(false);
          micBlowBtn.textContent = "🎙️ Retry Microphone Permission";
          fallbackBlowBtn.classList.remove("hidden");
          cakeStatusMsg.textContent =
            "Microphone access was blocked by the browser — allow mic access above or use the backup blow link!";
          cakeStatusMsg.classList.remove("hidden");
        }
      },
      onBlowProgress: (progress, activelyBlowing) => {
        if (cakeInstance.state !== "listening_blow") return;
        const pct = Math.round(progress * 100);
        meterFill.style.width = `${pct}%`;
        meterPct.textContent = `${pct}%`;
        if (activelyBlowing) {
          meterLabel.textContent =
            pct > 55
              ? "💨 Keep blowing! Almost out!!"
              : "💨 Whoosh! Keep blowing into the mic!";
        } else {
          meterLabel.textContent = "🎙️ Listening... Blow toward your mic 💨";
        }
      },
      onCandlesBlown: () => {
        // Swell Happy Birthday music back to full celebration volume!
        music.setDucking(false);
        music.playSparkChime(true);
        if (!music.isPlaying) {
          music.playSong(0);
        }

        // Advance UI strictly from Step 1 -> Step 2 (Cut the Cake!)
        stepPillBlow.classList.remove("active");
        stepPillBlow.classList.add("done");
        stepPillBlow.textContent = "✓ Candles Blown!";
        stepPillCut.classList.add("active");

        micBlowBtn.classList.add("hidden");
        fallbackBlowBtn.classList.add("hidden");

        // Repurpose meter into Knife Slice Meter!
        meterWrap.classList.remove("hidden");
        meterLabel.textContent = "🔪 Drag the golden knife down through the cake!";
        meterPct.textContent = "0%";
        meterFill.style.width = "0%";

        autoSliceBtn.classList.remove("hidden");

        cakeTitleEl.textContent = "Woohoo!! Wish Locked In — Now Cut the Cake! 🔪🎂";
        cakeInstructionEl.innerHTML =
          "✨ Grab the <strong>golden pastry knife</strong> on the cake and <strong>drag / swipe downward</strong> right through both tiers to cut your birthday slice!";
        cakeStatusMsg.textContent =
          "🕯️ Amazing blow!! All 3 candles are out — time to cut the cake!";
        cakeStatusMsg.classList.remove("hidden");
      },
      onSliceProgress: (depth) => {
        if (cakeInstance.state !== "ready_to_cut") return;
        const pct = Math.round(depth * 100);
        meterFill.style.width = `${pct}%`;
        meterPct.textContent = `${pct}%`;
        if (pct > 15) {
          meterLabel.textContent = "🔪 Slicing through the frosting... keep dragging down!";
        }
      },
      onCakeCut: () => {
        music.setDucking(false);
        music.playPortalIgnition();
        if (!music.isPlaying) {
          music.playSong(0);
        }
        portal.triggerWishSupernova();

        stepPillCut.classList.remove("active");
        stepPillCut.classList.add("done");
        stepPillCut.textContent = "✓ Cake Sliced! 🍰";

        meterWrap.classList.add("hidden");
        autoSliceBtn.classList.add("hidden");
        relightBtn.classList.remove("hidden");

        cakeTitleEl.textContent = "Happy Birthday!! First Slice Is All Yours 🍰✨";
        cakeInstructionEl.innerHTML =
          "Look up — golden sky lanterns &amp; Doctor Strange portal sparks are lighting up the whole sky for you!";
        cakeStatusMsg.textContent =
          "🍰 Fresh 5-layer strawberry & chocolate ganache slice served — and your sealed birthday note below just unlocked!";
        cakeStatusMsg.classList.remove("hidden");

        // Auto-unlock the sealed birthday note!
        envelopeClosedEl.classList.add("hidden");
        letterOpenEl.classList.remove("hidden");
      }
    }
  );

  micBlowBtn.addEventListener("click", () => {
    cakeInstance.startMicBlowDetection();
  });

  fallbackBlowBtn.addEventListener("click", () => {
    cakeInstance.extinguishCandles();
  });

  autoSliceBtn.addEventListener("click", () => {
    cakeInstance.completeCakeCut();
  });

  relightBtn.addEventListener("click", () => {
    cakeInstance.resetCeremony();
    stepPillBlow.className = "step-pill active";
    stepPillBlow.textContent = "1. Blow Candles 🎙️🕯️";
    stepPillCut.className = "step-pill";
    stepPillCut.textContent = "2. Cut the Cake 🔪🎂";

    relightBtn.classList.add("hidden");
    autoSliceBtn.classList.add("hidden");
    fallbackBlowBtn.classList.add("hidden");
    meterWrap.classList.add("hidden");
    micBlowBtn.classList.remove("hidden");
    micBlowBtn.textContent = "🎙️ Tap to Enable Mic & Blow Candles";

    cakeTitleEl.textContent = "Make a Wish & Blow Out the Candles 🕯️";
    cakeInstructionEl.innerHTML =
      "Turn on your microphone and <strong>blow gently toward your screen</strong> — when your blowing breath puts out the flames, you’ll unlock the golden knife to cut your cake!";
    cakeStatusMsg.classList.add("hidden");
  });

  // 6. Populate Floating Sigils (Desktop Orbit + Mobile Dock)
  const openSigilModal = (sigil, btnA, btnB) => {
    modalIconEl.textContent = sigil.icon;
    modalTitleEl.textContent = sigil.title;
    modalBodyEl.textContent = sigil.body;
    modalEl.classList.remove("hidden");
    if (btnA) btnA.classList.add("visited");
    if (btnB) btnB.classList.add("visited");
    portal.burstAt(portal.cx, portal.cy, 75);
    music.playSparkChime(false);
  };

  (cfg.sigils || []).slice(0, 4).forEach((sigil, idx) => {
    const orbitBtn = document.createElement("button");
    orbitBtn.type = "button";
    orbitBtn.className = `orbit-sigil-btn pos-${idx}`;
    orbitBtn.innerHTML = `<span>${sigil.icon}</span><span>${sigil.shortLabel}</span>`;

    const dockBtn = document.createElement("button");
    dockBtn.type = "button";
    dockBtn.className = "dock-sigil-btn";
    dockBtn.innerHTML = `<span>${sigil.icon}</span><span>${sigil.shortLabel}</span>`;

    orbitBtn.addEventListener("click", () =>
      openSigilModal(sigil, orbitBtn, dockBtn)
    );
    dockBtn.addEventListener("click", () =>
      openSigilModal(sigil, orbitBtn, dockBtn)
    );

    orbitSigilsEl.appendChild(orbitBtn);
    sigilDockEl.appendChild(dockBtn);
  });

  const closeModal = () => modalEl.classList.add("hidden");
  modalCloseBtn.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", closeModal);
  modalSparkBtn.addEventListener("click", () => {
    portal.burstAt(portal.cx, portal.cy, 95);
    music.playSparkChime(true);
    closeModal();
  });

  // 7. Open Portal Trigger & Replay
  openPortalBtn.addEventListener("click", () => {
    introOverlay.classList.add("fade-out");
    topBar.classList.remove("hidden");
    music.playPortalIgnition();
    portal.startPortal();
  });

  replayBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    music.playPortalIgnition();
    portal.replayPortal();
  });

  // 8. Bad Vibes Incinerator
  const triggerBurn = (label) => {
    const portalRect = document
      .getElementById("portal-stage")
      .getBoundingClientRect();
    if (portalRect.bottom < 140) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    portal.launchBadVibeOrb(label);
  };

  (cfg.badVibesPresets || []).forEach((preset) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "vibe-chip";
    chip.textContent = preset;
    chip.addEventListener("click", () => {
      chip.classList.add("burned");
      triggerBurn(preset);
    });
    vibeChipsEl.appendChild(chip);
  });

  customVibeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = customVibeInput.value.trim();
    if (!val) return;
    customVibeInput.value = "";
    triggerBurn(val);
  });

  // 9. Open Personal Letter Directly
  openLetterBtn.addEventListener("click", () => {
    envelopeClosedEl.classList.add("hidden");
    letterOpenEl.classList.remove("hidden");
    music.playSparkChime(true);
    portal.burstAt(portal.cx, portal.cy, 85);
  });
});
