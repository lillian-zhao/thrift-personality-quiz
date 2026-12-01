/* =============================================================
   Secondhand Shopper Personality Quiz — app / UI logic
   ============================================================= */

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
  // The "what do you value about thrifting?" question stays last so its fact
  // can lead the loading screen. Option objects are reused, so scoring still matches.
  function newRun() {
    const first = QUESTIONS.filter((q) => q.pinFirst);
    const pinned = QUESTIONS.filter((q) => q.pinLast);
    const rest = shuffle(QUESTIONS.filter((q) => !q.pinFirst && !q.pinLast));
    const questions = [...first, ...rest, ...pinned].map((q) => ({
      ...q,
      options: shuffle(q.options || []),
    }));
    return {
      index: 0,
      questions,
      answers: new Array(questions.length).fill(null),
      userName: "",
    };
  }

  function displayName(name) {
    const cleaned = String(name == null ? state.userName : name)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 24);
    return cleaned || "thrifter";
  }

  const state = newRun();

  const screens = {
    start: document.getElementById("screen-start"),
    quiz: document.getElementById("screen-quiz"),
    loading: document.getElementById("screen-loading"),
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
    storyBack: document.getElementById("story-back"),
    storyProgress: document.getElementById("story-progress"),
    storyViewport: document.getElementById("story-viewport"),
    storyPause: document.getElementById("story-pause"),
    storyClose: document.getElementById("story-close"),
    storyPrev: document.getElementById("story-prev"),
    storyNext: document.getElementById("story-next"),
    shareStatus: document.getElementById("share-status"),
    loadingPanel: document.getElementById("loading-panel"),
  };

  let loadingTimer = 0;
  let loadingSwapTimer = 0;
  let loadingFactTimer = 0;

  let lastResult = null;
  let lastUserName = "";
  let lastValueChoice = null;
  let lastRanked = null;

  function show(name) {
    Object.values(screens).forEach((s) => s.classList.remove("is-active"));
    screens[name].classList.add("is-active");
    el.app.classList.toggle("app--story", name === "story");
    document.body.classList.toggle("is-story", name === "story");
    if (name !== "story") story.stop();
    if (name !== "loading") stopLoading();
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
    if (q.kind === "name") {
      renderNameQuestion();
    } else q.options.forEach((opt) => {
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

  function renderNameQuestion() {
    const saved = (state.answers[state.index] && state.answers[state.index].name) || state.userName || "";
    const form = document.createElement("form");
    form.className = "name-form";
    form.innerHTML = `
      <label class="name-label" for="user-name">so your results can say hi</label>
      <input class="name-input" id="user-name" name="user-name" type="text" maxlength="24" autocomplete="given-name" placeholder="Your name" required />
      <p class="name-error" hidden>Add your name to continue.</p>
      <button class="btn btn--primary" type="submit">Continue</button>
    `;
    const input = form.querySelector("input");
    const error = form.querySelector(".name-error");
    input.value = saved;
    input.addEventListener("input", () => {
      error.hidden = true;
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = displayName(input.value);
      if (!input.value.trim()) {
        error.hidden = false;
        input.focus();
        return;
      }
      state.userName = name;
      choose({ points: {}, name }, null);
    });
    el.options.appendChild(form);
    setTimeout(() => input.focus(), 60);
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

  // The two closest matches are whoever scored second and third, not a fixed pair.
  function closeMatches(ranked) {
    return (ranked || []).slice(1, 3).map((entry) => entry.key).filter((key) => RESULTS[key]);
  }

  function buildSlides(data, ranked, valueChoice, userName) {
    const name = displayName(userName);
    const alias = stripEmoji(data.alias);
    const shortSite = AFFINITY_LABELS[ranked[0].key] || data.site;

    return [
      // 0 — hi + hero
      {
        id: "hello",
        theme: "hello",
        duration: 4500,
        render: () =>
          h("div", { class: "slide__center" }, [
            h("div", { class: "hero-wrap", anim: "zoom", d: 0 }, hero(data, "hero--bob")),
            h("p", { class: "slide__display" }, [
              ...punch(`Hi ${name}`, 2),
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
        duration: readingTime(data.blurb, valueChoice && valueChoice.resultBullet),
        render: () =>
          h("div", { class: "slide__stack" }, [
            h("p", { class: "slide__kicker", anim: "rise", d: 0 }, `${name}, you are`),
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
            valueChoice && valueChoice.resultBullet
              ? h("ul", { class: "bullets bullets--value" }, [
                  h("li", { class: "is-value", anim: "line", d: 11 }, [
                    h("span", { class: "bullets__n", "aria-hidden": "true" }, "★"),
                    valueChoice.resultBullet,
                  ]),
                ])
              : null,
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
                  data.logoImage
                    ? h("img", { class: "reveal-card__logo", src: data.logoImage, alt: "" })
                    : null,
                  h("span", { class: "reveal-card__site" }, `(${data.site})`),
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
        render: () => {
          const mark = data.squareLogo || data.logoImage;
          return h("div", { class: "slide__stack" }, [
            mark
              ? h("img", {
                  class: data.squareLogo ? "platform-mark platform-mark--square" : "platform-mark",
                  src: mark,
                  alt: "",
                  anim: "zoom",
                  d: 0,
                })
              : null,
            h("p", { class: "slide__kicker", anim: "rise", d: 1 }, "your platform of choice is:"),
            h("h2", { class: "slide__title slide__title--site", anim: "zoom", d: 2 }, [
              data.site,
              h("span", { class: "gold-underscore" }, "_"),
            ]),
            h("p", { class: "slide__quote", anim: "rise", d: 5 }, data.platformUnique),
          ]);
        },
      },

      // 10 — platform bullets, line by line
      {
        id: "why",
        theme: "why",
        duration: 3000 + ((data.platformBullets || []).length + (valueChoice && valueChoice.fitBullet ? 1 : 0)) * 1300,
        render: () => {
          const fit = valueChoice && valueChoice.fitBullet
            ? valueChoice.fitBullet.replace("{site}", data.site)
            : null;
          const lines = fit ? [fit, ...(data.platformBullets || [])] : data.platformBullets || [];
          return h("div", { class: "slide__stack" }, [
            label(2, `why ${shortSite} fits`, 0),
            h(
              "ul",
              { class: "bullets" },
              lines.map((b, i) =>
                h("li", { class: i === 0 && fit ? "is-value" : null, anim: "line", d: 2 + i * 3 }, [
                  h("span", { class: "bullets__n" }, `0${i + 1}`),
                  b,
                ])
              )
            ),
          ]);
        },
      },

      // 11 — pentagram: most compatible fits + affinity chart
      {
        id: "pentagram",
        theme: "pentagram",
        duration: 7000,
        render: () => {
          const compat = closeMatches(ranked);
          const chart = h("div", { class: "affinity-chart", anim: "draw", d: 7 });
          chart.innerHTML = affinityChartSvg(ranked, ranked[0].key, compat);
          return h("div", { class: "slide__stack slide__stack--tight" }, [
            compat.length ? label(3, "also compatible with", 0) : null,
            compat.length
              ? h(
                  "div",
                  { class: "compat-cards", anim: "rise", d: 1 },
                  compat.map((k, i) => compatCard(RESULTS[k], AFFINITY_LABELS[k] || RESULTS[k].site, 2 + i * 2))
                )
              : null,
            label(4, "how do you score across platforms?", 6),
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
            h("p", { class: "slide__kicker", anim: "rise", d: 0 }, `${name}, your platform:`),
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
              h("button", { class: "btn btn--primary summary__share", type: "button", on: { click: share } }, "Share results"),
              h(
                "button",
                { class: "btn summary__explore", type: "button", on: { click: () => story.next(true) } },
                "See other platforms"
              ),
              h("div", { class: "summary__row" }, [
                h("button", { class: "btn btn--ghost", type: "button", on: { click: () => story.go(0) } }, "Replay results"),
                h("button", { class: "btn btn--ghost", type: "button", on: { click: restart } }, "Retake quiz"),
              ]),
            ]),
          ]),
      },

      // 13 — the other platforms, with a short strength and a link
      {
        id: "explore",
        theme: "explore",
        duration: null,
        hideTab: true,
        render: () => {
          const others = AFFINITY_ORDER.filter((key) => key !== ranked[0].key && RESULTS[key]);
          return h("div", { class: "slide__stack slide__stack--explore" }, [
            h("p", { class: "slide__kicker", anim: "rise", d: 0 }, `${name}, keep looking`),
            h("h2", { class: "slide__title slide__title--sm", anim: "rise", d: 1 }, [
              "Other platforms",
              h("span", { class: "gold-underscore" }, "_"),
            ]),
            h(
              "p",
              { class: "slide__body", anim: "rise", d: 2 },
              "Your match is up top. These are the rest — each one is good at something different."
            ),
            h(
              "div",
              { class: "explore-list" },
              others.map((key, i) => exploreCard(RESULTS[key], i))
            ),
          ]);
        },
      },
    ];
  }

  function exploreCard(rd, i) {
    const feature = (rd.platformBullets && rd.platformBullets[0]) || "";
    return h(
      "a",
      {
        class: "explore-card",
        href: rd.url || "#",
        target: "_blank",
        rel: "noopener noreferrer",
        anim: "line",
        d: 3 + i,
      },
      [
        rd.iconImage ? h("img", { class: "explore-card__icon", src: rd.iconImage, alt: "" }) : null,
        h("span", { class: "explore-card__text" }, [
          h("span", { class: "explore-card__site" }, rd.site),
          h("span", { class: "explore-card__alias" }, stripEmoji(rd.alias)),
          h("span", { class: "explore-card__blurb" }, briefPlatform(rd)),
          feature ? h("span", { class: "explore-card__feature" }, feature) : null,
          h("span", { class: "explore-card__go" }, `Visit ${rd.site}`),
        ]),
      ]
    );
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
      slides.forEach((slide) =>
        el.storyProgress.append(
          h("span", { class: slide.hideTab ? "story__seg story__seg--hidden" : "story__seg" }, h("span"))
        )
      );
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
      const fill = segFill(index);
      if (slide.duration == null && fill) {
        fill.className = "is-done";
      } else if (!slide.waitForTap && slide.duration != null) {
        schedule(slide.duration);
      }
      el.storyBack.hidden = !slide.hideTab;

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

    function next(force) {
      if (!current) return;
      if (current.slide.waitForTap && !revealed) return reveal();
      // The platforms list is only opened from its own button.
      if (!force && current.slide.id === "summary") return;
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
    el.storyBack.addEventListener("click", () => story.prev());
    el.storyNext.addEventListener("click", () => story.next());
    el.storyPause.addEventListener("click", () => story.setPaused(!story.isPaused()));
    el.storyClose.addEventListener("click", () => {
      Object.assign(state, newRun());
      lastResult = null;
      lastRanked = null;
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

  function stopLoading() {
    clearTimeout(loadingTimer);
    clearTimeout(loadingSwapTimer);
    clearTimeout(loadingFactTimer);
    loadingTimer = 0;
    loadingSwapTimer = 0;
    loadingFactTimer = 0;
  }

  // Cute loading asides, held back so the thrift facts stay the focus.
  // const LOADING_LINES = [
  //   "counting hangers",
  //   "sniffing the bins",
  //   "asking the jackets",
  //   "untangling the thread",
  //   "ranking your vibes",
  //   "doing extremely serious math",
  //   "consulting the closet",
  //   "shaking out the pockets",
  //   "arguing with a mannequin",
  //   "folding your answers",
  // ];

  // Sits between the quiz and the story, so it never takes a progress tab.
  // The spiral in the middle, thrift facts below.
  function playLoading(valueChoice, done) {
    stopLoading();
    const valueQuestion = QUESTIONS.find((q) => q.id === "value");
    const valueFacts = valueQuestion ? valueQuestion.options : [];
    const chosenFact = valueChoice && valueFacts.includes(valueChoice) ? valueChoice : valueFacts[0];
    const order = chosenFact ? [chosenFact, ...valueFacts.filter((opt) => opt !== chosenFact)] : [];

    const thread = document.createElement("div");
    thread.className = "thread";
    thread.setAttribute("aria-hidden", "true");
    thread.innerHTML = `
      <svg class="thread__svg" viewBox="0 0 120 120">
        <g class="thread__spin">
          <path class="thread__strand" d="M60 53.6 L61.2 53.4 L62.4 53.3 L63.7 53.5 L65 53.9 L66.4 54.5 L67.7 55.4 L68.9 56.6 L70 58.1 L70.8 59.8 L71.2 61.8 L71.4 63.9 L71 66.1 L70.3 68.2 L69 70.2 L67.4 72 L65.3 73.5 L63 74.5 L60.5 75.1 L57.8 75.3 L55.2 74.9 L52.6 74 L50.1 72.7 L47.9 71 L46 68.9 L44.4 66.4 L43.3 63.7 L42.5 60.8 L42.2 57.7 L42.4 54.6 L43.1 51.4 L44.4 48.3 L46.2 45.3 L48.6 42.6 L51.5 40.3 L54.9 38.6 L58.6 37.4 L62.5 36.9 L66.6 37.2 L70.6 38.3 L74.5 40.1 L77.9 42.6 L80.9 45.8 L83.3 49.5 L85 53.6 L85.9 58 L86.1 62.5 L85.5 67 L84.1 71.4 L82 75.5 L79.3 79.3 L75.9 82.6 L71.9 85.4 L67.5 87.5 L62.7 88.9 L57.7 89.5 L52.5 89.3 L47.3 88.1 L42.3 86 L37.7 83 L33.6 79.2 L30.1 74.6 L27.6 69.4 L26 63.8 L25.4 57.8 L25.9 51.8 L27.5 46 L30.2 40.4 L33.8 35.4 L38.3 31.1 L43.5 27.6 L49.3 25.1 L55.4 23.5 L61.7 23 L68.2 23.5 L74.4 25.2 L80.4 27.8 L86 31.5 L90.9 36 L95 41.4 L98.3 47.6 L100.4 54.2 L101.5 61.3 L101.2 68.5 L99.7 75.7 L96.9 82.6 L92.9 89 L87.7 94.6 L81.6 99.2 L74.6 102.7 L67.1 104.9 L59.3 105.8 L51.4 105.2 L43.7 103.3 L36.3 100 L29.7 95.5 L23.9 89.9 L19 83.4 L15.3 76.1 L12.9 68.2 L11.8 60 C4 54 -4 46 6 36 C14 28 22 34 16 44" />
        </g>
      </svg>`;

    // const line = h("p", { class: "loading-line", "aria-live": "polite" }, LOADING_LINES[0]);
    const label = h("p", { class: "fact-value fact-value--loading is-yours" }, "Loading thrift results...");
    const mid = h("div", { class: "loading-mid" }, [thread, label]);
    const kicker = h("p", { class: "fact-kicker" }, chosenFact ? "you said this matters most" : "one moment please");
    const valueLabel = h("p", { class: "fact-value is-yours" }, chosenFact ? chosenFact.valueLabel : "");
    const fact = h("p", { class: "fact-body", "aria-live": "polite" }, chosenFact ? chosenFact.fact : "");
    const facts = h("div", { class: "loading-facts" }, [kicker, valueLabel, fact]);
    el.loadingPanel.replaceChildren(mid, facts);
    show("loading");

    // let lineIndex = 0;
    let factIndex = 0;
    let alive = true;
    // const armLine = (delay) => {
    //   loadingSwapTimer = setTimeout(() => {
    //     if (!alive) return;
    //     line.classList.add("is-swapping");
    //     loadingSwapTimer = setTimeout(() => {
    //       if (!alive) return;
    //       lineIndex = (lineIndex + 1) % LOADING_LINES.length;
    //       line.textContent = LOADING_LINES[lineIndex];
    //       line.classList.remove("is-swapping");
    //       armLine(1500);
    //     }, 160);
    //   }, delay);
    // };
    // armLine(1500);

    const armFact = (delay) => {
      loadingFactTimer = setTimeout(() => {
        if (!alive || !order.length) return;
        kicker.classList.add("is-swapping");
        valueLabel.classList.add("is-swapping");
        fact.classList.add("is-swapping");
        loadingFactTimer = setTimeout(() => {
          if (!alive) return;
          factIndex = (factIndex + 1) % order.length;
          const opt = order[factIndex];
          const yours = opt === chosenFact;
          kicker.textContent = yours ? "you said this matters most" : "also true about thrifting";
          valueLabel.textContent = opt.valueLabel;
          fact.textContent = opt.fact;
          valueLabel.classList.toggle("is-yours", yours);
          kicker.classList.remove("is-swapping");
          valueLabel.classList.remove("is-swapping");
          fact.classList.remove("is-swapping");
          armFact(yours ? 3200 : 1700);
        }, 160);
      }, delay);
    };
    if (order.length > 1) armFact(3200);

    loadingTimer = setTimeout(() => {
      alive = false;
      stopLoading();
      done();
    }, 9800);
  }

  function showResults(ranked, valueChoice, userName) {
    const data = RESULTS[ranked[0].key];
    lastResult = data;
    lastUserName = displayName(userName);
    lastValueChoice = valueChoice || null;
    lastRanked = ranked;
    show("story");
    story.start(buildSlides(data, ranked, valueChoice, lastUserName));
  }

  function finish() {
    el.progressBar.style.width = "100%";
    const valueIndex = state.questions.findIndex((q) => q.id === "value");
    const ranked = scoreQuiz(state.answers);
    const valueChoice = state.answers[valueIndex];
    playLoading(valueChoice, () => showResults(ranked, valueChoice, state.userName));
  }

  // Phone-screen share card: 1080×1920, the same frame as the results mockup.
  const SHARE_W = 1080;
  const SHARE_H = 1920;
  let shareBusy = false;

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";
    words.forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  function drawText(ctx, text, x, y, maxWidth, font, color, lineHeight, maxLines) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    let lines = wrapLines(ctx, text, maxWidth);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      let last = lines[maxLines - 1].replace(/[.,;:]+$/, "");
      while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1).trimEnd();
      lines[maxLines - 1] = `${last}…`;
    }
    lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
    return lines.length * lineHeight;
  }

  function paintImage(ctx, img, x, y, w, h, fit, anchor) {
    if (!img) return null;
    const scale = (fit === "cover" ? Math.max : Math.min)(w / img.width, h / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const ox = anchor === "left" ? x : x + (w - dw) / 2;
    const oy = anchor === "bottom" ? y + h - dh : y + (h - dh) / 2;
    ctx.drawImage(img, ox, oy, dw, dh);
    return { x: ox, y: oy, w: dw, h: dh, bottom: oy + dh, right: ox + dw };
  }

  function drawAffinityChart(ctx, ranked, topKey, compatKeys, x, y, size) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const maxR = size * 0.3;
    const n = AFFINITY_ORDER.length;
    const ratios = Object.fromEntries((ranked || []).map((r) => [r.key, r.ratio]));
    const topRatio = Math.max(0, ...(ranked || []).map((r) => r.ratio));
    const point = (i, r) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
    };
    const polygon = (radiusOf) => {
      ctx.beginPath();
      AFFINITY_ORDER.forEach((key, i) => {
        const [px, py] = point(i, radiusOf(key, i));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    };

    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(17,17,17,0.18)";
    [0.25, 0.5, 0.75, 1].forEach((t) => {
      polygon(() => maxR * t);
      ctx.stroke();
    });
    AFFINITY_ORDER.forEach((_, i) => {
      const [px, py] = point(i, maxR);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
    });
    polygon((key) => {
      const ratio = Math.max(0.08, Math.min(1, affinityRadius(ratios[key] || 0, topRatio)));
      return maxR * ratio;
    });
    ctx.fillStyle = "rgba(54,103,240,0.28)";
    ctx.strokeStyle = "#3667f0";
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    AFFINITY_ORDER.forEach((key, i) => {
      const [px, py] = point(i, maxR + size * 0.1);
      const active = key === topKey;
      const compat = compatKeys.includes(key);
      ctx.fillStyle = active || compat ? "#3667f0" : "#111";
      ctx.font = '20px "CS Asena Pixel", "Courier New", monospace';
      ctx.fillText(AFFINITY_LABELS[key] || key, px, py);
    });
    ctx.restore();
  }

  async function renderShareCard(data, _name, _valueChoice, ranked) {
    await Promise.all([
      document.fonts.load('108px "CS Asena Pixel"'),
      document.fonts.load('64px "CS Asena Pixel"'),
      document.fonts.load('32px "CS Asena Pixel"'),
      document.fonts.load('500 32px "DM Sans"'),
      document.fonts.load('500 24px "DM Sans"'),
      document.fonts.load('400 28px "DM Sans"'),
    ]).catch(() => {});

    const compatKeys = closeMatches(ranked);
    const [heroImg, logoImg, threadImg, glassImg, scribbleImg, ...compatImgs] = await Promise.all([
      loadImage(data.heroImage),
      loadImage(data.logoImage),
      loadImage("assets/bg-map.png"),
      loadImage("assets/magnifying glass.png"),
      loadImage("assets/bg-scribble.png"),
      ...compatKeys.map((key) => loadImage(RESULTS[key].squareLogo || RESULTS[key].logoImage || RESULTS[key].iconImage)),
    ]);

    const canvas = document.createElement("canvas");
    canvas.width = SHARE_W;
    canvas.height = SHARE_H;
    const ctx = canvas.getContext("2d");
    const pixel = (size) => `${size}px "CS Asena Pixel", "Courier New", monospace`;
    const sans = (weight, size) => `${weight} ${size}px "DM Sans", Helvetica, Arial, sans-serif`;
    const blue = "#3667f0";

    ctx.fillStyle = "#fdfdfd";
    ctx.fillRect(0, 0, SHARE_W, SHARE_H);

    if (scribbleImg) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.translate(540, 980);
      ctx.scale(1, -1);
      paintImage(ctx, scribbleImg, -620, -780, 1240, 1560, "contain", "center");
      ctx.restore();
    }

    const paintThread = (clip, tx, ty, rot, w, h) => {
      if (!threadImg) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(clip[0], clip[1], clip[2], clip[3]);
      ctx.clip();
      ctx.translate(tx, ty);
      ctx.rotate(rot);
      paintImage(ctx, threadImg, -w / 2, -h / 2, w, h, "contain", "center");
      ctx.restore();
    };
    paintThread([400, -50, 900, 900], 1020, -10, 0.2, 860, 1000);
    paintThread([0, 1400, 900, 600], 20, 1780, 2.4, 640, 860);

    const tags = (data.tags || []).slice(0, 3);
    const tagSpots = [22, 223, 444];
    ctx.font = sans(500, 32);
    ctx.fillStyle = "#000";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    tags.forEach((tag, i) => ctx.fillText(tag, tagSpots[i], 30));

    ctx.font = sans(400, 28);
    ctx.fillStyle = blue;
    ctx.fillText("(1)", 46, 184);
    ctx.font = sans(500, 32);
    ctx.fillStyle = "#000";
    ctx.fillText("you are", 46, 235);

    const alias = stripEmoji(data.alias);
    let titleSize = 108;
    ctx.font = pixel(titleSize);
    while (titleSize > 72 && ctx.measureText(`${alias}_`).width > 900) {
      titleSize -= 2;
      ctx.font = pixel(titleSize);
    }
    ctx.fillText(alias, 32, 292);
    ctx.fillStyle = "#f5af03";
    ctx.fillText("_", 32 + ctx.measureText(alias).width, 292);

    ctx.font = sans(500, 32);
    ctx.fillStyle = "#000";
    ctx.fillText("platform match:", 660, 485);
    if (logoImg) paintImage(ctx, logoImg, 720, 545, 250, 100, "contain", "left");
    else {
      ctx.font = pixel(48);
      ctx.fillText(data.site, 775, 545);
    }

    if (heroImg) {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.25)";
      ctx.shadowBlur = 2;
      ctx.shadowOffsetY = 2;
      paintImage(ctx, heroImg, 0, 350, 650, 600, "contain", "bottom");
      ctx.restore();
    }

    const strength = sentencesOf(data.strengths)[0] || "";
    const lead = String(data.vibe || "").replace(/[.]+$/, "").split(/\.\s+/)[0] || "";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if (strength) {
      ctx.font = sans(400, 28);
      ctx.fillStyle = blue;
      ctx.fillText("(2)", 663, 682);
      drawText(ctx, strength, 717, 682, 331, sans(500, 24), "#111", 30, 2);
    }
    if (lead) {
      ctx.font = sans(400, 28);
      ctx.fillStyle = blue;
      ctx.fillText("(3)", 661, 775);
      drawText(ctx, lead, 717, 772, 331, sans(500, 24), "#111", 30, 2);
    }

    ctx.font = sans(400, 28);
    ctx.fillStyle = blue;
    ctx.fillText("(4)", 63, 1011);
    ctx.fillText("(5)", 478, 1011);
    ctx.font = pixel(32);
    ctx.fillText("you look for", 111, 1011);
    ctx.fillText("why it fits", 526, 1011);
    const lookFor = String(data.aesthetic || "").replace(/[.]+$/, "");
    drawText(ctx, lookFor, 135, 1082, 200, sans(500, 28), "#111", 36, 5);
    let fitY = 1062;
    (data.platformBullets || []).slice(0, 3).forEach((line) => {
      if (fitY > 1280) return;
      fitY += drawText(ctx, line, 527, fitY, 280, sans(500, 24), "#111", 30, 2) + 8;
    });

    const heading = "Other close matches";
    let headingSize = 64;
    ctx.fillStyle = "#111";
    ctx.font = pixel(headingSize);
    while (headingSize > 40 && ctx.measureText(heading).width > 520) {
      headingSize -= 2;
      ctx.font = pixel(headingSize);
    }
    ctx.fillText(heading, 306, 1381);
    ctx.font = sans(400, 28);
    ctx.fillStyle = blue;
    ctx.fillText("(6)", 250, 1381 + (headingSize - 28) / 2);
    if (glassImg) {
      ctx.save();
      ctx.translate(960, 1310);
      ctx.rotate(0.18);
      paintImage(ctx, glassImg, -290, -200, 500, 500, "contain", "center");
      ctx.restore();
    }

    const chartSize = 400;
    const chartX = (SHARE_W - chartSize) / 2;
    const chartY = 1450;
    const topKey = ranked && ranked[0] ? ranked[0].key : null;
    drawAffinityChart(ctx, ranked, topKey, compatKeys, chartX, chartY, chartSize);

    compatKeys.forEach((key, i) => {
      const boxW = 200;
      const boxH = 200;
      const gap = 40;
      const x = i === 0 ? chartX - gap - boxW : chartX + chartSize + gap;
      const y = chartY + (chartSize - boxH) / 2;
      const img = compatImgs[i];
      if (img) paintImage(ctx, img, x, y, boxW, boxH, "contain", "center");
      const site = RESULTS[key].site;
      let siteSize = 28;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#111";
      do {
        ctx.font = pixel(siteSize);
        siteSize -= 1;
      } while (ctx.measureText(site).width > boxW + 20 && siteSize > 16);
      ctx.fillText(site, x + boxW / 2, y + boxH + 6);
    });

    ctx.font = sans(500, 18);
    ctx.fillStyle = blue;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("Take quiz @lillian-zhao.github.io/thrift-personality-quiz !", SHARE_W - 28, SHARE_H - 22);

    return canvas;
  }

  async function share(e) {
    if (!lastResult || shareBusy) return;
    const button = e && e.currentTarget;
    shareBusy = true;
    if (button) button.textContent = "Saving…";
    try {
      const canvas = await renderShareCard(lastResult, lastUserName, lastValueChoice, lastRanked);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("empty image");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = stripEmoji(lastResult.alias).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      a.href = url;
      a.download = `${slug}.png`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      flashShare("Saved your results image");
    } catch (err) {
      flashShare("Couldn’t save the image. Try again.");
    } finally {
      shareBusy = false;
      if (button) button.textContent = "Share results";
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
    lastUserName = "";
    lastValueChoice = null;
    lastRanked = null;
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
    lastUserName = "";
    lastValueChoice = null;
    lastRanked = null;
    show("start");
  });

  // Answers that max out one type, the same set the story preview uses.
  function rankedFor(key) {
    const answers = QUESTIONS.map((q) => {
      if (!q.options.length) return { points: {} };
      return q.options.reduce((best, opt) =>
        (opt.points[key] || 0) > (best.points[key] || 0) ? opt : best
      );
    });
    const ranked = scoreQuiz(answers);
    const i = ranked.findIndex((r) => r.key === key);
    if (i > 0) ranked.unshift(ranked.splice(i, 1)[0]);
    const valueIndex = QUESTIONS.findIndex((q) => q.id === "value");
    return { ranked, valueChoice: answers[valueIndex] };
  }

  // Dev preview: ?preview=vestiaire jumps straight to that result's story, using
  // answers that pick the option worth the most points for that type.
  // Add &slide=N to open paused on slide N (0-based) for design review.
  // ?card=ebay shows only the download image. It is not linked from the quiz.
  const params = new URLSearchParams(window.location.search);
  const cardKey = params.get("card");
  if (cardKey && RESULTS[cardKey]) {
    document.body.classList.add("is-card-preview");
    document.getElementById("app").style.display = "none";
    document.getElementById("stage-bg").style.display = "none";
    const { ranked, valueChoice } = rankedFor(cardKey);
    const frame = document.createElement("div");
    frame.className = "card-preview";
    const img = document.createElement("img");
    img.alt = `${RESULTS[cardKey].alias} share image`;
    const nav = document.createElement("nav");
    AFFINITY_ORDER.forEach((key) => {
      const link = document.createElement("a");
      link.href = `?card=${key}&name=${encodeURIComponent(params.get("name") || "Lillian")}`;
      link.textContent = AFFINITY_LABELS[key] || key;
      if (key === cardKey) link.setAttribute("aria-current", "true");
      nav.append(link);
    });
    frame.append(img, nav);
    document.body.append(frame);
    renderShareCard(RESULTS[cardKey], params.get("name") || "Lillian", valueChoice, ranked).then((canvas) => {
      img.src = canvas.toDataURL("image/png");
    });
  }

  const previewKey = params.get("preview");
  if (!cardKey && previewKey && RESULTS[previewKey]) {
    const { ranked, valueChoice } = rankedFor(previewKey);
    showResults(ranked, valueChoice, params.get("name"));
    const slide = parseInt(params.get("slide"), 10);
    if (slide >= 0) {
      story.go(slide);
      // Pause once the entrance animations have played, or they'd freeze at frame 0.
      setTimeout(() => story.setPaused(true), 2500);
    }
  }
})();
