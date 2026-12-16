import { locales, supportedLocales } from "./locales.js";

const siteConfig = window.__PATTERN_SPRINT__ ?? { locale: "en", basePath: "/" };
const localeCode = locales[siteConfig.locale] ? siteConfig.locale : "en";
const copy = locales[localeCode];
const params = new URLSearchParams(window.location.search);
const requestedDay = params.get("day");
const requestedSeed = params.get("seed");
const today = localDay();
const dailyId = isValidDay(requestedDay) ? requestedDay : today;
const app = document.querySelector("#app");
const languageSelect = document.querySelector("#language-select");
const basePath = siteConfig.basePath.endsWith("/") ? siteConfig.basePath : `${siteConfig.basePath}/`;
let state = null;

document.documentElement.lang = localeCode;
document.documentElement.dir = copy.rtl ? "rtl" : "ltr";
languageSelect.setAttribute("aria-label", copy.language);
languageSelect.innerHTML = supportedLocales
  .map((code) => `<option value="${code}"${code === localeCode ? " selected" : ""}>${locales[code].label}</option>`)
  .join("");

languageSelect.addEventListener("change", () => {
  window.location.href = `${basePath}${languageSelect.value}/${window.location.search}`;
});

if (isBaseRoute() && !params.has("day") && !params.has("seed")) {
  const preferred = findPreferredLocale();
  if (preferred !== "en") {
    window.location.replace(`${basePath}${preferred}/`);
  }
}

if (requestedSeed) {
  startGame(requestedSeed, true);
} else if (isValidDay(requestedDay)) {
  startGame(requestedDay, false);
} else {
  renderHome();
}

function isBaseRoute() {
  const path = window.location.pathname;
  return path === basePath || path === `${basePath}index.html`;
}

function findPreferredLocale() {
  for (const candidate of navigator.languages ?? [navigator.language]) {
    const match = supportedLocales.find((code) => code.toLowerCase() === candidate.toLowerCase());
    if (match) return match;
    const base = candidate.toLowerCase().split("-")[0];
    const languageMatch = supportedLocales.find((code) => code.toLowerCase() === base);
    if (languageMatch) return languageMatch;
  }
  return "en";
}

function isValidDay(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function localDay(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(date).map(({ type, value }) => [type, value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function text(key, values = {}) {
  const template = copy[key] ?? locales.en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
}

function formatDate(day) {
  if (!isValidDay(day)) return text("practice");
  return new Intl.DateTimeFormat(localeCode, {
    dateStyle: "full",
    timeZone: "UTC"
  }).format(new Date(`${day}T12:00:00Z`));
}

function renderHome() {
  const streak = readStreak();
  app.innerHTML = `
    <section class="intro-view">
      <div class="intro-copy">
        <p class="eyebrow">${copy.daily}</p>
        <h1>${copy.headline}</h1>
        <p class="intro-description">${copy.tagline}</p>
      </div>
      <div class="intro-art" aria-hidden="true">
        <div class="art-tile art-tile-a"><span class="art-circle"></span></div>
        <div class="art-tile art-tile-b"><span class="art-triangle"></span></div>
        <div class="art-tile art-tile-c"><span class="art-diamond"></span></div>
        <div class="art-tile art-tile-d"><span class="art-ring"></span></div>
        <span class="art-question">?</span>
      </div>
      <div class="intro-actions">
        <div class="today-block">
          <span class="today-date">${formatDate(today)}</span>
          <span class="today-meta">${text("streak")}: ${streak.current} · ${text("best")}: ${streak.best}</span>
        </div>
        <div class="action-row">
          <button class="button button-primary" id="start-button" type="button">${copy.start}</button>
          <button class="button button-secondary" id="practice-button" type="button">${copy.practice}</button>
        </div>
      </div>
      <section class="how-section" aria-labelledby="how-title">
        <h2 id="how-title">${copy.howTitle}</h2>
        <p>${copy.howText}</p>
      </section>
      <section class="search-copy">
        <h2>${copy.seoHeading}</h2>
        <p>${copy.seoCopy}</p>
      </section>
    </section>`;

  document.querySelector("#start-button").addEventListener("click", () => startGame(today, false));
  document.querySelector("#practice-button").addEventListener("click", () => {
    const seed = `p-${Math.random().toString(36).slice(2, 10)}`;
    startGame(seed, true);
  });
}

function startGame(seed, practice) {
  state = {
    seed,
    practice,
    puzzles: makePuzzles(seed),
    index: 0,
    score: 0,
    answers: [],
    revealed: false,
    selected: null,
    startedAt: Date.now()
  };

  const url = new URL(window.location.href);
  url.search = "";
  if (practice) url.searchParams.set("seed", seed);
  else url.searchParams.set("day", seed);
  window.history.replaceState({}, "", url);
  renderPuzzle();
}

function renderPuzzle() {
  const puzzle = state.puzzles[state.index];
  const isLast = state.index === state.puzzles.length - 1;
  const progress = (state.index / state.puzzles.length) * 100;
  const sequence = puzzle.sequence
    .map((value) => `<div class="tile">${tileSvg(puzzle, value)}</div>`)
    .join("");
  const options = puzzle.options
    .map((option, optionIndex) => {
      const selected = state.selected === optionIndex;
      const resultClass = state.revealed
        ? option.correct
          ? " is-correct"
          : selected
            ? " is-wrong"
            : ""
        : selected
          ? " is-selected"
          : "";
      const aria = copy.question;
      return `<button class="answer-option${resultClass}" type="button" data-option="${optionIndex}" aria-label="${aria} ${option.value}" ${state.revealed ? "disabled" : ""}>
        ${tileSvg(puzzle, option.value)}
        <span class="option-number">${optionIndex + 1}</span>
      </button>`;
    })
    .join("");
  const feedback = state.revealed
    ? `<p class="feedback ${state.answers[state.index] ? "is-correct" : "is-wrong"}" role="status">${state.answers[state.index] ? copy.correct : copy.wrong}</p>
       <p class="rule-explanation">${explanation(puzzle)}</p>`
    : `<p class="feedback" role="status"></p><p class="rule-explanation"></p>`;

  app.innerHTML = `
    <section class="game-view">
      <div class="game-heading">
        <div>
          <p class="eyebrow">${state.practice ? copy.practice : copy.daily}</p>
          <h1 class="game-title">${state.practice ? copy.practice : formatDate(state.seed)}</h1>
          <p class="game-subtitle">${state.practice ? copy.noStreak : formatDate(state.seed)}</p>
        </div>
        <span class="round-chip">${text("round", { current: state.index + 1, total: state.puzzles.length })}</span>
      </div>
      <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${state.index}">
        <div class="progress-fill" style="width:${progress}%"></div>
      </div>
      <p class="puzzle-prompt">${copy.question}</p>
      <div class="sequence-row" aria-label="${copy.question}">
        ${sequence}
        <div class="tile tile-question" aria-hidden="true">?</div>
      </div>
      <p class="answer-label">${copy.question}</p>
      <div class="answer-grid">${options}</div>
      ${feedback}
      <div class="game-controls">
        <button class="text-button" id="skip-button" type="button" ${state.revealed ? "hidden" : ""}>${copy.skip}</button>
        <button class="button button-primary" id="next-button" type="button" ${state.revealed ? "" : "disabled"}>${state.revealed && isLast ? copy.result.replace("{score}", state.score).replace("{total}", state.puzzles.length) : copy.next}</button>
      </div>
    </section>`;

  document.querySelectorAll("[data-option]").forEach((button) => {
    button.addEventListener("click", () => chooseOption(Number(button.dataset.option)));
  });
  document.querySelector("#skip-button").addEventListener("click", revealAnswer);
  document.querySelector("#next-button").addEventListener("click", () => {
    if (!state.revealed) return;
    if (isLast) finishGame();
    else {
      state.index += 1;
      state.revealed = false;
      state.selected = null;
      renderPuzzle();
    }
  });
}

function chooseOption(index) {
  if (state.revealed) return;
  state.selected = index;
  state.puzzles[state.index].selected = index;
  state.answers[state.index] = Boolean(state.puzzles[state.index].options[index].correct);
  if (state.answers[state.index]) state.score += 1;
  state.revealed = true;
  renderPuzzle();
}

function revealAnswer() {
  if (state.revealed) return;
  state.selected = null;
  state.puzzles[state.index].selected = null;
  state.answers[state.index] = false;
  state.revealed = true;
  renderPuzzle();
}

function explanation(puzzle) {
  const values = {
    step: puzzle.step,
    value: puzzle.answer,
    unit: copy.unit
  };
  return text(puzzle.rule, values);
}

function finishGame() {
  const elapsed = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
  const streak = !state.practice && state.seed === today ? completeToday() : readStreak();
  const scoreMarks = state.answers
    .map((correct, index) => `<span class="share-mark${correct ? "" : state.puzzles[index].selected === null ? " is-skipped" : " is-wrong"}"></span>`)
    .join("");
  app.innerHTML = `
    <section class="result-view">
      <header class="result-header">
        <p class="eyebrow">${copy.completed}</p>
        <h1>${state.score === state.puzzles.length ? copy.perfect : copy.completed}</h1>
        <div class="result-summary">
          <span class="score-number">${state.score}/${state.puzzles.length}</span>
          <span class="score-label">${copy.result.replace("{score}", state.score).replace("{total}", state.puzzles.length)}</span>
        </div>
      </header>
      <div class="result-card" id="result-card">
        <div class="result-card-top">
          <span>Pattern Sprint</span>
          <span>${state.practice ? copy.practice : formatDate(state.seed)}</span>
        </div>
        <div class="share-grid" aria-label="${copy.result.replace("{score}", state.score).replace("{total}", state.puzzles.length)}">${scoreMarks}</div>
        <div class="result-stats">
          <div class="stat-block">
            <span class="stat-value">${state.score}/${state.puzzles.length}</span>
            <span class="stat-label">${copy.result.replace("{score}", state.score).replace("{total}", state.puzzles.length)}</span>
          </div>
          <div class="stat-block">
            <span class="stat-value">${elapsed}s</span>
            <span class="stat-label">${copy.completed}</span>
          </div>
        </div>
        <p class="rule-explanation">${state.practice ? copy.noStreak : `${copy.streak}: ${streak.current} · ${copy.best}: ${streak.best}`}</p>
      </div>
      <div class="result-actions">
        <button class="button button-primary" id="share-button" type="button">${copy.share}</button>
        <button class="button button-secondary" id="copy-button" type="button">${copy.copy}</button>
        <button class="button button-secondary" id="download-button" type="button">${copy.download}</button>
        <button class="button button-secondary" id="again-button" type="button">${copy.playAgain}</button>
      </div>
    </section>`;

  document.querySelector("#share-button").addEventListener("click", shareResult);
  document.querySelector("#copy-button").addEventListener("click", copyChallenge);
  document.querySelector("#download-button").addEventListener("click", downloadCard);
  document.querySelector("#again-button").addEventListener("click", () => {
    const url = new URL(window.location.href);
    url.search = "";
    window.history.replaceState({}, "", url);
    renderHome();
  });
}

function shareUrl() {
  const url = new URL(`${basePath}${localeCode}/`, window.location.origin);
  if (state.practice) url.searchParams.set("seed", state.seed);
  else url.searchParams.set("day", state.seed);
  return url.toString();
}

function shareMessage() {
  return `${text("shareLine", { score: state.score, total: state.puzzles.length })}\n${shareUrl()}`;
}

async function shareResult() {
  const url = shareUrl();
  const message = text("shareLine", { score: state.score, total: state.puzzles.length });
  if (navigator.share) {
    try {
      await navigator.share({ title: "Pattern Sprint", text: message, url });
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }
  await copyText(shareMessage());
  showToast(copy.copied);
}

async function copyChallenge() {
  await copyText(shareMessage());
  showToast(copy.copied);
}

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const area = document.createElement("textarea");
    area.value = value;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

function downloadCard() {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext("2d");
  const isRtl = copy.rtl;
  context.fillStyle = "#f4f7f2";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#172b29";
  roundRect(context, 54, 50, 1092, 530, 24);
  context.fill();
  context.fillStyle = "#f0bb3d";
  context.fillRect(93, 93, 18, 18);
  context.fillStyle = "#ffffff";
  context.font = "700 28px system-ui, sans-serif";
  context.textAlign = isRtl ? "right" : "left";
  context.direction = isRtl ? "rtl" : "ltr";
  context.fillText("Pattern Sprint", isRtl ? 1104 : 96, 156);
  context.fillStyle = "#dcefe5";
  context.font = "500 22px system-ui, sans-serif";
  context.fillText(state.practice ? copy.practice : formatDate(state.seed), isRtl ? 1104 : 96, 198);
  context.fillStyle = "#ffffff";
  context.font = "800 96px system-ui, sans-serif";
  context.fillText(`${state.score}/${state.puzzles.length}`, isRtl ? 1104 : 96, 328);
  context.font = "600 27px system-ui, sans-serif";
  context.fillStyle = "#dcefe5";
  context.fillText(text("shareLine", { score: state.score, total: state.puzzles.length }), isRtl ? 1104 : 96, 382);

  state.answers.forEach((correct, index) => {
    context.fillStyle = correct ? "#178e82" : state.puzzles[index].selected === null ? "#83918a" : "#e85d48";
    roundRect(context, (isRtl ? 1104 : 96) + (isRtl ? -index * 82 - 62 : index * 82), 448, 62, 18, 4);
    context.fill();
  });
  context.fillStyle = "#dcefe5";
  context.font = "500 20px system-ui, sans-serif";
  context.fillText(window.location.host, isRtl ? 1104 : 96, 530);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `pattern-sprint-${state.seed}.png`;
    link.click();
    URL.revokeObjectURL(link.href);
  }, "image/png");
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  document.body.append(toast);
  window.setTimeout(() => toast.remove(), 2400);
}

function makePuzzles(seed) {
  return [0, 1, 2].map((index) => {
    const random = randomFrom(hashString(`${seed}:${index}`));
    const color = ["#e85d48", "#178e82", "#3d6fc8", "#d79b11"][Math.floor(random() * 4)];
    if (index === 0) {
      const start = 1 + Math.floor(random() * 3);
      const sequence = [start, start + 1, start + 2, start + 3];
      return buildPuzzle("countRule", sequence, start + 4, [start + 3, start + 5], 1, color);
    }
    if (index === 1) {
      const start = Math.floor(random() * 4);
      const step = random() < 0.45 ? 2 : 1;
      const sequence = [0, 1, 2, 3].map((offset) => (start + offset * step) % 4);
      const answer = (start + 4 * step) % 4;
      return buildPuzzle("rotateRule", sequence, answer, [(answer + 1) % 4, (answer + 3) % 4], step * 90, color);
    }
    const start = Math.floor(random() * 8);
    const step = random() < 0.45 ? 2 : 1;
    const sequence = [0, 1, 2, 3].map((offset) => (start + offset * step) % 8);
    const answer = (start + 4 * step) % 8;
    return buildPuzzle("moveRule", sequence, answer, [(answer + 1) % 8, (answer + 7) % 8], step, color);
  });
}

function buildPuzzle(rule, sequence, answer, distractors, step, color) {
  const options = [answer, ...distractors].map((value) => ({ value, correct: value === answer }));
  const random = randomFrom(hashString(`${rule}:${sequence.join(",")}:${answer}`));
  for (let index = options.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [options[index], options[swap]] = [options[swap], options[index]];
  }
  return { rule, sequence, answer, options, step, color };
}

function randomFrom(seed) {
  return () => {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function tileSvg(puzzle, value) {
  if (puzzle.rule === "countRule") {
    const points = [
      [25, 25], [50, 25], [75, 25],
      [25, 50], [50, 50], [75, 50],
      [25, 75], [50, 75], [75, 75]
    ];
    const dots = points.slice(0, value)
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.5" fill="${puzzle.color}"/>`)
      .join("");
    return `<svg viewBox="0 0 100 100" role="img" aria-label="${value}">${dots}</svg>`;
  }
  if (puzzle.rule === "rotateRule") {
    const angle = value * 90;
    return `<svg viewBox="0 0 100 100" role="img" aria-label="${value * 90}°">
      <path d="M50 10 77 39H61V86H39V39H23Z" fill="${puzzle.color}" transform="rotate(${angle} 50 50)"/>
    </svg>`;
  }
  const track = [0, 1, 2, 5, 8, 7, 6, 3];
  const coords = [
    [24, 24], [50, 24], [76, 24],
    [24, 50], [50, 50], [76, 50],
    [24, 76], [50, 76], [76, 76]
  ];
  const active = track[value];
  const markers = track.map((position) => {
    const [x, y] = coords[position];
    return `<circle cx="${x}" cy="${y}" r="${position === active ? 8 : 5}" fill="${position === active ? puzzle.color : "#cbd8d0"}"/>`;
  }).join("");
  return `<svg viewBox="0 0 100 100" role="img" aria-label="${value + 1}">${markers}</svg>`;
}

function readStreak() {
  try {
    const saved = JSON.parse(localStorage.getItem("pattern-sprint-streak") ?? "{}");
    const days = Array.isArray(saved.days) ? [...new Set(saved.days)].sort() : [];
    let cursor = days.includes(today) ? today : shiftDay(today, -1);
    let current = 0;
    while (days.includes(cursor)) {
      current += 1;
      cursor = shiftDay(cursor, -1);
    }
    return { current, best: Math.max(Number(saved.best) || 0, current), days };
  } catch {
    return { current: 0, best: 0, days: [] };
  }
}

function completeToday() {
  const saved = readStreak();
  const days = [...new Set([...saved.days, today])].sort();
  const streak = readStreakFromDays(days);
  const best = Math.max(saved.best, streak.current);
  try {
    localStorage.setItem("pattern-sprint-streak", JSON.stringify({ days, best }));
  } catch {
    // Keep the completed result available when browser storage is disabled.
  }
  return { ...streak, best };
}

function readStreakFromDays(days) {
  let cursor = today;
  let current = 0;
  while (days.includes(cursor)) {
    current += 1;
    cursor = shiftDay(cursor, -1);
  }
  return { current };
}

function shiftDay(day, amount) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
