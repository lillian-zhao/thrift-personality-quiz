/* =============================================================
   Secondhand Shopper Personality Quiz — app / UI logic
   ============================================================= */

// Placeholder until the quiz collects a name.
const USER_NAME = "thrifter";

const CTA_COPY = {
  statBig: "Up to 42%",
  statText:
    "lower climate impact per wear when you buy second-hand instead of new, and up to 53% less water stress.",
  statSource:
    "Source: Klooster et al., Journal of Circular Economy (life cycle assessment of t-shirts, dresses, trousers & sweaters).",
};

const AFFINITY_ORDER = [
  "vinted",
  "depop",
  "ebay",
  "fbmarketplace",
  "poshmark",
  "vestiaire",
  "realreal",
  "grailed",
  "thredup",
  "beni",
];

// Spoke length (0–1) for a platform's ratio (raw ÷ max). `top` is the person's
// highest ratio. The top spoke lands on √top and every other spoke is scaled by
// the same divisor, so the chart fills out without distorting the proportions.
function affinityRadius(ratio, top) {
  return top ? ratio / Math.sqrt(top) : 0;
}

const AFFINITY_LABELS = {
  vinted: "Vinted",
  depop: "Depop",
  ebay: "eBay",
  fbmarketplace: "Facebook",
  poshmark: "Poshmark",
  vestiaire: "Vestiaire",
  realreal: "RealReal",
  grailed: "Grailed",
  thredup: "ThredUp",
  beni: "Beni",
};

(function () {
  const { RESULTS, QUESTIONS, scoreQuiz } = window.QUIZ;

  function stripEmoji(text) {
    return String(text || "")
      .replace(/\p{Extended_Pictographic}|\p{Emoji_Presentation}/gu, "")
      .trim();
  }

  // Fisher-Yates shuffle (returns a new array)
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // A fresh run: questions in random order, each with its answers in random order.
  // Option objects are reused, so scoring and selection checks still match.
  function newRun() {
    return {
      index: 0,
      questions: shuffle(QUESTIONS).map((q) => ({ ...q, options: shuffle(q.options) })),
      answers: new Array(QUESTIONS.length).fill(null),
    };
  }

  const state = newRun();

  const screens = {
    start: document.getElementById("screen-start"),
    quiz: document.getElementById("screen-quiz"),
    story: document.getElementById("screen-story"),
  };

  const el = {
    progressBar: document.getElementById("progress-bar"),
    counter: document.getElementById("q-counter"),
    title: document.getElementById("q-title"),
    options: document.getElementById("options"),
    questionCard: document.getElementById("question-card"),
    btnBack: document.getElementById("btn-back"),
    app: document.getElementById("app"),
    // story
    story: document.getElementById("story"),
    storyProgress: document.getElementById("story-progress"),
    storyViewport: document.getElementById("story-viewport"),
    storyPause: document.getElementById("story-pause"),
    storyClose: document.getElementById("story-close"),
    storyPrev: document.getElementById("story-prev"),
    storyNext: document.getElementById("story-next"),
    shareStatus: document.getElementById("share-status"),
  };

  let lastResult = null;

  function show(name) {
    Object.values(screens).forEach((s) => s.classList.remove("is-active"));
    screens[name].classList.add("is-active");
    el.app.classList.toggle("app--story", name === "story");
    document.body.classList.toggle("is-story", name === "story");
    if (name !== "story") story.stop();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- quiz ---------------- */

  function renderQuestion() {
    const q = state.questions[state.index];
    const total = state.questions.length;

    el.counter.textContent = `Question ${state.index + 1} of ${total}`;
    el.progressBar.style.width = `${(state.index / total) * 100}%`;
    el.title.textContent = q.title;

    el.options.innerHTML = "";
    q.options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.className = "option";
      btn.type = "button";
      if (state.answers[state.index] === opt) btn.classList.add("is-selected");
      btn.innerHTML = `<span class="option__dot"></span><span class="option__text"></span>`;
      btn.querySelector(".option__text").textContent = opt.text;
      btn.addEventListener("click", () => choose(opt, btn));
      el.options.appendChild(btn);
    });

    el.btnBack.disabled = state.index === 0;
    el.questionCard.classList.remove("pop");
    void el.questionCard.offsetWidth;
    el.questionCard.classList.add("pop");
  }

  function choose(opt, btn) {
    state.answers[state.index] = opt;
    [...el.options.children].forEach((c) => c.classList.remove("is-selected"));
    if (btn) btn.classList.add("is-selected");

    setTimeout(() => {
      if (state.index < state.questions.length - 1) {
        state.index++;
        renderQuestion();
      } else {
        finish();
      }
    }, 260);
  }

  function back() {
    if (state.index > 0) {
      state.index--;
      renderQuestion();
    }
  }

  /* ---------------- DOM helpers ---------------- */

  // h("p", { class: "x", anim: "rise", d: 2 }, "text" | Node | [children])
  function h(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === "anim") node.dataset.anim = v;
      else if (k === "d") node.style.setProperty("--d", v);
      else if (k === "on") Object.entries(v).forEach(([ev, fn]) => node.addEventListener(ev, fn));
      else node.setAttribute(k, v);
    });
    [].concat(children == null ? [] : children).forEach((c) => {
      if (c == null || c === false) return;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    });
    return node;
  }

  // Splits a line into words that pop in one after another, starting at delay `d`.
  function punch(text, d = 0) {
    return String(text)
      .split(/\s+/)
      .filter(Boolean)
      .flatMap((word, i) => [i ? " " : null, h("span", { class: "word", anim: "pop", d: d + i * 0.6 }, word)])
      .filter(Boolean);
  }

  function hero(data, cls) {
    if (data.heroImage) {
      return h("img", { class: `hero ${cls || ""}`, src: data.heroImage, alt: data.alias });
    }
    return h("span", { class: `hero hero--emoji ${cls || ""}`, role: "img", "aria-label": data.alias }, data.emoji || "✨");
  }

  function label(num, text, d) {
    return h("p", { class: "slide__label", anim: "rise", d }, [h("span", null, `(${num})`), h("span", null, text)]);
  }

  // Overview copy -> a short headline (first sentence) plus one line per remaining
  // sentence, so the slide reads in scannable pieces instead of a paragraph.
  // Splits copy into sentences, including ones that end inside a quote:
  // `…feels "impressive enough." Perfectionism…` -> two sentences.
  function sentencesOf(text) {
    return String(text || "")
      .trim()
      .split(/(?<=[.!?]["”]?)\s+(?=["“]?[A-Z])/)
      .filter(Boolean);
  }

  function overviewParts(text) {
    const sentences = sentencesOf(text);
    let headline = (sentences[0] || "").replace(/[.!?]+$/, "");
    if (headline.split(/\s+/).length > 8) {
      const cut = [" — ", ", "]
        .map((sep) => headline.indexOf(sep))
        .filter((i) => i > 0)
        .sort((a, b) => a - b)[0];
      if (cut) headline = headline.slice(0, cut);
    }
    return { headline, lines: sentences.slice(1) };
  }

  // "Your strengths" / "Your weaknesses": one row per sentence with a +/− marker.
  function traitSlide(kind, title, marker, text) {
    return {
      id: kind,
      theme: kind,
      duration: readingTime(text),
      render: () =>
        h("div", { class: "slide__stack" }, [
          h("h2", { class: "slide__heading", anim: "rise", d: 0 }, [
            title,
            h("span", { class: "gold-underscore" }, "_"),
          ]),
          h(
            "ul",
            { class: `bullets bullets--traits bullets--${kind}` },
            sentencesOf(text).map((sentence, i) =>
              h("li", { anim: "line", d: 2 + i * 3 }, [
                h("span", { class: "bullets__n", "aria-hidden": "true" }, marker),
                sentence,
              ])
            )
          ),
        ]),
    };
  }

  function readingTime(...texts) {
    const words = texts.join(" ").split(/\s+/).length;
    return Math.min(14000, Math.max(5000, 2500 + words * 220));
  }

  /* ---------------- affinity chart ---------------- */

  // Icon slot for a compatible platform: its iconImage once art exists,
  // otherwise a dashed placeholder box.
  function compatIcon(rd) {
    if (rd.iconImage) return h("img", { class: "compat-card__icon", src: rd.iconImage, alt: "" });
    return h("span", { class: "compat-card__icon compat-card__icon--placeholder", "aria-hidden": "true" }, "icon");
  }

  // Short description for the back of a compatible-platform card: the platform's
  // compatBlurb, or else the lead clause of its platformUnique copy.
  function briefPlatform(rd) {
    if (rd.compatBlurb) return rd.compatBlurb;
    let text = String(rd.platformUnique || "").split(/ — |: /)[0].replace(/[.,;]+$/, "");
    if (text.split(/\s+/).length > 14) text = text.split(/ that | so /)[0];
    return text ? `${text}.` : "";
  }

  // Compatible-platform card: tap to flip between the icon/name and a brief
  // description. Flipping pauses the story so there's time to read the back.
  function compatCard(rd, name, d) {
    const card = h(
      "button",
      { class: "compat-card", type: "button", anim: "pop", d, "aria-pressed": "false", "aria-label": `${name}: show description` },
      h("span", { class: "compat-card__inner" }, [
        h("span", { class: "compat-card__face compat-card__face--front" }, [
          compatIcon(rd),
          h("span", { class: "compat-card__site" }, name),
          h("span", { class: "compat-card__alias" }, stripEmoji(rd.alias)),
          h("span", { class: "compat-card__hint", "aria-hidden": "true" }, "tap to flip ↻"),
        ]),
        h("span", { class: "compat-card__face compat-card__face--back" }, [
          h("span", { class: "compat-card__back-site" }, name),
          h("span", { class: "compat-card__desc" }, briefPlatform(rd)),
        ]),
      ])
    );
    card.addEventListener("click", () => {
      const flipped = card.classList.toggle("is-flipped");
      card.setAttribute("aria-pressed", String(flipped));
      card.setAttribute("aria-label", flipped ? `${name}: ${briefPlatform(rd)} Show name` : `${name}: show description`);
      if (flipped) story.setPaused(true);
    });
    return card;
  }

  function affinityChartSvg(ranked, topKey, compatKeys = []) {
    const size = 360;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = 110;
    const n = AFFINITY_ORDER.length;
    const ratios = Object.fromEntries(ranked.map((r) => [r.key, r.ratio]));
    const topRatio = Math.max(...ranked.map((r) => r.ratio));

    function point(i, r) {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
    }

    const rings = [0.25, 0.5, 0.75, 1]
      .map((t) => {
        const pts = AFFINITY_ORDER.map((_, i) => point(i, maxR * t).join(",")).join(" ");
        return `<polygon points="${pts}" fill="none" stroke="#111" stroke-opacity="0.18" stroke-width="1" />`;
      })
      .join("");

    const axes = AFFINITY_ORDER.map((_, i) => {
      const [x, y] = point(i, maxR);
      return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#111" stroke-opacity="0.2" stroke-width="1" />`;
    }).join("");

    const shapePts = AFFINITY_ORDER.map((key, i) => {
      const ratio = Math.max(0.08, Math.min(1, affinityRadius(ratios[key] || 0, topRatio)));
      return point(i, maxR * ratio).join(",");
    }).join(" ");

    const labels = AFFINITY_ORDER.map((key, i) => {
      const [x, y] = point(i, maxR + 28);
      const cls = key === topKey ? " is-active" : compatKeys.includes(key) ? " is-compat" : "";
      return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" class="affinity-label${cls}">${AFFINITY_LABELS[key]}</text>`;
    }).join("");

    return `
      <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Platform affinity chart">
        ${rings}
        ${axes}
        <polygon class="affinity-shape" pathLength="1" points="${shapePts}" />
        ${labels}
      </svg>
    `;
  }

  /* ---------------- slides ---------------- */

  // Counts the first number in `text` up from 0, keeping the words around it.
  function countUp(node, text, ms = 1400) {
    const m = String(text).match(/(\d+(?:\.\d+)?)/);
    if (!m) {
      node.textContent = text;
      return () => {};
    }
    const target = parseFloat(m[1]);
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + m[1].length);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const t0 = performance.now() + 300;
    const tick = (now) => {
      const p = reduce ? 1 : Math.min(1, Math.max(0, (now - t0) / ms));
      const eased = 1 - Math.pow(1 - p, 3);
      node.textContent = `${before}${Math.round(target * eased)}${after}`;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }

  function buildSlides(data, ranked) {
    const alias = stripEmoji(data.alias);
    const shortSite = AFFINITY_LABELS[ranked[0].key] || data.site;

    return [
      // 0 — transition: loading beat
      {
        id: "loading",
        theme: "loading",
        duration: 2800,
        render: () =>
          h("div", { class: "slide__center" }, [
            h("p", { class: "slide__display slide__display--md" }, punch("One moment please")),
            h("p", { class: "slide__sub", anim: "rise", d: 3 }, "we're sorting through your finds"),
            h("div", { class: "loader", anim: "rise", d: 4, "aria-hidden": "true" }, [
              h("span"),
              h("span"),
              h("span"),
            ]),
          ]),
      },

      // 1 — hi + hero
      {
        id: "hello",
        theme: "hello",
        duration: 4500,
        render: () =>
          h("div", { class: "slide__center" }, [
            h("div", { class: "hero-wrap", anim: "zoom", d: 0 }, hero(data, "hero--bob")),
            h("p", { class: "slide__display" }, [
              ...punch(`Hi ${USER_NAME}`, 2),
              h("span", { class: "gold-underscore", anim: "pop", d: 4 }, "_"),
            ]),
            h("p", { class: "slide__sub", anim: "rise", d: 6 }, "your thrift type is ready. let's unwrap it."),
          ]),
      },

      // 2 — environment fact
      {
        id: "impact",
        theme: "impact",
        duration: 7500,
        render: () => {
          const big = h("p", { class: "slide__stat", anim: "zoom", d: 1 }, CTA_COPY.statBig);
          const node = h("div", { class: "slide__stack" }, [
            h("p", { class: "slide__kicker", anim: "rise", d: 0 }, "shopping secondhand like you means…"),
            big,
            h("p", { class: "slide__body slide__body--lg", anim: "rise", d: 5 }, CTA_COPY.statText),
            h("p", { class: "slide__source", anim: "rise", d: 8 }, CTA_COPY.statSource),
          ]);
          node._enter = () => countUp(big, CTA_COPY.statBig);
          return node;
        },
      },

      // 3 — transition: build-up
      {
        id: "says-a-lot",
        theme: "transition",
        duration: 3400,
        render: () =>
          h("div", { class: "slide__center" }, [
            h("p", { class: "slide__display slide__display--md" }, punch("The way you shop says a lot about you…")),
          ]),
      },

      // 4 — personality pt.1
      {
        id: "type",
        theme: "type",
        duration: readingTime(data.blurb),
        render: () =>
          h("div", { class: "slide__stack" }, [
            h("p", { class: "slide__kicker", anim: "rise", d: 0 }, "you are"),
            h("h2", { class: "slide__title", anim: "zoom", d: 1 }, [
              alias,
              h("span", { class: "gold-underscore" }, "_"),
            ]),
            h(
              "div",
              { class: "tags" },
              (data.tags || []).map((t, i) => h("span", { class: "tag", anim: "pop", d: 4 + i }, t))
            ),
            h("p", { class: "slide__body slide__body--lg", anim: "rise", d: 8 }, data.blurb),
          ]),
      },

      // 5 — personality pt.2
      {
        id: "overview",
        theme: "overview",
        duration: readingTime(data.overview),
        render: () => {
          const { headline, lines } = overviewParts(data.overview);
          return h("div", { class: "slide__stack" }, [
            label(1, "what that says about you", 0),
            h("h2", { class: "slide__headline", anim: "zoom", d: 1 }, [
              // the pixel font leaves a wide gap after apostrophes, so tighten them
              ...headline.split("'").flatMap((part, i) => [i ? h("span", { class: "apos" }, "’") : null, part]),
              h("span", { class: "gold-underscore" }, "_"),
            ]),
            h(
              "div",
              { class: "overview-lines" },
              lines.map((line, i) => h("p", { class: "slide__body slide__body--lg", anim: "rise", d: 4 + i * 3 }, line))
            ),
          ]);
        },
      },

      // 6, 7 — your strengths / your weaknesses
      traitSlide("strengths", "Your strengths", "+", data.strengths),
      traitSlide("weaknesses", "Your weaknesses", "−", data.weaknesses),

      // 8 — transition: tap to reveal
      {
        id: "reveal",
        theme: "reveal",
        duration: 2600, // runs only after the card is revealed
        waitForTap: true,
        render: () => {
          const card = h(
            "button",
            { class: "reveal-card", type: "button", anim: "zoom", d: 3, "aria-label": "Reveal your platform" },
            [
              h("span", { class: "reveal-card__inner" }, [
                h("span", { class: "reveal-card__face reveal-card__face--front" }, [
                  h("span", { class: "reveal-card__q" }, "?"),
                  h("span", { class: "reveal-card__hint" }, "tap to reveal"),
                ]),
                h("span", { class: "reveal-card__face reveal-card__face--back" }, [
                  h("span", { class: "reveal-card__site" }, shortSite),
                ]),
              ]),
            ]
          );
          return h("div", { class: "slide__center" }, [
            h("p", { class: "slide__display slide__display--md" }, punch("And one platform shops just like you")),
            card,
          ]);
        },
      },

      // 9 — platform description
      {
        id: "platform",
        theme: "platform",
        duration: readingTime(data.platformUnique),
        render: () =>
          h("div", { class: "slide__stack" }, [
            h("p", { class: "slide__kicker", anim: "rise", d: 0 }, "your platform of choice is:"),
            h("h2", { class: "slide__title slide__title--site", anim: "zoom", d: 1 }, [
              data.site,
              h("span", { class: "gold-underscore" }, "_"),
            ]),
            h("p", { class: "slide__quote", anim: "rise", d: 5 }, data.platformUnique),
          ]),
      },

      // 10 — platform bullets, line by line
      {
        id: "why",
        theme: "why",
        duration: 3000 + (data.platformBullets || []).length * 1300,
        render: () =>
          h("div", { class: "slide__stack" }, [
            label(2, `why ${shortSite} fits`, 0),
            h(
              "ul",
              { class: "bullets" },
              (data.platformBullets || []).map((b, i) =>
                h("li", { anim: "line", d: 2 + i * 3 }, [h("span", { class: "bullets__n" }, `0${i + 1}`), b])
              )
            ),
          ]),
      },

      // 11 — pentagram: most compatible fits + affinity chart
      {
        id: "pentagram",
        theme: "pentagram",
        duration: 7000,
        render: () => {
          const compat = (data.compatible || []).filter((k) => RESULTS[k]);
          const chart = h("div", { class: "affinity-chart", anim: "draw", d: 7 });
          chart.innerHTML = affinityChartSvg(ranked, ranked[0].key, compat);
          return h("div", { class: "slide__stack slide__stack--tight" }, [
            compat.length ? label(3, "most compatible with", 0) : null,
            compat.length
              ? h(
                  "div",
                  { class: "compat-cards", anim: "rise", d: 1 },
                  compat.map((k, i) => compatCard(RESULTS[k], AFFINITY_LABELS[k] || RESULTS[k].site, 2 + i * 2))
                )
              : null,
            label(4, "you also lean towards", 6),
            chart,
          ]);
        },
      },

      // 12 — summary CTA + share
      {
        id: "summary",
        theme: "summary",
        duration: null,
        render: () =>
          h("div", { class: "slide__stack slide__stack--summary" }, [
            h("p", { class: "slide__kicker", anim: "rise", d: 0 }, "your platform:"),
            h("h2", { class: "slide__title slide__title--sm", anim: "rise", d: 1 }, [
              data.site,
              h("span", { class: "gold-underscore" }, "_"),
            ]),
            h("div", { class: "hero-wrap hero-wrap--sm", anim: "zoom", d: 2 }, hero(data)),
            h("p", { class: "summary__alias", anim: "rise", d: 3 }, alias),
            h("p", { class: "slide__quote slide__quote--sm", anim: "rise", d: 4 }, data.platformUnique),
            h("div", { class: "summary__actions", anim: "rise", d: 6 }, [
              h(
                "a",
                {
                  class: "take-me",
                  href: data.url || "#",
                  target: "_blank",
                  rel: "noopener noreferrer",
                  "aria-label": `Find your first 3 pieces on ${data.site}`,
                },
                [
                  h("img", { class: "take-me__ticket", src: "assets/take-me-ticket.png", alt: "" }),
                  h("span", { class: "take-me__text" }, "Take Me"),
                ]
              ),
              h("p", { class: "summary__cta-caption" }, `find your first 3 pieces on ${data.site}`),
              h("button", { class: "btn summary__share", type: "button", on: { click: share } }, "Share this story"),
              h("div", { class: "summary__row" }, [
                h("button", { class: "btn btn--ghost", type: "button", on: { click: () => story.go(0) } }, "Replay"),
                h("button", { class: "btn btn--ghost", type: "button", on: { click: restart } }, "Retake quiz"),
              ]),
            ]),
          ]),
      },
    ];
  }

  /* ---------------- story player ---------------- */

  const story = (() => {
    let slides = [];
    let index = 0;
    let current = null; // { node, slide, cleanup }
    let timer = 0;
    let remaining = 0;
    let startedAt = 0;
    let paused = false;
    let revealed = false;
    let active = false;

    function segFill(i) {
      return el.storyProgress.children[i] && el.storyProgress.children[i].firstElementChild;
    }

    function buildProgress() {
      el.storyProgress.innerHTML = "";
      slides.forEach(() => el.storyProgress.append(h("span", { class: "story__seg" }, h("span"))));
    }

    function paintProgress() {
      slides.forEach((_, i) => {
        const fill = segFill(i);
        fill.className = i < index ? "is-done" : "";
      });
    }

    function runFill(ms) {
      const fill = segFill(index);
      fill.className = "";
      void fill.offsetWidth;
      fill.style.setProperty("--seg-ms", `${ms}ms`);
      fill.className = "is-running";
      fill.style.animationPlayState = paused ? "paused" : "running";
    }

    function clearTimer() {
      clearTimeout(timer);
      timer = 0;
    }

    function schedule(ms) {
      clearTimer();
      remaining = ms;
      startedAt = performance.now();
      runFill(ms);
      if (!paused) timer = setTimeout(next, ms);
    }

    function go(i, dir = 1) {
      if (!slides.length) return;
      // Moving to another slide resumes playback; otherwise the new slide's
      // entrance animations would stay frozen (invisible) while paused.
      setPaused(false);
      index = Math.max(0, Math.min(slides.length - 1, i));
      const slide = slides[index];
      revealed = false;
      clearTimer();

      if (current) {
        const old = current;
        if (old.cleanup) old.cleanup();
        old.node.classList.remove("is-in");
        old.node.classList.add(dir > 0 ? "is-out" : "is-out-back");
        setTimeout(() => old.node.remove(), 450);
      }

      const node = h("section", { class: `slide slide--${slide.theme}`, "aria-label": `Slide ${index + 1} of ${slides.length}` });
      node.append(slide.render());
      el.storyViewport.append(node);
      el.story.dataset.slide = String(index % 4);
      el.story.dataset.theme = slide.theme;
      void node.offsetWidth;
      node.classList.add("is-in", dir > 0 ? "from-next" : "from-prev");

      const content = node.firstElementChild;
      const cleanup = content && content._enter ? content._enter() : null;
      current = { node, slide, cleanup };

      const card = node.querySelector(".reveal-card");
      if (card) card.addEventListener("click", (e) => { e.stopPropagation(); reveal(); });

      paintProgress();
      if (slide.duration == null) {
        segFill(index).className = "is-done";
      } else if (!slide.waitForTap) {
        schedule(slide.duration);
      }

      el.storyPrev.disabled = index === 0;
      el.storyNext.disabled = index === slides.length - 1;
    }

    function reveal() {
      if (revealed || !current) return;
      revealed = true;
      const card = current.node.querySelector(".reveal-card");
      if (card) {
        card.classList.add("is-revealed");
        card.setAttribute("aria-label", `Your platform: ${card.querySelector(".reveal-card__site").textContent}`);
      }
      schedule(current.slide.duration);
    }

    function next() {
      if (!current) return;
      if (current.slide.waitForTap && !revealed) return reveal();
      if (index < slides.length - 1) go(index + 1, 1);
    }

    function prev() {
      if (index > 0) go(index - 1, -1);
      else go(0, -1);
    }

    function setPaused(p) {
      if (!active || paused === p) return;
      paused = p;
      el.story.classList.toggle("is-paused", p);
      el.storyPause.textContent = p ? "▶" : "❚❚";
      el.storyPause.setAttribute("aria-label", p ? "Play story" : "Pause story");
      const fill = segFill(index);
      if (fill) fill.style.animationPlayState = p ? "paused" : "running";
      if (p) {
        if (timer) {
          clearTimer();
          remaining -= performance.now() - startedAt;
        }
      } else if (fill && fill.classList.contains("is-running") && remaining > 0) {
        startedAt = performance.now();
        timer = setTimeout(next, remaining);
      }
    }

    function start(list) {
      stop();
      slides = list;
      active = true;
      paused = false;
      el.story.classList.remove("is-paused");
      el.storyPause.textContent = "❚❚";
      el.storyViewport.innerHTML = "";
      buildProgress();
      go(0);
    }

    function stop() {
      clearTimer();
      if (current && current.cleanup) current.cleanup();
      current = null;
      active = false;
    }

    return {
      start,
      stop,
      go: (i) => go(i, i >= index ? 1 : -1),
      next,
      prev,
      setPaused,
      isPaused: () => paused,
      isActive: () => active,
    };
  })();

  // Tap left third = back, right two-thirds = forward. Press and hold = pause.
  (function wireStoryGestures() {
    let holdTimer = 0;
    let held = false;

    function isInteractive(target) {
      return target.closest("a, button, input, label");
    }

    el.storyViewport.addEventListener("pointerdown", (e) => {
      if (isInteractive(e.target)) return;
      held = false;
      holdTimer = setTimeout(() => {
        held = true;
        story.setPaused(true);
      }, 220);
    });

    const release = () => {
      clearTimeout(holdTimer);
      if (held) story.setPaused(false);
    };
    el.storyViewport.addEventListener("pointerup", release);
    el.storyViewport.addEventListener("pointercancel", release);
    el.storyViewport.addEventListener("pointerleave", release);

    el.storyViewport.addEventListener("click", (e) => {
      if (isInteractive(e.target)) return;
      if (held) {
        held = false;
        return;
      }
      const rect = el.storyViewport.getBoundingClientRect();
      if (e.clientX - rect.left < rect.width / 3) story.prev();
      else story.next();
    });

    el.storyViewport.addEventListener("contextmenu", (e) => e.preventDefault());

    el.storyPrev.addEventListener("click", () => story.prev());
    el.storyNext.addEventListener("click", () => story.next());
    el.storyPause.addEventListener("click", () => story.setPaused(!story.isPaused()));
    el.storyClose.addEventListener("click", () => {
      Object.assign(state, newRun());
      lastResult = null;
      show("start");
    });

    document.addEventListener("keydown", (e) => {
      if (!story.isActive()) return;
      if (e.key === "ArrowRight") story.next();
      else if (e.key === "ArrowLeft") story.prev();
      else if (e.key === "Escape") el.storyClose.click();
      else if (e.key === " " && !isInteractive(e.target)) {
        e.preventDefault();
        story.setPaused(!story.isPaused());
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && story.isActive()) story.setPaused(true);
    });
  })();

  /* ---------------- results ---------------- */

  function showResults(ranked) {
    const data = RESULTS[ranked[0].key];
    lastResult = data;
    show("story");
    story.start(buildSlides(data, ranked));
  }

  function finish() {
    el.progressBar.style.width = "100%";
    showResults(scoreQuiz(state.answers));
  }

  async function share() {
    if (!lastResult) return;
    const text = `I'm "${lastResult.alias}" ${lastResult.emoji} — my secondhand shopper type! My platform match is ${lastResult.site}. What's yours?`;
    const url = window.location.href.split("?")[0];

    try {
      if (navigator.share) {
        await navigator.share({ title: "My Secondhand Shopper Type", text, url });
        return;
      }
    } catch (e) {
      /* cancelled */
    }

    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      flashShare("Copied to clipboard! Paste it anywhere 📋");
    } catch (e) {
      flashShare(text);
    }
  }

  function flashShare(msg) {
    el.shareStatus.textContent = msg;
    el.shareStatus.hidden = false;
    setTimeout(() => (el.shareStatus.hidden = true), 4000);
  }

  function restart() {
    Object.assign(state, newRun());
    lastResult = null;
    renderQuestion();
    show("quiz");
  }

  document.getElementById("btn-start").addEventListener("click", () => {
    renderQuestion();
    show("quiz");
  });
  el.btnBack.addEventListener("click", back);
  document.getElementById("btn-restart-top").addEventListener("click", () => {
    Object.assign(state, newRun());
    lastResult = null;
    show("start");
  });

  // Dev preview: ?preview=vestiaire jumps straight to that result's story, using
  // answers that pick the option worth the most points for that type.
  // Add &slide=N to open paused on slide N (0-based) for design review.
  const params = new URLSearchParams(window.location.search);
  const previewKey = params.get("preview");
  if (previewKey && RESULTS[previewKey]) {
    const answers = QUESTIONS.map((q) =>
      q.options.reduce((best, opt) =>
        (opt.points[previewKey] || 0) > (best.points[previewKey] || 0) ? opt : best
      )
    );
    const ranked = scoreQuiz(answers);
    // Make sure the previewed type wins even if another type ties on ratio.
    const i = ranked.findIndex((r) => r.key === previewKey);
    if (i > 0) ranked.unshift(ranked.splice(i, 1)[0]);
    showResults(ranked);
    const slide = parseInt(params.get("slide"), 10);
    if (slide >= 0) {
      story.go(slide);
      // Pause once the entrance animations have played, or they'd freeze at frame 0.
      setTimeout(() => story.setPaused(true), 2500);
    }
  }
})();
