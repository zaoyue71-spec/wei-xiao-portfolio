/* FoldText motion adapted for the existing SVG text paths without changing their layout. */
(() => {
  const svg = document.querySelector("#interlude .interlude__type");
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (
    !svg ||
    motionPreference.matches ||
    typeof Element.prototype.animate !== "function" ||
    !window.CSS?.supports("transform", "perspective(700px) rotateX(-92deg)")
  ) return;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const foldAngle = 92;
  const refoldAngle = 45;
  const refoldRadius = 140;
  const duration = 650;
  const stagger = 45;
  const easing = "cubic-bezier(0.22, 1, 0.36, 1)";
  const sourceTexts = [...svg.querySelectorAll(".interlude__arc")];

  const initialize = () => {
    if (!svg.isConnected || motionPreference.matches) return;

    const layer = document.createElementNS(SVG_NS, "g");
    layer.classList.add("interlude__fold-layer");
    layer.setAttribute("aria-hidden", "true");
    const pieces = [];

    for (const source of sourceTexts) {
      const textPath = source.querySelector("textPath");
      if (!textPath || typeof source.getNumberOfChars !== "function") continue;

      const characters = Array.from(textPath.textContent || "");
      const style = window.getComputedStyle(source);
      const count = source.getNumberOfChars();
      const sourcePieces = [];

      for (let index = 0; index < count; index += 1) {
        const character = characters[index] ?? "";
        let start;
        let extent;
        let rotation;
        try {
          start = source.getStartPositionOfChar(index);
          extent = source.getExtentOfChar(index);
          rotation = source.getRotationOfChar(index);
        } catch {
          layer.remove();
          sourceTexts.forEach((text) => {
            text.style.removeProperty("opacity");
            text.removeAttribute("data-fold-source");
          });
          return;
        }

        const curvedGlyph = document.createElementNS(SVG_NS, "g");
        curvedGlyph.setAttribute("transform", `rotate(${rotation} ${start.x} ${start.y})`);

        if (!/^\s+$/u.test(character)) {
          const foldGlyph = document.createElementNS(SVG_NS, "g");
          foldGlyph.classList.add("interlude__fold-glyph");
          foldGlyph.style.opacity = "0";

          const glyph = document.createElementNS(SVG_NS, "text");
          glyph.classList.add("interlude__arc");
          glyph.setAttribute("x", String(start.x));
          glyph.setAttribute("y", String(start.y));
          glyph.setAttribute("text-anchor", "start");
          glyph.textContent = character;
          for (const property of ["font-family", "font-size", "font-weight", "font-style", "font-stretch", "font-kerning", "font-variant-ligatures", "letter-spacing", "fill"]) {
            const value = style.getPropertyValue(property);
            if (value) glyph.style.setProperty(property, value);
          }

          foldGlyph.append(glyph);
          curvedGlyph.append(foldGlyph);
          sourcePieces.push({
            foldGlyph,
            centerX: extent.x + extent.width / 2,
            centerY: extent.y + extent.height / 2,
            aim: 0,
            value: 0,
            animation: null,
          });
        }

        layer.append(curvedGlyph);
      }

      if (sourcePieces.length) {
        source.dataset.foldSource = "true";
        pieces.push(...sourcePieces);
      }
    }

    if (!pieces.length) return;
    svg.append(layer);
    sourceTexts.forEach((source) => {
      if (source.dataset.foldSource === "true") source.style.opacity = "0";
    });
    const folded = `perspective(700px) rotateX(${-foldAngle}deg)`;
    pieces.forEach((piece) => {
      piece.foldGlyph.style.transform = folded;
      piece.foldGlyph.style.filter = "brightness(0.68)";
    });

    let started = false;
    let hoverFrame = 0;
    let hoverLast = 0;
    let pointer = null;
    let hoverEnabled = false;

    const setPointerAim = () => {
      if (!hoverEnabled) return;
      const box = svg.getBoundingClientRect();
      const near = pointer && pointer.x > box.left - refoldRadius && pointer.x < box.right + refoldRadius && pointer.y > box.top - refoldRadius && pointer.y < box.bottom + refoldRadius;
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const svgPoint = svg.createSVGPoint();
      let changed = false;

      for (const piece of pieces) {
        let next = 0;
        if (near) {
          svgPoint.x = piece.centerX;
          svgPoint.y = piece.centerY;
          const center = svgPoint.matrixTransform(matrix);
          const dx = center.x - pointer.x;
          const dy = center.y - pointer.y;
          const distance = Math.hypot(dx, dy) / refoldRadius;
          if (distance < 1) next = 1 - distance * distance * (3 - 2 * distance);
        }
        if (Math.abs(piece.aim - next) > 0.001) changed = true;
        piece.aim = next;
      }

      if (changed && !hoverFrame) hoverFrame = window.requestAnimationFrame(relax);
    };

    const relax = (now) => {
      hoverFrame = 0;
      const dt = Math.min(64, hoverLast ? now - hoverLast : 16) / 1000;
      hoverLast = now;
      let moving = false;

      for (const piece of pieces) {
        const rate = piece.aim > piece.value ? 14 : 6;
        piece.value += (piece.aim - piece.value) * (1 - Math.exp(-rate * dt));
        if (Math.abs(piece.aim - piece.value) > 0.001) moving = true;
        else piece.value = piece.aim;
        piece.foldGlyph.style.transform = `perspective(700px) rotateX(${-refoldAngle * piece.value}deg)`;
        piece.foldGlyph.style.filter = `brightness(${1 - piece.value * 0.22})`;
      }

      if (moving) hoverFrame = window.requestAnimationFrame(relax);
      else hoverLast = 0;
    };

    const handleMove = (event) => {
      if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      pointer = { x: event.clientX, y: event.clientY };
      setPointerAim();
    };
    const handleLeave = () => {
      pointer = null;
      setPointerAim();
    };
    const handleScroll = () => {
      if (pointer) setPointerAim();
    };
    const attachHover = () => {
      if (motionPreference.matches || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      hoverEnabled = true;
      setPointerAim();
    };

    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      window.addEventListener("pointermove", handleMove, { passive: true });
      window.addEventListener("scroll", handleScroll, { passive: true, capture: true });
      document.documentElement.addEventListener("pointerleave", handleLeave);
    }

    const play = () => {
      if (started || motionPreference.matches) return;
      started = true;
      const animations = [];
      try {
        pieces.forEach((piece, index) => {
          const animation = piece.foldGlyph.animate(
            [
              { opacity: 0, transform: folded, filter: "brightness(0.68)" },
              { opacity: 1, transform: "perspective(700px) rotateX(0deg)", filter: "brightness(1)" },
            ],
            { duration, delay: index * stagger, easing, fill: "forwards" },
          );
          piece.animation = animation;
          animations.push({ animation, piece });
        });
      } catch {
        animations.forEach(({ animation }) => animation.cancel());
        layer.remove();
        sourceTexts.forEach((source) => {
          source.style.removeProperty("opacity");
          source.removeAttribute("data-fold-source");
        });
        return;
      }

      const finishes = animations.map(({ animation, piece }) => {
        return animation.finished.then(() => {
          animation.cancel();
          piece.animation = null;
          piece.foldGlyph.style.opacity = "1";
          piece.foldGlyph.style.transform = "perspective(700px) rotateX(0deg)";
          piece.foldGlyph.style.filter = "brightness(1)";
        }).catch(() => {});
      });
      Promise.all(finishes).then(attachHover);
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          play();
          observer.disconnect();
        }
      }, { threshold: 0.12 });
      observer.observe(svg);
    } else {
      play();
    }
  };

  Promise.resolve(document.fonts?.ready).then(() => window.requestAnimationFrame(initialize));
})();
