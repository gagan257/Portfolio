/*
 * Portfolio interactions: theme toggle, the hero's rotating word, mobile
 * menu, section highlighting, the More projects filter, the feature graph
 * on project pages, the mobile apps showcase, scroll reveal, stat counters,
 * the contact form, and the scroll progress bar with its back-to-top button.
 * No dependencies. The page stays fully readable without this file.
 */
(function () {
  "use strict";

  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------------------------------------------------------------- Theme */

  /** --theme-duration in site.css, plus a frame so the colour fade can finish. */
  const THEME_TRANSITION_MS = 220;

  /** How long the new theme takes to open out from the toggle, where view transitions exist. */
  const THEME_REVEAL_MS = 560;

  const themeToggle = document.querySelector("[data-theme-toggle]");

  function currentTheme() {
    return root.classList.contains("dark") ? "dark" : "light";
  }

  function updateThemeToggleLabel() {
    if (!themeToggle) return;
    themeToggle.setAttribute(
      "aria-label",
      currentTheme() === "light" ? "Switch to dark mode" : "Switch to light mode",
    );
  }

  /** reCAPTCHA can't change theme once drawn, so it is drawn again (which unticks it). */
  function updateCaptchaTheme() {
    const box = document.querySelector(".g-recaptcha");
    if (!box || box.dataset.theme === currentTheme()) return;
    const next = box.cloneNode(false);
    next.dataset.theme = currentTheme();
    box.replaceWith(next);
    window.grecaptcha?.render?.(next, { sitekey: next.dataset.sitekey, theme: next.dataset.theme });
  }

  function applyTheme(theme) {
    const update = () => {
      root.classList.toggle("dark", theme === "dark");
      root.style.colorScheme = theme;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0c0f14" : "#ffffff");
      updateThemeToggleLabel();
      updateCaptchaTheme();
    };

    if (reducedMotion.matches) {
      update();
      return;
    }

    root.classList.add("theme-switching");

    // Preferred: the new theme opens in a circle from the toggle out to the farthest corner.
    if (themeToggle && typeof document.startViewTransition === "function") {
      const box = themeToggle.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const radius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );

      root.classList.add("theme-reveal");
      const transition = document.startViewTransition(update);

      transition.ready
        .then(() => {
          root.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${radius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: THEME_REVEAL_MS,
              easing: "cubic-bezier(0.25, 1, 0.5, 1)",
              pseudoElement: "::view-transition-new(root)",
            },
          );
        })
        .catch(() => {
          // The transition was skipped (for example by a second click); the theme has still changed.
        });

      transition.finished.finally(() => {
        root.classList.remove("theme-reveal", "theme-switching");
      });
      return;
    }

    // Otherwise the colour tokens fade from one theme to the other.
    update();
    window.setTimeout(() => {
      root.classList.remove("theme-switching");
    }, THEME_TRANSITION_MS);
  }

  if (themeToggle) {
    updateThemeToggleLabel();
    themeToggle.addEventListener("click", () => {
      const next = currentTheme() === "light" ? "dark" : "light";
      try {
        localStorage.setItem("theme", next);
      } catch {
        // Storage can be blocked (private mode); the theme still applies for this visit.
      }
      applyTheme(next);
    });
  }

  /* ---------------------------------------------------------- Hero reveal */

  // The script in <head> reads this flag and skips the reveal on later loads.
  try {
    sessionStorage.setItem("hero-seen", "1");
  } catch {
    // Storage can be blocked; the reveal then plays once per page load.
  }

  /* -------------------------------------------------- Hero: rotating word */

  /** How long each word stays before the next takes its place. */
  const ROTATOR_INTERVAL_MS = 2400;

  /** The `.rotator-word` transition in site.css, plus a frame. */
  const ROTATOR_SWAP_MS = 400;

  const rotator = document.querySelector("[data-rotator]");

  if (rotator && !reducedMotion.matches) {
    // Screen readers keep the full sentence; the moving words are for the eye only.
    const spoken = document.createElement("span");
    spoken.className = "visually-hidden";
    spoken.textContent = rotator.textContent;

    const words = rotator.dataset.rotator.split("|").map((text) => {
      const word = document.createElement("span");
      word.className = "rotator-word";
      word.textContent = text;
      word.setAttribute("aria-hidden", "true");
      return word;
    });

    rotator.replaceChildren(spoken, ...words);
    rotator.classList.add("is-ready");

    let current = 0;

    /** The line box takes the current word's width, so the sentence closes up around it. */
    const fit = () => {
      rotator.style.width = `${words[current].offsetWidth}px`;
    };

    words[current].classList.add("is-active");
    fit();

    // The web font changes every word's width once it has loaded.
    if (document.fonts) document.fonts.ready.then(fit);
    window.addEventListener("resize", fit);

    window.setInterval(() => {
      if (document.hidden) return;

      const leaving = words[current];
      leaving.classList.replace("is-active", "is-leaving");
      window.setTimeout(() => leaving.classList.remove("is-leaving"), ROTATOR_SWAP_MS);

      current = (current + 1) % words.length;
      words[current].classList.add("is-active");
      fit();
    }, ROTATOR_INTERVAL_MS);
  }

  /* ---------------------------------------------------------- Mobile menu */

  /** Matches the `.mobile-menu-root[data-state="closed"]` transitions in site.css. */
  const MENU_EXIT_MS = 160;

  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  const menu = document.getElementById("mobile-menu");
  const menuButton = document.querySelector("[data-menu-open]");

  if (menu && menuButton) {
    const panel = menu.querySelector(".mobile-menu-panel");
    let closeTimer = 0;
    let savedOverflow = "";

    /** Keeps Tab and Shift+Tab cycling inside the panel while the menu is open. */
    const trapFocus = (event) => {
      const focusable = Array.from(panel.querySelectorAll(FOCUSABLE)).filter(
        (element) => element.getClientRects().length > 0,
      );

      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const outside = !panel.contains(active);

      if (event.shiftKey && (outside || active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (outside || active === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeMenu();
      } else if (event.key === "Tab") {
        trapFocus(event);
      }
    };

    const isOpen = () => menu.dataset.state === "open";

    function openMenu() {
      window.clearTimeout(closeTimer);
      menu.inert = false;
      menu.dataset.state = "open";
      menu.hidden = false;
      menuButton.setAttribute("aria-expanded", "true");

      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      document.addEventListener("keydown", handleKeyDown);
      window.requestAnimationFrame(() => panel.focus());
    }

    /** `restoreFocus` is off when a menu link is taking the visitor elsewhere on the page. */
    function closeMenu({ restoreFocus = true } = {}) {
      if (!isOpen()) return;

      menu.dataset.state = "closed";
      menu.inert = true;
      menuButton.setAttribute("aria-expanded", "false");

      document.body.style.overflow = savedOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      if (restoreFocus) menuButton.focus();

      // Stay rendered until the exit transition has played.
      closeTimer = window.setTimeout(
        () => {
          menu.hidden = true;
        },
        reducedMotion.matches ? 0 : MENU_EXIT_MS,
      );
    }

    menuButton.addEventListener("click", () => (isOpen() ? closeMenu() : openMenu()));

    menu.querySelectorAll("[data-menu-close]").forEach((button) => {
      button.addEventListener("click", () => closeMenu());
    });

    menu.querySelectorAll("a[href^='#']").forEach((link) => {
      link.addEventListener("click", () => closeMenu({ restoreFocus: false }));
    });

    // The menu button is hidden on wide screens, so the menu must not outlive it.
    window.matchMedia("(min-width: 1024px)").addEventListener("change", (event) => {
      if (event.matches) closeMenu({ restoreFocus: false });
    });
  }

  /* --------------------------------------------------- Section highlighting */

  const navLinks = new Map();
  document.querySelectorAll(".site-nav a[href^='#']").forEach((link) => {
    navLinks.set(link.getAttribute("href").slice(1), link);
  });

  if (navLinks.size > 0 && "IntersectionObserver" in window) {
    // A thin band just above the middle of the viewport: the section crossing it is "current".
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const link = navLinks.get(entry.target.id);
          if (!link) return;

          if (entry.isIntersecting) {
            navLinks.forEach((other) => other.removeAttribute("aria-current"));
            link.setAttribute("aria-current", "true");
          } else {
            link.removeAttribute("aria-current");
          }
        });
      },
      { rootMargin: "-45% 0px -54% 0px" },
    );

    navLinks.forEach((_link, id) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
  }

  /* -------------------------------------------------------- More projects */

  /** Cards shown at a time. */
  const MORE_PAGE_SIZE = 6;

  const more = document.querySelector("[data-more]");

  if (more) {
    const filters = Array.from(more.querySelectorAll("[data-more-filter]"));
    const cards = Array.from(more.querySelectorAll("[data-category]"));
    const pager = more.querySelector("[data-more-pager]");
    const pageList = more.querySelector("[data-more-pages]");
    const previous = more.querySelector("[data-more-prev]");
    const next = more.querySelector("[data-more-next]");
    const range = more.querySelector("[data-more-range]");
    let kind = "all";
    let page = 0;

    const matching = () => cards.filter((card) => kind === "all" || card.dataset.category === kind);
    const pageCount = () => Math.max(1, Math.ceil(matching().length / MORE_PAGE_SIZE));

    /** Shows the current page of the current kind, and brings the controls in line with it. */
    function show() {
      const list = matching();
      const start = page * MORE_PAGE_SIZE;

      cards.forEach((card) => {
        const at = list.indexOf(card);
        card.hidden = at < start || at >= start + MORE_PAGE_SIZE;
      });

      Array.from(pageList.querySelectorAll("button")).forEach((button, index) => {
        if (index === page) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      });
      previous.disabled = page === 0;
      next.disabled = page === pageCount() - 1;
      range.textContent = `${start + 1}–${Math.min(start + MORE_PAGE_SIZE, list.length)} of ${list.length}`;
    }

    function goTo(index) {
      page = Math.min(Math.max(index, 0), pageCount() - 1);
      show();

      // A shorter page pulls the grid up; keep its top in view rather than leaving the visitor below it.
      if (more.getBoundingClientRect().top < 0) {
        more.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "auto" : "smooth" });
      }
    }

    /** One numbered button per page of the current kind; a single page needs no controls. */
    function buildPages() {
      const count = pageCount();

      pageList.replaceChildren(
        ...Array.from({ length: count }, (_unused, index) => {
          const item = document.createElement("li");
          const button = document.createElement("button");
          button.type = "button";
          button.className = "more-page";
          button.textContent = String(index + 1);
          button.setAttribute("aria-label", `Page ${index + 1}`);
          button.addEventListener("click", () => goTo(index));
          item.append(button);
          return item;
        }),
      );
      pager.hidden = count < 2;
    }

    // One kind at a time: the pressed button names it, and "all" shows every card.
    filters.forEach((filter) => {
      filter.addEventListener("click", () => {
        kind = filter.dataset.moreFilter;
        page = 0;
        filters.forEach((other) => other.setAttribute("aria-pressed", String(other === filter)));
        buildPages();
        show();
      });
    });

    previous.addEventListener("click", () => goTo(page - 1));
    next.addEventListener("click", () => goTo(page + 1));

    buildPages();
    show();
  }

  /* -------------------------------------------------------- Feature graph */

  /** From this width the graph has its lines and a reading panel beside it (`.fgraph` in site.css). */
  const graphWide = window.matchMedia("(min-width: 900px)");
  const SVG_NS = "http://www.w3.org/2000/svg";

  document.querySelectorAll("[data-graph]").forEach((graph) => {
    const canvas = graph.querySelector("[data-graph-canvas]");
    const reader = graph.querySelector("[data-graph-reader]");
    const readerBody = graph.querySelector("[data-graph-reader-body]");
    const position = graph.querySelector("[data-graph-position]");
    const items = Array.from(graph.querySelectorAll(".fgraph-item"));
    const nodes = items.map((item) => item.querySelector("[data-graph-node]"));
    const indexOf = new Map(items.map((item, index) => [item.id, index]));
    let active = -1;

    // Two kinds of line: a branch from each node's parent, and a link on to whatever it leads to.
    const edges = [];
    items.forEach((item) => {
      if (item.dataset.graphFrom) {
        edges.push({ from: item.dataset.graphFrom, to: item.id, kind: "branch" });
      }
      (item.dataset.graphLeads || "")
        .split(" ")
        .filter(Boolean)
        .forEach((to) => edges.push({ from: item.id, to, kind: "flow" }));
    });

    const layer = document.createElementNS(SVG_NS, "g");
    graph.querySelector("[data-graph-edges]").append(layer);

    /** Lines touching the selected node take the accent. */
    function markEdges() {
      const id = active >= 0 ? items[active].id : "";
      layer.querySelectorAll("path").forEach((path) => {
        path.classList.toggle("is-on", id !== "" && (path.dataset.from === id || path.dataset.to === id));
      });
    }

    /** Redraws every line from where the nodes are now. */
    function draw() {
      layer.replaceChildren();
      if (!graphWide.matches) return;

      const frame = canvas.getBoundingClientRect();
      const place = (id) => {
        const box = nodes[indexOf.get(id)].getBoundingClientRect();
        return {
          left: box.left - frame.left,
          right: box.right - frame.left,
          y: box.top - frame.top + box.height / 2,
        };
      };

      edges.forEach((edge) => {
        const a = place(edge.from);
        const b = place(edge.to);
        let d;

        if (edge.kind === "branch") {
          // Out of the parent's right side and into the child's left, easing through the gap between columns.
          const bend = (b.left - a.right) / 2;
          d = `M${a.right} ${a.y} C${a.right + bend} ${a.y} ${b.left - bend} ${b.y} ${b.left} ${b.y}`;
        } else {
          // Both ends sit in the last column, so the link loops out to the right: wider the further it travels.
          const edgeX = Math.max(a.right, b.right);
          const reach = Math.min(16 + Math.abs(b.y - a.y) * 0.1, 26);
          d = `M${a.right} ${a.y} C${edgeX + reach} ${a.y} ${edgeX + reach} ${b.y} ${b.right + 6} ${b.y}`;
        }

        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", d);
        path.setAttribute("class", `fgraph-edge fgraph-edge-${edge.kind}`);
        if (edge.kind === "flow") path.setAttribute("marker-end", "url(#fgraph-arrow)");
        path.dataset.from = edge.from;
        path.dataset.to = edge.to;
        layer.append(path);
      });

      markEdges();
    }

    function select(index, { reveal = false } = {}) {
      active = index;

      items.forEach((item, at) => {
        item.classList.toggle("is-active", at === index);
        nodes[at].setAttribute("aria-expanded", String(at === index));
      });

      if (index >= 0) {
        // The panel shows a copy of the node's own detail, which stays in place for phones.
        readerBody.innerHTML = items[index].querySelector("[data-graph-detail]").innerHTML;
        position.textContent = `${index + 1} of ${items.length}`;

        if (reveal) {
          nodes[index].scrollIntoView({
            block: "nearest",
            behavior: reducedMotion.matches ? "auto" : "smooth",
          });
        }
      }

      markEdges();
    }

    nodes.forEach((node, index) => {
      node.addEventListener("click", () => {
        // On a phone, tapping the open node closes it; the reading panel always shows one.
        select(index === active && !graphWide.matches ? -1 : index);
      });
    });

    // "Its parts", "Comes after" and "Leads to" jump to that node, from the panel or from a detail in place.
    graph.addEventListener("click", (event) => {
      const link = event.target instanceof Element ? event.target.closest("[data-graph-go]") : null;
      if (!link || !indexOf.has(link.dataset.graphGo)) return;

      event.preventDefault();
      select(indexOf.get(link.dataset.graphGo), { reveal: true });
    });

    const step = (offset) => (Math.max(active, 0) + offset + items.length) % items.length;
    graph.querySelector("[data-graph-prev]").addEventListener("click", () => select(step(-1), { reveal: true }));
    graph.querySelector("[data-graph-next]").addEventListener("click", () => select(step(1), { reveal: true }));

    reader.hidden = false;
    // The panel opens on the project itself; on a phone everything starts closed.
    if (graphWide.matches) select(0);
    draw();

    graphWide.addEventListener("change", () => {
      if (graphWide.matches && active < 0) select(0);
      draw();
    });

    // The nodes move when the canvas changes size or the web font arrives.
    if ("ResizeObserver" in window) {
      let frame = 0;
      new ResizeObserver(() => {
        window.cancelAnimationFrame(frame);
        frame = window.requestAnimationFrame(draw);
      }).observe(canvas);
    }
    if (document.fonts) document.fonts.ready.then(draw);
  });

  /* ------------------------------------------------- Mobile apps showcase */

  /** How long each app stays on the phone while the showcase cycles by itself. */
  const APP_CYCLE_MS = 4200;

  const showcase = document.querySelector("[data-app-showcase]");

  if (showcase) {
    const tabs = Array.from(showcase.querySelectorAll("[data-app-tab]"));
    // Everything that follows the selection: the card, the phone's screen and the floating icon.
    const followers = Array.from(
      showcase.querySelectorAll("[data-app-panel], [data-app-screen], [data-app-float]"),
    );
    const appOf = (element) =>
      element.dataset.appPanel || element.dataset.appScreen || element.dataset.appFloat;

    let active = tabs[0].dataset.appTab;

    // The cards become tab panels only now that the tabs can drive them.
    tabs.forEach((tab) => {
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tab.id);
    });

    function select(name, { focus = false } = {}) {
      active = name;

      tabs.forEach((tab) => {
        const selected = tab.dataset.appTab === name;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
        if (selected && focus) tab.focus();
      });

      followers.forEach((element) => {
        element.classList.toggle("is-active", appOf(element) === name);
      });
    }

    const step = (offset) => {
      const index = tabs.findIndex((tab) => tab.dataset.appTab === active);
      return tabs[(index + offset + tabs.length) % tabs.length].dataset.appTab;
    };

    // Cycles through the apps while the showcase is on screen, until the visitor picks one.
    let cycle = 0;
    let visitorChose = false;
    let paused = false;

    const stopCycle = () => {
      window.clearInterval(cycle);
      cycle = 0;
    };

    const takeOver = () => {
      visitorChose = true;
      stopCycle();
    };

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        takeOver();
        select(tab.dataset.appTab);
      });

      tab.addEventListener("keydown", (event) => {
        const offset = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!offset) return;

        event.preventDefault();
        takeOver();
        select(step(offset), { focus: true });
      });
    });

    if ("IntersectionObserver" in window && !reducedMotion.matches) {
      new IntersectionObserver(
        ([entry]) => {
          stopCycle();
          if (!entry.isIntersecting || visitorChose) return;

          cycle = window.setInterval(() => {
            if (!document.hidden && !paused) select(step(1));
          }, APP_CYCLE_MS);
        },
        { threshold: 0.35 },
      ).observe(showcase);

      // Reading or interacting holds the current app in place.
      showcase.addEventListener("pointerenter", () => (paused = true));
      showcase.addEventListener("pointerleave", () => (paused = false));
      showcase.addEventListener("focusin", () => (paused = true));
      showcase.addEventListener("focusout", () => (paused = false));
    }
  }

  /* -------------------------------------------------------- Scroll reveal */

  const REVEAL_SELECTOR =
    ".section-head, .section .glass-card, .profile-panel, .contact-option, .more-head, .phone-stage, .app-tabs";

  /** Delay between items that come into view together, for up to this many of them. */
  const REVEAL_STAGGER_MS = 70;
  const REVEAL_STAGGER_MAX = 5;

  /**
   * The `.reveal.is-revealed` transition in site.css, after the longest stagger,
   * with time for the title words and check marks that follow it.
   */
  const REVEAL_SETTLE_MS = 640 + REVEAL_STAGGER_MS * REVEAL_STAGGER_MAX + 1100;

  /** Wraps each word of an element's text in spans, so the words can rise in turn. */
  const splitWords = (element) => {
    const textNodes = [...element.childNodes].filter(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
    );
    let index = 0;
    textNodes.forEach((node) => {
      // One wrapper, so a flex heading treats the words as one item and keeps their spaces.
      const wrapper = document.createElement("span");
      wrapper.className = "title-text";
      node.textContent
        .trim()
        .split(/\s+/)
        .forEach((word, position) => {
          if (position > 0) wrapper.append(" ");
          const outer = document.createElement("span");
          const inner = document.createElement("span");
          outer.className = "title-word";
          inner.textContent = word;
          inner.style.setProperty("--w", String(index));
          index += 1;
          outer.append(inner);
          wrapper.append(outer);
        });
      node.replaceWith(wrapper);
    });
  };

  if ("IntersectionObserver" in window && !reducedMotion.matches) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry, index) => {
            const element = entry.target;
            const delay = Math.min(index, REVEAL_STAGGER_MAX) * REVEAL_STAGGER_MS;

            revealObserver.unobserve(element);
            element.style.setProperty("--reveal-delay", `${delay}ms`);
            element.classList.add("is-revealed");

            // Back to its own styles once it has arrived, so its hover and press transitions apply again.
            window.setTimeout(() => {
              element.classList.remove("reveal", "is-revealed");
              element.style.removeProperty("--reveal-delay");
            }, REVEAL_SETTLE_MS);
          });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.05 },
    );

    document.querySelectorAll(".section-title").forEach(splitWords);

    // Leave alone what is hidden, the app cards (the showcase shows one at a
    // time) and what is already on screen. Every position is read before any
    // class is added: alternating the two makes the browser recalculate styles
    // for each element, which is slow on phones.
    const viewportHeight = window.innerHeight;
    const toReveal = [...document.querySelectorAll(REVEAL_SELECTOR)].filter(
      (element) =>
        !element.closest("[hidden], .app-panels") &&
        element.getBoundingClientRect().top >= viewportHeight,
    );
    toReveal.forEach((element) => {
      element.classList.add("reveal");
      revealObserver.observe(element);
    });

    // Skill tags follow their card in, one after another.
    const skillList = document.querySelector(".skill-list");

    if (skillList && skillList.getBoundingClientRect().top >= window.innerHeight) {
      skillList.querySelectorAll(".chip").forEach((chip, index) => {
        chip.style.setProperty("--n", index);
      });
      skillList.classList.add("chips-pending");

      const chipObserver = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;

          chipObserver.disconnect();
          skillList.classList.replace("chips-pending", "chips-in");
        },
        { threshold: 0.15 },
      );
      chipObserver.observe(skillList);
    }
  }

  /* ------------------------------------------------- Footer: Let's build */

  const closingTitle = document.querySelector(".closing-title");

  if (closingTitle && "IntersectionObserver" in window && !reducedMotion.matches) {
    const textNode = [...closingTitle.childNodes].find(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
    );

    if (textNode) {
      const text = textNode.textContent;
      // Screen readers get the words whole; the letters are only for show.
      const spoken = document.createElement("span");
      spoken.className = "visually-hidden";
      spoken.textContent = text;
      const letters = document.createElement("span");
      letters.className = "closing-letters";
      letters.setAttribute("aria-hidden", "true");
      [...text].forEach((char, index) => {
        if (char === " ") {
          letters.append(" ");
          return;
        }
        const span = document.createElement("span");
        span.className = "closing-char";
        span.textContent = char;
        span.style.setProperty("--c", String(index));
        letters.append(span);
      });
      textNode.replaceWith(spoken, letters);
      closingTitle.style.setProperty("--chars", String(text.length));
      closingTitle.classList.add("is-pending");

      const closingObserver = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          closingObserver.disconnect();
          closingTitle.classList.replace("is-pending", "is-in");
        },
        { threshold: 0.5 },
      );
      closingObserver.observe(closingTitle);
    }
  }

  /* ----------------------------------------------------- Hire: the road */

  /** How long the road takes to draw from 01 to 04. */
  const ROAD_DRAW_MS = 2600;

  /** Radius of the road's corners, in pixels. */
  const ROAD_RADIUS = 28;

  const road = document.querySelector("[data-hire-road]");

  if (road) {
    const roadPaths = road.querySelectorAll(".hire-road-svg path");
    const roadSvg = road.querySelector(".hire-road-svg");
    const roadHead = road.querySelector(".hire-road-head");
    const roadSteps = [...road.querySelectorAll(".hire-step")];

    /** A path through the points, with rounded corners where it turns. */
    const roundedPath = (points) => {
      let d = `M ${points[0][0]} ${points[0][1]}`;
      for (let i = 1; i < points.length - 1; i += 1) {
        const [ax, ay] = points[i - 1];
        const [bx, by] = points[i];
        const [cx, cy] = points[i + 1];
        const inLength = Math.hypot(bx - ax, by - ay);
        const outLength = Math.hypot(cx - bx, cy - by);
        const r = Math.min(ROAD_RADIUS, inLength / 2, outLength / 2);
        if (r < 1) {
          d += ` L ${bx} ${by}`;
          continue;
        }
        const startX = bx - ((bx - ax) / inLength) * r;
        const startY = by - ((by - ay) / inLength) * r;
        const endX = bx + ((cx - bx) / outLength) * r;
        const endY = by + ((cy - by) / outLength) * r;
        d += ` L ${startX} ${startY} Q ${bx} ${by} ${endX} ${endY}`;
      }
      const [lx, ly] = points[points.length - 1];
      return `${d} L ${lx} ${ly}`;
    };

    const layoutRoad = () => {
      const box = road.getBoundingClientRect();
      if (box.width === 0) return;

      const centres = roadSteps.map((step) => {
        const r = step.querySelector(".hire-step-number").getBoundingClientRect();
        return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
      });

      // Two rows: after 02 the road runs on to the right edge, turns down, and comes back to 03.
      const twoRows = centres.length === 4 && centres[1][0] - centres[0][0] > 1;
      const turnX = box.width - 20;
      const route = twoRows
        ? [centres[0], centres[1], [turnX, centres[1][1]], [turnX, centres[2][1]], centres[2], centres[3]]
        : centres;
      const stepPoints = twoRows ? [0, 1, 4, 5] : centres.map((_, index) => index);

      const d = roundedPath(route);
      roadSvg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
      roadPaths.forEach((path) => path.setAttribute("d", d));
      const length = roadPaths[0].getTotalLength();
      road.style.setProperty("--road-length", String(length));
      if (roadHead) roadHead.style.offsetPath = `path("${d}")`;

      // Each step appears when the road reaches it (corners counted as straight: close enough).
      let travelled = 0;
      const distances = route.map((point, index) => {
        if (index > 0) travelled += Math.hypot(point[0] - route[index - 1][0], point[1] - route[index - 1][1]);
        return travelled;
      });
      roadSteps.forEach((step, index) => {
        const delay = (distances[stepPoints[index]] / travelled) * ROAD_DRAW_MS;
        step.style.setProperty("--step-delay", `${Math.round(delay)}ms`);
      });
    };

    road.style.setProperty("--road-ms", `${ROAD_DRAW_MS}ms`);
    layoutRoad();
    if ("ResizeObserver" in window) new ResizeObserver(layoutRoad).observe(road);
    // The font swapping in moves the numbers.
    document.fonts?.ready.then(layoutRoad);

    if ("IntersectionObserver" in window && !reducedMotion.matches) {
      road.classList.add("is-pending");
      const roadObserver = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          roadObserver.disconnect();
          layoutRoad();
          road.classList.add("is-drawn");
        },
        { threshold: 0.35 },
      );
      roadObserver.observe(road);
    } else {
      road.classList.add("is-drawn", "no-motion");
    }
  }

  /* -------------------------------------------------------- Stat counters */

  /** How long a number takes to count up to its value. */
  const COUNT_DURATION_MS = 1100;

  const counters = Array.from(document.querySelectorAll("[data-count]"));

  if (counters.length > 0 && "IntersectionObserver" in window && !reducedMotion.matches) {
    const countObserver = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry) => {
            const element = entry.target;
            const target = Number(element.dataset.count);
            const startedAt = performance.now();

            countObserver.unobserve(element);

            const step = (now) => {
              const progress = Math.min((now - startedAt) / COUNT_DURATION_MS, 1);
              // Ease out: quick at first, settling onto the final value.
              const eased = 1 - (1 - progress) ** 3;

              element.textContent = String(Math.round(target * eased));
              if (progress < 1) window.requestAnimationFrame(step);
            };
            window.requestAnimationFrame(step);
          });
      },
      { threshold: 0.6 },
    );

    counters.forEach((element) => countObserver.observe(element));
  }

  /* --------------------------------------------------------- Contact form */

  const NAME_MIN = 2;
  const NAME_MAX = 80;
  const MESSAGE_MIN = 10;
  const MESSAGE_MAX = 2000;
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const validators = {
    name(value) {
      const trimmed = value.trim();
      if (!trimmed) return "Name is required.";
      if (trimmed.length < NAME_MIN) return `Name must be at least ${NAME_MIN} characters.`;
      if (trimmed.length > NAME_MAX) return `Name must be ${NAME_MAX} characters or fewer.`;
      return "";
    },
    email(value) {
      const trimmed = value.trim();
      if (!trimmed) return "Email address is required.";
      if (!EMAIL_PATTERN.test(trimmed)) return "Enter a valid email address.";
      return "";
    },
    message(value) {
      const trimmed = value.trim();
      if (!trimmed) return "Message is required.";
      if (trimmed.length < MESSAGE_MIN) {
        return `Message must be at least ${MESSAGE_MIN} characters.`;
      }
      if (trimmed.length > MESSAGE_MAX) {
        return `Message must be ${MESSAGE_MAX} characters or fewer.`;
      }
      return "";
    },
  };

  const form = document.querySelector("[data-contact-form]");

  if (form) {
    const fieldNames = Object.keys(validators);
    const submitButton = form.querySelector("[type='submit']");
    const submitLabel = submitButton.textContent;
    const errorBanner = form.querySelector("[data-form-error]");
    const errorBannerText = form.querySelector("[data-form-error-text]");
    const successCard = document.querySelector("[data-form-success]");
    const messageCount = form.querySelector("[data-message-count]");
    const touched = new Set();

    const input = (name) => form.elements.namedItem(name);

    // Validation and its messages are handled here instead of by the browser.
    form.noValidate = true;

    function showFieldError(name, message) {
      const field = input(name);
      const error = document.getElementById(`${field.id}-error`);

      field.classList.toggle("form-input-invalid", Boolean(message));
      error.textContent = message;
      error.hidden = !message;

      if (message) {
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-describedby", error.id);
      } else {
        field.removeAttribute("aria-invalid");
        field.removeAttribute("aria-describedby");
      }
    }

    /** Returns true when the field is valid. */
    function validateField(name) {
      const message = validators[name](input(name).value);
      showFieldError(name, message);
      return !message;
    }

    function showFormError(message) {
      errorBannerText.textContent = message;
      errorBanner.hidden = false;
      errorBanner.classList.add("form-status-enter");
      errorBanner.focus();
    }

    function setSubmitting(submitting) {
      form.setAttribute("aria-busy", String(submitting));
      submitButton.disabled = submitting;
      submitButton.textContent = submitting ? "Sending…" : submitLabel;
      fieldNames.forEach((name) => {
        input(name).disabled = submitting;
      });
    }

    function updateMessageCount() {
      messageCount.textContent = `${input("message").value.trim().length}/${MESSAGE_MAX}`;
    }

    messageCount.hidden = false;
    updateMessageCount();

    fieldNames.forEach((name) => {
      const field = input(name);

      field.addEventListener("blur", () => {
        touched.add(name);
        validateField(name);
      });

      field.addEventListener("input", () => {
        errorBanner.hidden = true;
        if (name === "message") updateMessageCount();
        if (touched.has(name)) validateField(name);
      });
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      errorBanner.hidden = true;

      fieldNames.forEach((name) => touched.add(name));
      const invalid = fieldNames.filter((name) => !validateField(name));
      if (invalid.length > 0) {
        input(invalid[0]).focus();
        return;
      }

      // Netlify adds this field with its reCAPTCHA widget on the deployed site.
      const captcha = form.querySelector("[name='g-recaptcha-response']");
      if (captcha && !captcha.value) {
        showFormError("Please complete the reCAPTCHA check, then send your message again.");
        return;
      }

      input("name").value = input("name").value.trim();
      input("email").value = input("email").value.trim();
      input("message").value = input("message").value.trim();

      // Read the fields before they are disabled: disabled fields are left out of FormData.
      const body = new URLSearchParams(new FormData(form)).toString();
      setSubmitting(true);

      try {
        // Netlify intercepts form POSTs on any path of the site.
        const response = await fetch(window.location.pathname, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body,
        });

        if (!response.ok) throw new Error(`Form submission failed: ${response.status}`);

        form.reset();
        form.hidden = true;
        successCard.hidden = false;
        successCard.classList.add("form-status-enter");
        successCard.querySelector("h3").focus();
      } catch {
        setSubmitting(false);
        showFormError(
          "Something went wrong while submitting the form. Please check your connection and try again.",
        );
      }
    });
  }

  /* ------------------------------------ Scroll: progress bar and back to top */

  /** How far the page scrolls before the back-to-top button appears. */
  const BACK_TO_TOP_OFFSET = 600;

  /** How far the page scrolls before the header turns into a floating pill. */
  const HEADER_PILL_OFFSET = 24;

  const backToTop = document.querySelector("[data-back-to-top]");
  const progressBar = document.querySelector("[data-scroll-progress]");
  const siteHeader = document.querySelector(".site-header");

  if (backToTop || progressBar || siteHeader) {
    let ticking = false;

    const update = () => {
      ticking = false;

      if (backToTop) backToTop.dataset.visible = String(window.scrollY > BACK_TO_TOP_OFFSET);
      if (siteHeader) siteHeader.classList.toggle("is-scrolled", window.scrollY > HEADER_PILL_OFFSET);

      if (progressBar) {
        const scrollable = root.scrollHeight - window.innerHeight;
        const progress = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0;
        progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
    };

    const schedule = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    // The page's height changes with its width.
    window.addEventListener("resize", schedule);

    update();
  }

  /* ----------------------------------------------------------------- Year */

  const year = document.querySelector("[data-year]");
  if (year) year.textContent = String(new Date().getFullYear());
})();
