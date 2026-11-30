/* ═══════════════════════════════════════════════════════════════════
   main.js — Theme System, Scrollspy, Project Filtering & Micro-UX
   ═══════════════════════════════════════════════════════════════════ */

(function () {
  "use strict";

  const root = document.documentElement;
  const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
  const sysDarkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  // ── 1. Color Scheme Toggle (Respects OS Preference + Cross-Tab Sync) ──
  function getSystemScheme() {
    return sysDarkQuery.matches ? "dark" : "light";
  }

  function getStoredScheme() {
    try {
      const v = localStorage.getItem("color-scheme");
      return v === "light" || v === "dark" ? v : null;
    } catch (_) {
      return null;
    }
  }

  function applyScheme(stored) {
    const resolved = stored || getSystemScheme();
    if (colorSchemeMeta) {
      colorSchemeMeta.content = stored || "light dark";
    }
    root.setAttribute("data-theme", resolved);
  }

  applyScheme(getStoredScheme());

  const themeToggleBtn = document.getElementById("theme-toggle");
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const currentRendered = getStoredScheme() || getSystemScheme();
      const target = currentRendered === "dark" ? "light" : "dark";
      const system = getSystemScheme();

      try {
        if (target === system) {
          localStorage.removeItem("color-scheme");
          applyScheme(null);
        } else {
          localStorage.setItem("color-scheme", target);
          applyScheme(target);
        }
      } catch (_) {
        applyScheme(target);
      }
    });
  }

  // Follow OS changes when no explicit override is stored
  sysDarkQuery.addEventListener("change", () => {
    if (!getStoredScheme()) {
      applyScheme(null);
    }
  });

  // Sync theme changes across browser tabs
  window.addEventListener("storage", (event) => {
    if (event.key === "color-scheme") {
      applyScheme(getStoredScheme());
    }
  });

  // ── 2. Opt-In Scroll Reveal Animations ───────────────────────────────
  const animatedEls = document.querySelectorAll(".animate-on-scroll");
  if (animatedEls.length && "IntersectionObserver" in window) {
    root.classList.add("js-ready");

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
    );

    animatedEls.forEach((el) => revealObserver.observe(el));
  }

  // ── 3. Scroll Progress Hairline ──────────────────────────────────────
  const progressBar = document.getElementById("nav-progress");
  if (progressBar) {
    let ticking = false;
    function updateProgress() {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
      ticking = false;
    }
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          window.requestAnimationFrame(updateProgress);
          ticking = true;
        }
      },
      { passive: true }
    );
    updateProgress();
  }

  // ── 4. Scrollspy Active Navigation ───────────────────────────────────
  const navSectionLinks = document.querySelectorAll(".nav__links a[data-section]");
  if (navSectionLinks.length && "IntersectionObserver" in window) {
    const sections = Array.from(navSectionLinks)
      .map((link) => document.getElementById(link.dataset.section))
      .filter(Boolean);

    if (sections.length) {
      const spyObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const id = entry.target.id;
              navSectionLinks.forEach((link) => {
                link.classList.toggle("is-active", link.dataset.section === id);
              });
            }
          });
        },
        { rootMargin: "-35% 0px -55% 0px" }
      );

      sections.forEach((sec) => spyObserver.observe(sec));
    }
  }

  // ── 5. Mobile Navigation Menu ────────────────────────────────────────
  const navToggle = document.getElementById("nav-toggle");
  const navLinks = document.getElementById("nav-links");

  function closeMobileMenu() {
    if (!navToggle || !navLinks) return;
    navToggle.classList.remove("active");
    navLinks.classList.remove("active");
    navToggle.setAttribute("aria-expanded", "false");
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("active");
      navToggle.classList.toggle("active", isOpen);
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMobileMenu);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && navLinks.classList.contains("active")) {
        closeMobileMenu();
        navToggle.focus();
      }
    });
  }

  // ── 6. Project Discipline Filter ─────────────────────────────────────
  const filterButtons = document.querySelectorAll(".filter-pill[data-filter]");
  const projectCards = document.querySelectorAll("#project-list .project-card");

  if (filterButtons.length && projectCards.length) {
    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const group = btn.dataset.filter;

        filterButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });

        projectCards.forEach((card) => {
          const matches = group === "all" || card.dataset.group === group;
          card.hidden = !matches;
          if (matches) {
            card.classList.add("visible");
          }
        });
      });
    });
  }

  // ── 7. Copy Email Button ─────────────────────────────────────────────
  const copyBtn = document.getElementById("copy-email-btn");
  const copyLabel = document.getElementById("copy-email-label");

  if (copyBtn && copyLabel) {
    let resetTimer = null;
    copyBtn.addEventListener("click", async () => {
      const email = copyBtn.dataset.email;
      if (!email) return;

      try {
        await navigator.clipboard.writeText(email);
      } catch (_) {
        const tmp = document.createElement("textarea");
        tmp.value = email;
        tmp.style.position = "fixed";
        tmp.style.opacity = "0";
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        document.body.removeChild(tmp);
      }

      copyLabel.textContent = "Copied";
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        copyLabel.textContent = "Copy Email";
      }, 2000);
    });
  }

  // ── 8. Subtle Machined-Glass Surface Sheen ───────────────────────────
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!prefersReducedMotion) {
    document.querySelectorAll(".sheen-card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        card.style.setProperty("--my", `${e.clientY - rect.top}px`);
      }, { passive: true });
    });
  }
})();
