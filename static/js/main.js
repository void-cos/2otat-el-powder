(() => {
  "use strict";

  document.body.classList.add("is-ready");

  /* ------------------------------------------------------------------
     Heart spill from envelope opening
  ------------------------------------------------------------------ */
  function spawnSpillHearts(container, options = {}) {
    if (!container) return;

    // Clear old particles so repeat clicks never pile up
    container.querySelectorAll(".spill-heart").forEach((el) => el.remove());

    const rect = container.getBoundingClientRect();
    const width = rect.width || 600;
    const height = rect.height || 400;

    // Origin: center of the envelope opening
    const originX = width * 0.5;
    const originY = height * 0.43;

    const count = options.count ?? 16;
    const heartSymbols = ["♥", "♡", "❤", "💗"];
    const sparkleSymbols = ["✦", "✧"];
    const colors = ["#C9959B", "#D9B9B5", "#E8C8B8", "#C97B84", "#9B7D8C"];

    for (let i = 0; i < count; i += 1) {
      const isSparkle = i >= count - 3;
      const el = document.createElement("span");
      el.className = "spill-heart";

      const symbols = isSparkle ? sparkleSymbols : heartSymbols;
      el.textContent = symbols[i % symbols.length];
      el.style.color = colors[i % colors.length];

      // Start inside the envelope mouth
      const startX = originX + (Math.random() - 0.5) * width * 0.16;
      const startY = originY + (Math.random() - 0.5) * height * 0.06;

      // 3-stage curved path: rise out -> arc sideways -> drift down
      const dx1 = (Math.random() - 0.5) * width * 0.34;
      const rise = 55 + Math.random() * 85;
      const dx2 = dx1 + (Math.random() - 0.5) * width * 0.28;
      const dx3 = dx2 + (Math.random() - 0.5) * width * 0.24;

      const mid2Y = -rise * 0.15 + 22 + Math.random() * 30;
      const endY = height * (0.36 + Math.random() * 0.34);

      const size = isSparkle
        ? 0.72 + Math.random() * 0.35
        : 0.95 + Math.random() * 0.6;

      const dur = 2.15 + Math.random() * 0.95;
      const delay = Math.random() * 0.35;

      el.style.fontSize = `${size.toFixed(2)}rem`;
      el.style.setProperty("--start-x", `${startX.toFixed(1)}px`);
      el.style.setProperty("--start-y", `${startY.toFixed(1)}px`);
      el.style.setProperty("--mid-x", `${dx1.toFixed(1)}px`);
      el.style.setProperty("--mid-y", `${(-rise).toFixed(1)}px`);
      el.style.setProperty("--mid2-x", `${dx2.toFixed(1)}px`);
      el.style.setProperty("--mid2-y", `${mid2Y.toFixed(1)}px`);
      el.style.setProperty("--end-x", `${dx3.toFixed(1)}px`);
      el.style.setProperty("--end-y", `${endY.toFixed(1)}px`);
      el.style.setProperty("--rot-mid", `${((Math.random() - 0.5) * 26).toFixed(1)}deg`);
      el.style.setProperty("--rot-mid2", `${((Math.random() - 0.5) * 40).toFixed(1)}deg`);
      el.style.setProperty("--rot-end", `${((Math.random() - 0.5) * 50).toFixed(1)}deg`);
      el.style.setProperty("--dur", `${dur.toFixed(2)}s`);
      el.style.setProperty("--delay", `${delay.toFixed(2)}s`);

      container.appendChild(el);

      window.setTimeout(() => {
        el.remove();
      }, (dur + delay + 0.4) * 1000);
    }
  }

  /* ------------------------------------------------------------------
     Persistent music player (initialized ONCE)
  ------------------------------------------------------------------ */
  const audio = document.getElementById("audio");
  const musicPlayer = document.getElementById("music-player");
  const playPauseBtn = document.getElementById("play-pause");
  const musicPrompt = document.getElementById("music-prompt");
  const promptPlayBtn = document.getElementById("prompt-play-btn");
  const miniProgressFill = document.getElementById("mini-progress-fill");
  const trackArtist = document.getElementById("track-artist");

  const PAUSED_KEY = "ola_user_paused_music";
  let userManuallyPaused = sessionStorage.getItem(PAUSED_KEY) === "1";
  let autoplayAttempted = false;
  let autoplayBlocked = false;

  function setPlayingUI(isPlaying) {
    if (musicPlayer) musicPlayer.classList.toggle("is-playing", isPlaying);
    if (playPauseBtn) {
      playPauseBtn.textContent = isPlaying ? "❚❚" : "▶";
      playPauseBtn.setAttribute("aria-label", isPlaying ? "Pause song" : "Play song");
    }
  }

  function showPrompt() {
    if (!musicPrompt || userManuallyPaused || !audio || !audio.paused) return;
    musicPrompt.hidden = false;
  }

  function hidePrompt() {
    if (musicPrompt) musicPrompt.hidden = true;
  }

  async function tryPlayMusic(fromUserGesture = false) {
    if (!audio) return;
    if (fromUserGesture) {
      userManuallyPaused = false;
      sessionStorage.removeItem(PAUSED_KEY);
    }
    try {
      await audio.play();
      autoplayBlocked = false;
      hidePrompt();
      setPlayingUI(true);
    } catch (error) {
      setPlayingUI(false);
      if (!fromUserGesture) {
        autoplayBlocked = true;
        showPrompt();
      }
    }
  }

  function attemptInitialAutoplay() {
    if (!audio || userManuallyPaused || autoplayAttempted) return;
    autoplayAttempted = true;
    tryPlayMusic(false);
  }

  if (audio) {
    audio.addEventListener("loadedmetadata", () => {
      if (trackArtist && !trackArtist.textContent.trim()) {
        trackArtist.textContent = "Beach Weather";
      }
    });

    audio.addEventListener("canplay", () => {
      if (!autoplayAttempted) {
        attemptInitialAutoplay();
      } else if (autoplayBlocked && !userManuallyPaused && audio.paused) {
        showPrompt();
      }
    });

    audio.addEventListener("timeupdate", () => {
      if (miniProgressFill && Number.isFinite(audio.duration) && audio.duration > 0) {
        const pct = Math.min(100, (audio.currentTime / audio.duration) * 100);
        miniProgressFill.style.width = `${pct}%`;
      }
    });

    audio.addEventListener("play", () => {
      hidePrompt();
      setPlayingUI(true);
    });

    audio.addEventListener("pause", () => {
      setPlayingUI(false);
    });

    audio.addEventListener("ended", () => {
      setPlayingUI(false);
      if (miniProgressFill) miniProgressFill.style.width = "0%";
    });

    audio.addEventListener("error", () => {
      setPlayingUI(false);
      if (trackArtist) trackArtist.textContent = "Add static/music/song.mp3";
    });

    attemptInitialAutoplay();
  }

  if (playPauseBtn && audio) {
    playPauseBtn.addEventListener("click", async () => {
      if (audio.paused) {
        await tryPlayMusic(true);
      } else {
        userManuallyPaused = true;
        sessionStorage.setItem(PAUSED_KEY, "1");
        audio.pause();
        hidePrompt();
      }
    });
  }

  if (promptPlayBtn && audio) {
    promptPlayBtn.addEventListener("click", async () => {
      await tryPlayMusic(true);
    });
  }

  /* ------------------------------------------------------------------
     Page content (runs on load + after AJAX login/logout)
  ------------------------------------------------------------------ */
  let pageCleanup = [];
  let celebrationToast = null;
  let celebrationText = null;
  let toastTimer = null;

  function clearPageListeners() {
    pageCleanup.forEach((fn) => {
      try { fn(); } catch (_) {}
    });
    pageCleanup = [];
  }

  function initPageContent() {
    clearPageListeners();

    /* ----- Banner image (also after AJAX swap) ----- */
    const bannerEl = document.querySelector(".cinematic-banner");
    if (bannerEl && bannerEl.dataset.bannerUrl) {
      bannerEl.style.backgroundImage = `url("${bannerEl.dataset.bannerUrl}")`;
    }

    /* ----- AJAX login ----- */
    const loginForm = document.getElementById("login-form");
    if (loginForm) {
      const onSubmit = async (event) => {
        event.preventDefault();
        const formData = new FormData(loginForm);
        try {
          const response = await fetch(loginForm.action, {
            method: "POST",
            body: formData,
            headers: { "X-Requested-With": "fetch" },
          });
          const data = await response.json();
          if (data && data.html) swapPageHtml(data.html);
        } catch (error) {
          loginForm.submit();
        }
      };
      loginForm.addEventListener("submit", onSubmit);
      pageCleanup.push(() => loginForm.removeEventListener("submit", onSubmit));
    }

    /* ----- AJAX logout ----- */
    const logoutForm = document.getElementById("logout-form");
    if (logoutForm) {
      const onSubmit = async (event) => {
        event.preventDefault();
        try {
          const response = await fetch(logoutForm.action, {
            method: "POST",
            headers: { "X-Requested-With": "fetch" },
          });
          const data = await response.json();
          if (data && data.html) swapPageHtml(data.html);
        } catch (error) {
          logoutForm.submit();
        }
      };
      logoutForm.addEventListener("submit", onSubmit);
      pageCleanup.push(() => logoutForm.removeEventListener("submit", onSubmit));
    }

    /* ----- Envelope + spill hearts ----- */
    const envelope = document.getElementById("envelope");
    const letter = document.getElementById("letter-paper");
    const closeLetterButton = document.getElementById("letter-close");
    const envelopeHearts = document.getElementById("envelope-hearts");

    let openTimer = null;
    let letterTimer = null;

    function openLetter() {
      if (!envelope || !letter) return;
      if (envelope.classList.contains("is-open")) return;

      if (openTimer) window.clearTimeout(openTimer);
      if (letterTimer) window.clearTimeout(letterTimer);

      envelope.classList.add("is-open");
      envelope.setAttribute("aria-expanded", "true");

      // Flap starts lifting -> spill hearts from opening
      openTimer = window.setTimeout(() => {
        spawnSpillHearts(envelopeHearts);
      }, 170);

      // Letter slides out after hearts begin emerging
      letterTimer = window.setTimeout(() => {
        letter.classList.add("is-open");
        letter.setAttribute("aria-hidden", "false");
      }, 540);
    }

    function closeLetter() {
      if (!envelope || !letter) return;

      if (openTimer) window.clearTimeout(openTimer);
      if (letterTimer) window.clearTimeout(letterTimer);

      envelope.classList.remove("is-open");
      envelope.setAttribute("aria-expanded", "false");
      letter.classList.remove("is-open");
      letter.setAttribute("aria-hidden", "true");
    }

    if (envelope) {
      const onEnvClick = () => {
        if (!envelope.classList.contains("is-open")) openLetter();
      };
      envelope.addEventListener("click", onEnvClick);
      pageCleanup.push(() => envelope.removeEventListener("click", onEnvClick));
    }

    if (closeLetterButton) {
      closeLetterButton.addEventListener("click", closeLetter);
      pageCleanup.push(() => closeLetterButton.removeEventListener("click", closeLetter));
    }

    const onDocClick = (event) => {
      if (!letter || !letter.classList.contains("is-open")) return;
      if (letter.contains(event.target)) return;
      if (envelope && envelope.contains(event.target)) return;
      closeLetter();
    };

    const onKeyDown = (event) => {
      if (event.key === "Escape") closeLetter();
    };

    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    pageCleanup.push(() => document.removeEventListener("click", onDocClick));
    pageCleanup.push(() => document.removeEventListener("keydown", onKeyDown));

    /* ----- Shared group photos data ----- */
    let sharedGroupPhotos = [];
    const groupDataScript = document.getElementById("group-photos-data");
    if (groupDataScript) {
      try {
        sharedGroupPhotos = JSON.parse(groupDataScript.textContent || "[]");
      } catch (error) {
        sharedGroupPhotos = [];
      }
    }

    /* ----- Group photo card ----- */
    const groupCard = document.getElementById("group-card");
    if (groupCard) {
      const photos = sharedGroupPhotos;
      const placeholder = document.getElementById("group-placeholder");
      const image = document.getElementById("group-image");
      const controls = document.getElementById("group-controls");
      const status = document.getElementById("group-status");
      const nextButton = document.getElementById("next-photo");

      let currentIndex = -1;
      let revealed = false;

      function updateStatus() {
        if (!status || !nextButton) return;
        status.textContent = `${currentIndex + 1} / ${photos.length}`;
        if (currentIndex >= photos.length - 1) {
          nextButton.disabled = true;
          nextButton.textContent = "End of collection ♡";
        } else {
          nextButton.disabled = false;
          nextButton.textContent = "Next Photo →";
        }
      }

      function revealGroupPhoto() {
        if (revealed) return;
        revealed = true;

        if (!photos.length) {
          if (placeholder) {
            placeholder.innerHTML = "<p>Add group photographs to static/images/group</p>";
          }
          return;
        }

        currentIndex = 0;
        groupCard.classList.add("revealed");
        if (placeholder) placeholder.style.pointerEvents = "none";
        if (image) {
          image.hidden = false;
          image.src = photos[currentIndex];
        }
        if (controls) controls.hidden = false;
        updateStatus();
      }

      if (placeholder) {
        placeholder.addEventListener("click", revealGroupPhoto);
        pageCleanup.push(() => placeholder.removeEventListener("click", revealGroupPhoto));
      }

      if (nextButton && image) {
        const onNext = () => {
          if (currentIndex >= photos.length - 1) return;
          currentIndex += 1;
          image.classList.add("is-switching");

          window.setTimeout(() => {
            const finishTransition = () => image.classList.remove("is-switching");
            image.onload = finishTransition;
            image.onerror = finishTransition;
            image.src = photos[currentIndex];
            window.setTimeout(finishTransition, 400);
            updateStatus();
          }, 180);
        };
        nextButton.addEventListener("click", onNext);
        pageCleanup.push(() => nextButton.removeEventListener("click", onNext));
      }
    }

    /* ----- The Secret Corner ----- */
    const secretForm = document.getElementById("secret-form");
    const secretInput = document.getElementById("secret-input");
    const secretCount = document.getElementById("secret-count");
    const secretMessage = document.getElementById("secret-message");
    const secretsList = document.getElementById("secrets-list");
    celebrationToast = document.getElementById("celebration-toast");
    celebrationText = document.getElementById("celebration-text");

    function updateSecretCount(count) {
      if (secretCount) secretCount.textContent = `${count} saved ♡`;
    }

    function showEmptyPlaceholderIfNeeded() {
      if (!secretsList) return;
      if (secretsList.querySelector(".secret-note")) return;
      if (document.getElementById("secrets-empty")) return;

      const empty = document.createElement("p");
      empty.className = "secrets-empty";
      empty.id = "secrets-empty";
      empty.textContent = "No secrets saved yet. Write your first one ♡";
      secretsList.appendChild(empty);
    }

    function buildSecretNote(secret) {
      const article = document.createElement("article");
      article.className = "secret-note";
      article.dataset.id = String(secret.id);

      const pin = document.createElement("span");
      pin.className = "note-pin";
      pin.setAttribute("aria-hidden", "true");
      pin.textContent = "♡";

      const text = document.createElement("p");
      text.className = "secret-text";
      text.textContent = secret.content;

      const footer = document.createElement("div");
      footer.className = "secret-note-footer";

      const date = document.createElement("span");
      date.className = "secret-date";
      date.textContent = secret.created_at || "";

      const del = document.createElement("button");
      del.type = "button";
      del.className = "secret-delete";
      del.dataset.id = String(secret.id);
      del.setAttribute("aria-label", "Delete secret");
      del.textContent = "×";

      footer.append(date, del);
      article.append(pin, text, footer);
      return article;
    }

    function showCelebration(payload) {
      if (!payload || !payload.message) return;
      if (celebrationToast && celebrationText) {
        celebrationText.textContent = payload.message;
        celebrationToast.hidden = false;
        if (toastTimer) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => {
          celebrationToast.hidden = true;
        }, 4500);
      }
    }

    if (secretForm && secretInput && secretsList) {
      const onSecretSubmit = async (event) => {
        event.preventDefault();
        const content = secretInput.value.trim();
        if (!content) return;

        if (secretMessage) secretMessage.textContent = "Saving... ♡";

        try {
          const response = await fetch("/secrets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content }),
          });
          const data = await response.json();

          if (!response.ok || !data.ok) {
            if (secretMessage) {
              secretMessage.textContent = data.error || "Could not save that secret.";
            }
            return;
          }

          const empty = document.getElementById("secrets-empty");
          if (empty) empty.remove();

          const note = buildSecretNote(data.secret);
          secretsList.prepend(note);
          secretInput.value = "";
          updateSecretCount(data.count);

          if (secretMessage) secretMessage.textContent = "Saved to your private journal ♥";
          if (data.celebration) showCelebration(data.celebration);
        } catch (error) {
          if (secretMessage) {
            secretMessage.textContent = "Something went wrong while saving.";
          }
        }
      };

      secretForm.addEventListener("submit", onSecretSubmit);
      pageCleanup.push(() => secretForm.removeEventListener("submit", onSecretSubmit));

      const onDeleteClick = async (event) => {
        const target = event.target.closest(".secret-delete");
        if (!target) return;
        const id = target.dataset.id;
        if (!id) return;

        try {
          const response = await fetch(`/secrets/${id}/delete`, { method: "POST" });
          const data = await response.json();
          if (!response.ok || !data.ok) return;

          const note = secretsList.querySelector(`.secret-note[data-id="${id}"]`);
          if (note) note.remove();

          updateSecretCount(data.count);
          showEmptyPlaceholderIfNeeded();
          if (secretMessage) secretMessage.textContent = "Secret removed.";
        } catch (error) {
          if (secretMessage) secretMessage.textContent = "Could not delete that secret.";
        }
      };

      secretsList.addEventListener("click", onDeleteClick);
      pageCleanup.push(() => secretsList.removeEventListener("click", onDeleteClick));
    }

    /* ----- Fortune of the day ----- */
    const fortuneBtn = document.getElementById("fortune-btn");
    const fortuneText = document.getElementById("fortune-text");
    let fortunes = [];

    const fortunesScript = document.getElementById("fortunes-data");
    if (fortunesScript) {
      try {
        fortunes = JSON.parse(fortunesScript.textContent || "[]");
      } catch (error) {
        fortunes = [];
      }
    }

    let lastFortuneIndex = -1;

    if (fortuneBtn && fortuneText && fortunes.length) {
      const onFortune = () => {
        let index = Math.floor(Math.random() * fortunes.length);
        if (fortunes.length > 1 && index === lastFortuneIndex) {
          index = (index + 1) % fortunes.length;
        }
        lastFortuneIndex = index;

        fortuneText.classList.add("is-changing");
        window.setTimeout(() => {
          fortuneText.textContent = fortunes[index];
          fortuneText.classList.remove("is-changing");
        }, 180);
      };

      fortuneBtn.addEventListener("click", onFortune);
      pageCleanup.push(() => fortuneBtn.removeEventListener("click", onFortune));
    }

    /* ----- Random memory ----- */
    const randomMemoryBtn = document.getElementById("random-memory-btn");
    const randomMemoryImg = document.getElementById("random-memory-img");
    const randomMemoryPlaceholder = document.getElementById("random-memory-placeholder");

    let lastMemoryUrl = "";

    if (randomMemoryBtn && randomMemoryImg && sharedGroupPhotos.length) {
      const onRandomMemory = () => {
        let url = sharedGroupPhotos[Math.floor(Math.random() * sharedGroupPhotos.length)];
        if (sharedGroupPhotos.length > 1 && url === lastMemoryUrl) {
          const currentIndex = sharedGroupPhotos.indexOf(url);
          url = sharedGroupPhotos[(currentIndex + 1) % sharedGroupPhotos.length];
        }
        lastMemoryUrl = url;

        randomMemoryImg.classList.add("is-switching");
        window.setTimeout(() => {
          randomMemoryImg.hidden = false;
          randomMemoryImg.src = url;
          if (randomMemoryPlaceholder) randomMemoryPlaceholder.hidden = true;

          const finish = () => randomMemoryImg.classList.remove("is-switching");
          randomMemoryImg.onload = finish;
          randomMemoryImg.onerror = finish;
          window.setTimeout(finish, 450);
        }, 160);
      };

      randomMemoryBtn.addEventListener("click", onRandomMemory);
      pageCleanup.push(() => randomMemoryBtn.removeEventListener("click", onRandomMemory));
    }

    /* ----- Reveal on scroll ----- */
    const revealItems = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 }
      );

      revealItems.forEach((item) => observer.observe(item));
      pageCleanup.push(() => observer.disconnect());
    } else {
      revealItems.forEach((item) => item.classList.add("is-visible"));
    }
  }

  function swapPageHtml(fullHtml) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(fullHtml, "text/html");
    const currentContent = document.getElementById("page-content");
    const nextContent = doc.getElementById("page-content");
    if (!currentContent || !nextContent) return;

    currentContent.innerHTML = nextContent.innerHTML;
    document.body.className = doc.body.className;
    window.scrollTo({ top: 0, behavior: "smooth" });
    initPageContent();
  }

  initPageContent();
})();