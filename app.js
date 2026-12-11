/* Local assets came directly from the supplied Figma file. The hero video uses the 8K background layer and the still image as its poster. */
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const heroBackgroundVideo = document.querySelector(".hero__media video");
const interludeMascotVideo = document.querySelector(".interlude__mascot");
function syncHeroVideoMotionPreference() {
  if (!heroBackgroundVideo) return;
  if (prefersReducedMotion.matches || document.documentElement.classList.contains("intro-pending") || document.documentElement.classList.contains("intro-running")) {
    heroBackgroundVideo.pause();
    return;
  }
  heroBackgroundVideo.play().catch(() => {});
}
syncHeroVideoMotionPreference();
prefersReducedMotion.addEventListener?.("change", syncHeroVideoMotionPreference);

function syncInterludeMascotMotionPreference() {
  if (!(interludeMascotVideo instanceof HTMLVideoElement)) return;
  if (prefersReducedMotion.matches || !interludeMascotNearViewport || document.hidden) {
    interludeMascotVideo.pause();
    return;
  }
  interludeMascotVideo.play().catch(() => {});
}
let interludeMascotNearViewport = false;
if (interludeMascotVideo instanceof HTMLVideoElement) {
  if ("IntersectionObserver" in window) {
    const interludeMascotObserver = new IntersectionObserver(
      (entries) => {
        interludeMascotNearViewport = entries.some((entry) => entry.isIntersecting);
        syncInterludeMascotMotionPreference();
      },
      { rootMargin: "120px 0px" },
    );
    interludeMascotObserver.observe(interludeMascotVideo);
  } else {
    interludeMascotNearViewport = true;
    syncInterludeMascotMotionPreference();
  }
}
prefersReducedMotion.addEventListener?.("change", syncInterludeMascotMotionPreference);
document.addEventListener("visibilitychange", syncInterludeMascotMotionPreference);

// Reveal the homepage through a single expanding opening in the white intro cover.
const introLoader = document.querySelector("#intro-loader");
const introCover = introLoader?.querySelector(".intro-loader__cover");
const introSkipButton = introLoader?.querySelector("#intro-skip");
const introIsPending = document.documentElement.classList.contains("intro-pending");
let finishIntro = () => {};

if (introLoader && introCover && introIsPending && !prefersReducedMotion.matches) {
  let introFinished = false;

  function updateIntroRevealDistance() {
    const radius = Math.hypot(window.innerWidth / 2, window.innerHeight / 2) + 2;
    introCover.style.setProperty("--intro-reveal-distance", `${radius}px`);
  }

  function onIntroKeydown(event) {
    if (event.key === "Escape") finishIntro();
  }

  function onIntroAnimationEnd(event) {
    if (event.target === introCover && event.animationName === "intro-reveal") finishIntro();
  }

  function onIntroMotionChange() {
    if (prefersReducedMotion.matches) finishIntro();
  }

  finishIntro = () => {
    if (introFinished) return;
    introFinished = true;
    window.removeEventListener("resize", updateIntroRevealDistance);
    window.removeEventListener("keydown", onIntroKeydown);
    introCover.removeEventListener("animationend", onIntroAnimationEnd);
    introSkipButton?.removeEventListener("click", finishIntro);
    prefersReducedMotion.removeEventListener?.("change", onIntroMotionChange);
    introLoader.classList.remove("is-revealing");
    introLoader.hidden = true;
    document.documentElement.classList.remove("intro-pending", "intro-running");
    syncHeroVideoMotionPreference();
    window.dispatchEvent(new Event("introfinished"));
  };

  updateIntroRevealDistance();
  introLoader.hidden = false;
  document.documentElement.classList.add("intro-running");
  introLoader.classList.add("is-revealing");
  window.addEventListener("resize", updateIntroRevealDistance, { passive: true });
  window.addEventListener("keydown", onIntroKeydown);
  introCover.addEventListener("animationend", onIntroAnimationEnd);
  introSkipButton?.addEventListener("click", finishIntro);
  prefersReducedMotion.addEventListener?.("change", onIntroMotionChange);
} else {
  introLoader?.setAttribute("hidden", "");
  document.documentElement.classList.remove("intro-pending", "intro-running");
  syncHeroVideoMotionPreference();
}
const revealElements = [...document.querySelectorAll("[data-reveal]")];
for (const element of revealElements) {
  const delay = Number.parseInt(element.dataset.revealDelay || "0", 10);
  element.style.setProperty("--reveal-delay", `${Number.isFinite(delay) ? delay : 0}ms`);
}

if (prefersReducedMotion.matches || !("IntersectionObserver" in window)) {
  revealElements.forEach((element) => element.classList.add("is-visible"));
} else {
  // Keep observing so content fades out when it leaves the viewport and fades in on return.
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        entry.target.classList.toggle("is-visible", entry.isIntersecting);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -7% 0px" },
  );

  revealElements.forEach((element) => revealObserver.observe(element));
}

// Let the portrait card and its fixed-length hanger slide together along the Figma rail.
const aboutSlider = document.querySelector("[data-about-slider]");
if (aboutSlider) {
  const aboutScene = aboutSlider.closest("[data-about-scene]");
  const aboutCard = aboutSlider.querySelector(".about__hanging-card");
  let aboutOffset = 0;
  let aboutDrag = null;
  let previousSceneWidth = aboutScene?.getBoundingClientRect().width || 0;

  const clampAboutOffset = (value, min, max) => Math.min(max, Math.max(min, value));
  const getAboutSliderBounds = () => {
    const width = aboutScene?.getBoundingClientRect().width || 0;
    const margin = Math.min(12, width * 0.02);
    const cardLeft = width * 0.255464;
    const cardRight = width * (0.255464 + 0.635246);
    return {
      width,
      min: margin - cardLeft,
      max: width - margin - cardRight,
    };
  };

  const updateAboutSliderValue = (bounds) => {
    if (bounds.width <= 0) return;
    aboutSlider.setAttribute("aria-valuemin", String(Math.round((bounds.min / bounds.width) * 100)));
    aboutSlider.setAttribute("aria-valuemax", String(Math.round((bounds.max / bounds.width) * 100)));
    aboutSlider.setAttribute("aria-valuenow", String(Math.round((aboutOffset / bounds.width) * 100)));
  };

  const setAboutOffset = (value) => {
    const bounds = getAboutSliderBounds();
    if (bounds.width <= 0) return;
    aboutOffset = clampAboutOffset(value, bounds.min, bounds.max);
    aboutSlider.style.setProperty("--about-slider-x", `${aboutOffset.toFixed(2)}px`);
    updateAboutSliderValue(bounds);
  };

  const onAboutPointerDown = (event) => {
    if ((event.pointerType === "mouse" && event.button !== 0) || !(event.target instanceof Element)) return;
    if (!event.target.closest("[data-about-drag-target]")) return;

    aboutDrag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startOffset: aboutOffset,
      lastX: event.clientX,
      lastTime: performance.now(),
      velocityX: 0,
    };
    aboutSlider.classList.add("is-dragging");
    aboutSlider.setPointerCapture?.(event.pointerId);
    if (event.pointerType === "mouse") event.preventDefault();
  };

  const onAboutPointerMove = (event) => {
    if (!aboutDrag || event.pointerId !== aboutDrag.pointerId) return;
    const now = performance.now();
    const elapsed = Math.max(8, now - aboutDrag.lastTime);
    const instantVelocity = (event.clientX - aboutDrag.lastX) / elapsed;
    aboutDrag.velocityX = aboutDrag.velocityX * 0.45 + instantVelocity * 0.55;
    aboutDrag.lastX = event.clientX;
    aboutDrag.lastTime = now;

    setAboutOffset(aboutDrag.startOffset + event.clientX - aboutDrag.startX);
    const tilt = prefersReducedMotion.matches ? 0 : clampAboutOffset(-aboutDrag.velocityX * 5.4, -7, 7);
    aboutCard?.style.setProperty("--about-card-tilt", `${tilt.toFixed(2)}deg`);
  };

  const finishAboutDrag = (event, allowMomentum) => {
    if (!aboutDrag || (event && event.pointerId !== aboutDrag.pointerId)) return;
    const drag = aboutDrag;
    aboutDrag = null;
    const bounds = getAboutSliderBounds();
    const glide = allowMomentum && !prefersReducedMotion.matches
      ? clampAboutOffset(drag.velocityX * 120, -bounds.width * 0.08, bounds.width * 0.08)
      : 0;
    aboutSlider.classList.remove("is-dragging");
    setAboutOffset(aboutOffset + glide);
    aboutCard?.style.setProperty("--about-card-tilt", "0deg");
  };

  aboutSlider.addEventListener("pointerdown", onAboutPointerDown);
  aboutSlider.addEventListener("pointermove", onAboutPointerMove);
  aboutSlider.addEventListener("pointerup", (event) => finishAboutDrag(event, true));
  aboutSlider.addEventListener("pointercancel", (event) => finishAboutDrag(event, false));
  aboutSlider.addEventListener("lostpointercapture", (event) => finishAboutDrag(event, false));
  aboutSlider.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const bounds = getAboutSliderBounds();
    const step = bounds.width * 0.035;
    if (event.key === "ArrowLeft") setAboutOffset(aboutOffset - step);
    if (event.key === "ArrowRight") setAboutOffset(aboutOffset + step);
    if (event.key === "Home") setAboutOffset(bounds.min);
    if (event.key === "End") setAboutOffset(bounds.max);
  });

  window.addEventListener("resize", () => {
    const nextWidth = aboutScene?.getBoundingClientRect().width || 0;
    if (previousSceneWidth > 0 && nextWidth > 0) setAboutOffset(aboutOffset * (nextWidth / previousSceneWidth));
    previousSceneWidth = nextWidth;
  }, { passive: true });

  updateAboutSliderValue(getAboutSliderBounds());
}

const themedSections = [...document.querySelectorAll("main > [data-theme]")];
const sectionLinks = [...document.querySelectorAll("[data-section-link]")];
const primaryNavLinks = [...document.querySelectorAll("[data-primary-nav-link]")];
const siteHeader = document.querySelector(".site-header");
function setPageTheme(target) {
  document.body.dataset.theme = target.dataset.theme;
  if (!target.id) return;

  const activeId = target.id;
  siteHeader?.classList.toggle("site-header--interior", activeId !== "top");
  sectionLinks.forEach((link) => {
    const isActive = link.hash === `#${activeId}`;
    link.classList.toggle("is-active", isActive);
    if (isActive) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
  primaryNavLinks.forEach((link) => {
    const isActive = link.hash === `#${activeId}`;
    link.classList.toggle("is-active", isActive);
    if (isActive) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

function getHeaderProbeY() {
  const header = document.querySelector(".site-header");
  const rect = header?.getBoundingClientRect();
  const center = rect ? rect.top + rect.height / 2 : 48;
  return Math.max(0, Math.min(window.innerHeight - 1, Math.round(center)));
}

if ("IntersectionObserver" in window) {
  let themeObserver;
  const observeThemeAtHeader = () => {
    themeObserver?.disconnect();
    const probeY = getHeaderProbeY();
    const bottomInset = Math.max(0, window.innerHeight - probeY - 1);
    themeObserver = new IntersectionObserver(
      (entries) => {
        const current = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (current) setPageTheme(current.target);
      },
      { threshold: 0, rootMargin: `-${probeY}px 0px -${bottomInset}px 0px` },
    );

    themedSections.forEach((section) => themeObserver.observe(section));
  };

  observeThemeAtHeader();
  window.addEventListener("resize", observeThemeAtHeader, { passive: true });
} else {
  const updateThemeAtHeader = () => {
    const probeY = getHeaderProbeY();
    const current = themedSections.find((section) => {
      const rect = section.getBoundingClientRect();
      return rect.top <= probeY && rect.bottom > probeY;
    });
    if (current) setPageTheme(current);
  };

  window.addEventListener("scroll", updateThemeAtHeader, { passive: true });
  window.addEventListener("resize", updateThemeAtHeader, { passive: true });
  updateThemeAtHeader();
}

const projectDialog = document.querySelector("#project-dialog");
const dialogImage = document.querySelector("#dialog-image");
const dialogNumber = document.querySelector("#dialog-number");
const dialogTitle = document.querySelector("#dialog-title");
const dialogCategory = document.querySelector("#dialog-category");
const projectCards = [...document.querySelectorAll("[data-project]")];
const hangingProjectCards = [...document.querySelectorAll(".project-card")];
const projectDialogClose = projectDialog?.querySelector(".project-dialog__close");
const projectDialogBack = projectDialog?.querySelector(".project-dialog__back");
let projectTrigger = null;

function updateProjectSwingOrigins() {
  hangingProjectCards.forEach((card) => {
    const pivotX = Math.min(1, Math.max(0, Number.parseFloat(card.dataset.hangPivotX) || 0.5)) * 100;
    const pivotY = Math.min(1, Math.max(0, Number.parseFloat(card.dataset.hangPivotY) || 0.2)) * 100;
    card.style.setProperty("--hang-origin-x", `${pivotX}%`);
    card.style.setProperty("--hang-origin-y", `${pivotY}%`);
  });
}

if (hangingProjectCards.length) {
  hangingProjectCards.forEach((card, index) => {
    const swayAngle = 2.7 + index * 0.14;
    const swayDuration = 3.3 + Math.random() * 1.4;
    card.style.setProperty("--sway-start", `${-swayAngle}deg`);
    card.style.setProperty("--sway-end", `${swayAngle}deg`);
    card.style.setProperty("--sway-duration", `${swayDuration.toFixed(2)}s`);
    card.style.setProperty("--sway-delay", `-${(Math.random() * swayDuration).toFixed(2)}s`);
  });

  updateProjectSwingOrigins();
}

function closeDialog(dialog) {
  if (dialog?.open) dialog.close();
}

projectCards.forEach((card) => {
  card.addEventListener("click", () => {
    if (!projectDialog || !dialogImage) return;
    projectTrigger = card;
    dialogNumber.textContent = String(Number(card.dataset.project) + 1).padStart(2, "0");
    dialogTitle.textContent = card.dataset.title || "";
    dialogCategory.textContent = card.dataset.category || "";
    dialogImage.src = card.dataset.image || "";
    dialogImage.alt = `${card.dataset.title || "作品"} 设计预览`;
    projectDialog.showModal();
  });
});

projectDialogClose?.addEventListener("click", () => closeDialog(projectDialog));
projectDialogBack?.addEventListener("click", (event) => {
  event.preventDefault();
  closeDialog(projectDialog);
  document.querySelector("#works")?.scrollIntoView({ behavior: prefersReducedMotion.matches ? "auto" : "smooth" });
});
projectDialog?.addEventListener("click", (event) => {
  if (event.target === projectDialog) closeDialog(projectDialog);
});
projectDialog?.addEventListener("close", () => {
  if (projectTrigger?.isConnected) projectTrigger.focus({ preventScroll: true });
});

const posterDialog = document.querySelector("#poster-dialog");
const posterImage = document.querySelector("#poster-image");
const posterDialogClose = posterDialog?.querySelector(".project-dialog__close");
let posterTrigger = null;

document.querySelectorAll("[data-poster]").forEach((poster) => {
  poster.addEventListener("click", () => {
    if (!posterDialog || !posterImage) return;
    posterTrigger = poster;
    posterImage.src = poster.dataset.poster || "";
    posterImage.alt = poster.querySelector("img")?.alt || "作品预览";
    posterDialog.showModal();
  });
});

posterDialogClose?.addEventListener("click", () => closeDialog(posterDialog));
posterDialog?.addEventListener("click", (event) => {
  if (event.target === posterDialog) closeDialog(posterDialog);
});
posterDialog?.addEventListener("close", () => {
  if (posterTrigger?.isConnected) posterTrigger.focus({ preventScroll: true });
});

const comingSoonDialog = document.querySelector("#coming-soon-dialog");
const comingSoonTrigger = document.querySelector("[data-coming-soon]");
const comingSoonDialogClose = comingSoonDialog?.querySelector(".project-dialog__close");
let comingSoonOpener = null;

comingSoonTrigger?.addEventListener("click", () => {
  if (!comingSoonDialog) return;
  comingSoonOpener = comingSoonTrigger;
  comingSoonDialog.showModal();
});

comingSoonDialogClose?.addEventListener("click", () => closeDialog(comingSoonDialog));
comingSoonDialog?.addEventListener("click", (event) => {
  if (event.target === comingSoonDialog) closeDialog(comingSoonDialog);
});
comingSoonDialog?.addEventListener("close", () => {
  if (comingSoonOpener?.isConnected) comingSoonOpener.focus({ preventScroll: true });
});
