/* Independent spring response adapted from the supplied JellyRadio defaults. */
(() => {
  const cards = [...document.querySelectorAll("[data-skill-card]")];
  if (!cards.length) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const stiffness = 580;
  const mass = 0.9;
  const bounce = 0.25;
  const damping = 2 * Math.sqrt(stiffness * mass) * (1 - bounce);

  cards.forEach((card) => {
    let scaleX = 1;
    let scaleY = 1;
    let velocityX = 0;
    let velocityY = 0;
    let targetX = 1;
    let targetY = 1;
    let frame = 0;
    let lastTime = 0;
    let settleTimer = 0;
    let hovered = false;

    const update = (now) => {
      frame = 0;
      const delta = Math.min(0.064, lastTime ? (now - lastTime) / 1000 : 1 / 60);
      lastTime = now;
      const steps = Math.max(1, Math.ceil(delta / (1 / 120)));
      const step = delta / steps;

      for (let index = 0; index < steps; index += 1) {
        const accelerationX = (stiffness * (targetX - scaleX) - damping * velocityX) / mass;
        const accelerationY = (stiffness * (targetY - scaleY) - damping * velocityY) / mass;
        velocityX += accelerationX * step;
        velocityY += accelerationY * step;
        scaleX += velocityX * step;
        scaleY += velocityY * step;
      }

      if (Math.abs(targetX - scaleX) < 0.001 && Math.abs(targetY - scaleY) < 0.001 && Math.abs(velocityX) < 0.01 && Math.abs(velocityY) < 0.01) {
        scaleX = targetX;
        scaleY = targetY;
        velocityX = 0;
        velocityY = 0;
      } else {
        frame = window.requestAnimationFrame(update);
      }

      card.style.transform = `scale(${scaleX}, ${scaleY})`;
      if (!frame) lastTime = 0;
    };

    const animateToTarget = () => {
      if (reducedMotion.matches) return;
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      hovered = true;
      card.dataset.hovered = "true";
      if (reducedMotion.matches) return;

      window.clearTimeout(settleTimer);
      targetX = 1.14;
      targetY = 0.92;
      animateToTarget();
      settleTimer = window.setTimeout(() => {
        if (!hovered) return;
        targetX = 1.045;
        targetY = 1.045;
        animateToTarget();
      }, 110);
    });

    card.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      hovered = false;
      delete card.dataset.hovered;
      window.clearTimeout(settleTimer);
      targetX = 1;
      targetY = 1;
      animateToTarget();
    });

    reducedMotion.addEventListener?.("change", () => {
      if (!reducedMotion.matches) return;
      window.clearTimeout(settleTimer);
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      scaleX = 1;
      scaleY = 1;
      velocityX = 0;
      velocityY = 0;
      targetX = 1;
      targetY = 1;
      card.style.transform = "scale(1, 1)";
    });
  });
})();
