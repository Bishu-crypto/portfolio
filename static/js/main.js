/* ═══════════════════════════════════════════════════════════════════
   main.js — Interactive Hero Motion, UAV Telemetry, Typewriter & Theme System
   ═══════════════════════════════════════════════════════════════════ */

(function () {
  "use strict";

  // ── 1. Dark / Light Theme Toggle ─────────────────────────────────
  const themeToggleBtn = document.getElementById("theme-toggle");
  const storedTheme = localStorage.getItem("theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }

  if (storedTheme) {
    setTheme(storedTheme);
  } else {
    setTheme(prefersDark ? "dark" : "dark"); // Default to dark theme for aerospace feel
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const currentTheme = document.documentElement.getAttribute("data-theme") || "dark";
      const newTheme = currentTheme === "dark" ? "light" : "dark";
      setTheme(newTheme);
    });
  }

  // ── 2. Intersection Observer (Scroll Animations) ─────────────────
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
  );

  document.querySelectorAll(".animate-on-scroll").forEach((el) => {
    observer.observe(el);
  });

  // ── 3. Mobile Navigation Menu Toggle ──────────────────────────────
  const toggle = document.getElementById("nav-toggle");
  const links = document.getElementById("nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", () => {
      toggle.classList.toggle("active");
      links.classList.toggle("active");
    });
    links.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        toggle.classList.remove("active");
        links.classList.remove("active");
      });
    });
  }

  // ── 4. Typewriter Animation ──────────────────────────────────────
  const typewriterEl = document.getElementById("hero-typewriter");
  if (typewriterEl) {
    const phrases = [
      "Building autonomous aerial systems",
      "PX4 SITL & ROS 2 Control Stacks",
      "Heavy-Lift UAV Airframe Engineering",
      "Mahony AHRS & MAVLink Telemetry",
      "Null-Space Manipulator Control"
    ];
    let phraseIdx = 0;
    let charIdx = 0;
    let isDeleting = false;
    let typeSpeed = 70;

    function typeLoop() {
      const currentPhrase = phrases[phraseIdx];
      if (isDeleting) {
        typewriterEl.textContent = currentPhrase.substring(0, charIdx - 1);
        charIdx--;
        typeSpeed = 35;
      } else {
        typewriterEl.textContent = currentPhrase.substring(0, charIdx + 1);
        charIdx++;
        typeSpeed = 70;
      }

      if (!isDeleting && charIdx === currentPhrase.length) {
        isDeleting = true;
        typeSpeed = 2200; // Pause at full phrase
      } else if (isDeleting && charIdx === 0) {
        isDeleting = false;
        phraseIdx = (phraseIdx + 1) % phrases.length;
        typeSpeed = 400; // Pause before new phrase
      }

      setTimeout(typeLoop, typeSpeed);
    }
    setTimeout(typeLoop, 1000);
  }

  // ── 5. UAV Telemetry Simulator Micro-Updates ─────────────────────
  const altEl = document.getElementById("hud-alt");
  const spdEl = document.getElementById("hud-spd");

  if (altEl && spdEl) {
    let baseAlt = 124.5;
    let baseSpd = 14.2;

    setInterval(() => {
      baseAlt += (Math.random() - 0.48) * 0.4;
      baseSpd += (Math.random() - 0.49) * 0.3;
      altEl.textContent = `${baseAlt.toFixed(1)} m`;
      spdEl.textContent = `${baseSpd.toFixed(1)} m/s`;
    }, 1200);
  }

  // ── 6. Interactive Motion Canvas (Particles + Target Radar) ───────
  const canvas = document.getElementById("hero-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  let width, height;
  let particles = [];
  let mouse = { x: null, y: null, radius: 150 };
  let angle = 0;

  function initCanvas() {
    width = canvas.width = canvas.offsetWidth;
    height = canvas.height = canvas.offsetHeight;
    particles = [];

    const count = Math.floor((width * height) / 14000);
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.8,
        vy: (Math.random() - 0.5) * 0.8,
        size: Math.random() * 2 + 1,
      });
    }
  }

  window.addEventListener("resize", initCanvas);
  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  });
  canvas.addEventListener("mouseleave", () => {
    mouse.x = null;
    mouse.y = null;
  });

  function animateCanvas() {
    ctx.clearRect(0, 0, width, height);

    // Get current theme color accent
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    const particleColor = isLight ? "rgba(0, 119, 182, 0.45)" : "rgba(0, 180, 216, 0.5)";
    const lineColor = isLight ? "rgba(0, 119, 182, 0.08)" : "rgba(0, 180, 216, 0.1)";

    // Update & draw particles
    for (let i = 0; i < particles.length; i++) {
      let p = particles[i];
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      // Mouse repulsion / magnet reaction
      if (mouse.x !== null && mouse.y !== null) {
        let dx = mouse.x - p.x;
        let dy = mouse.y - p.y;
        let dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < mouse.radius) {
          p.x -= (dx / dist) * 1.5;
          p.y -= (dy / dist) * 1.5;
        }
      }

      ctx.fillStyle = particleColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();

      // Draw constellation connections
      for (let j = i + 1; j < particles.length; j++) {
        let p2 = particles[j];
        let dx = p.x - p2.x;
        let dy = p.y - p2.y;
        let dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 110) {
          ctx.strokeStyle = lineColor;
          ctx.lineWidth = 1 - dist / 110;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }
    }

    // Draw Subtle Rotating Radar Sweep Crosshair at Canvas Center
    ctx.save();
    const cx = width / 2;
    const cy = height / 2;
    angle += 0.005;

    ctx.strokeStyle = isLight ? "rgba(0, 119, 182, 0.05)" : "rgba(0, 180, 216, 0.06)";
    ctx.lineWidth = 1;

    // Radar rings
    ctx.beginPath();
    ctx.arc(cx, cy, 140, 0, Math.PI * 2);
    ctx.arc(cx, cy, 260, 0, Math.PI * 2);
    ctx.stroke();

    // Radar line sweep
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(260, 0);
    ctx.stroke();
    ctx.restore();

    requestAnimationFrame(animateCanvas);
  }

  initCanvas();
  animateCanvas();
})();
