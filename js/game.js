/* Four-station shell. Scores live in this page only. */
(function () {
  "use strict";

  const content = globalThis.B2_CONTENT;
  const checks = content.checks;
  const ui = content.ui;
  const app = document.getElementById("app");

  const BRAND = `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#0e8f7a"/><rect x="16" y="12" width="26" height="40" rx="3" fill="#fff"/><path d="M22 24h14M22 32h14M22 40h8" stroke="#0e8f7a" stroke-width="3" stroke-linecap="round"/><path d="M40 40l12-14 5 3.5-12 14z" fill="#ffd15c"/></svg>`;

  const state = {
    screen: "home",
    moduleId: null,
    step: 0,
    perfect: 0,
    answered: 0,
    total: 0,
    misses: [],
    sound: true,
    teacher: false,
    showHelp: false,
    play: {},
    progress: {},
    earned: 0,
  };

  let suppressClick = false;

  function hasZh(text) {
    return /[\u4e00-\u9fff]/.test(String(text || ""));
  }

  function langAttr(text) {
    if (!text) return "";
    return hasZh(text) ? ` lang="zh-Hant"` : ` lang="en"`;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  function rich(text) {
    return esc(text || "")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/~~(.+?)~~/g, "<s>$1</s>");
  }

  function onBrand(hex) {
    return String(hex).toLowerCase() === "#e07a2f" ? "#1b140c" : "#ffffff";
  }

  function moduleById(id) {
    return content.modules.find((mod) => mod.id === id);
  }

  function currentModule() {
    return moduleById(state.moduleId);
  }

  function currentStep() {
    const mod = currentModule();
    return mod ? mod.steps[state.step] : null;
  }

  function currentItem(step) {
    if (!step || !step.items) return null;
    return step.items[state.play.i || 0];
  }

  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function stars(n) {
    return [1, 2, 3].map((i) => `<span class="${i <= n ? "on" : "off"}" aria-hidden="true">★</span>`).join("");
  }

  function beep(freq, dur, type) {
    if (!state.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!beep.ctx) beep.ctx = new AudioCtx();
      const ctx = beep.ctx;
      if (ctx.state === "suspended") ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.value = freq;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.stop(ctx.currentTime + dur);
    } catch (err) {
      /* autoplay policies can block the context */
    }
  }

  function cheer() {
    beep(523, 0.1);
    setTimeout(() => beep(659, 0.1), 90);
    setTimeout(() => beep(784, 0.14), 170);
  }

  function buzz() {
    beep(196, 0.16, "triangle");
  }

  function speak(text) {
    if (!window.speechSynthesis || !text) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-GB";
    utter.rate = 0.92;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }

  function paintHue() {
    const mod = currentModule();
    const hue = state.screen === "home" || !mod ? "#0e8f7a" : mod.hue;
    document.documentElement.style.setProperty("--brand", hue);
    document.documentElement.style.setProperty("--on-brand", onBrand(hue));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", hue);
  }

  function showModel(step) {
    return !!(state.play.sample || (state.teacher && teacherAnswer(step)));
  }

  function teacherAnswer(step) {
    if (!step || step.kind === "teach" || step.kind === "checklist") return "";
    if (step.kind === "mcq") {
      const item = currentItem(step);
      return item ? item.answer : "";
    }
    if (step.kind === "iconHunt") {
      const item = step.items[state.play.order[state.play.i]];
      return item ? item.answer : "";
    }
    if (step.kind === "bank") {
      return step.items.map((item) => checks.blankSentence(item, item.answer)).join("\n");
    }
    if (step.kind === "fix" || step.kind === "type") {
      const item = currentItem(step);
      return item ? item.answer : "";
    }
    return "";
  }

  function modelView(step) {
    if (state.play.sample) return { text: state.play.sample, note: state.play.sampleNote || "" };
    if (state.teacher) {
      const text = teacherAnswer(step);
      if (text) return { text: text, note: "" };
    }
    return null;
  }

  function initPlay(step) {
    const play = {
      forStep: state.step,
      tries: {},
      scored: {},
      disabled: {},
      i: 0,
      selected: null,
      slots: {},
      done: {},
      chipOf: {},
      ticks: {},
      message: null,
      draft: "",
      sample: "",
      sampleNote: "",
      revealed: false,
      order: [],
      options: [],
      chips: [],
      flash: null,
    };
    if (step.kind === "mcq" && step.items[0]) play.options = shuffle(step.items[0].options.slice());
    if (step.kind === "iconHunt") {
      play.order = shuffle(step.items.map((_, index) => index));
      play.pool = shuffle(step.pool.slice());
    }
    if (step.kind === "bank") {
      play.chips = shuffle(step.bank.map((word, index) => ({ id: `c${index}`, word: word })));
    }
    state.play = play;
  }

  function startModule(id) {
    const mod = moduleById(id);
    state.screen = "play";
    state.moduleId = id;
    state.step = 0;
    state.perfect = 0;
    state.answered = 0;
    state.misses = [];
    state.total = mod.steps.reduce((sum, step) => sum + checks.countItems(step), 0);
    state.play = {};
    state.showHelp = false;
    render(true);
  }

  function starCount() {
    if (!state.total) return 1;
    if (state.perfect === state.total) return 3;
    if (state.perfect / state.total >= 0.7) return 2;
    return 1;
  }

  function finishModule() {
    const earned = starCount();
    const prev = state.progress[state.moduleId] || { stars: 0 };
    state.progress[state.moduleId] = { stars: Math.max(prev.stars, earned) };
    state.screen = "result";
    state.earned = earned;
    if (earned >= 2) cheer();
    render(true);
  }

  function nextStep() {
    const mod = currentModule();
    if (state.step + 1 >= mod.steps.length) {
      finishModule();
      return;
    }
    state.step += 1;
    state.play = {};
    render(true);
  }

  function record(result, id, question, answer, why) {
    if (!(result.ok || result.reveal)) return false;
    if (state.play.scored[id]) return false;
    state.play.scored[id] = true;
    state.answered += 1;
    if (result.first) state.perfect += 1;
    else state.misses.push({ q: question, a: answer, why: why || "" });
    return true;
  }

  function grade(id, correct, hint) {
    const prior = state.play.tries[id] || 0;
    const result = checks.gradeAttempt(prior, correct, hint);
    if (!result.ok) state.play.tries[id] = result.misses;
    return result;
  }

  function applyOutcome(result, id, question, answer, hint) {
    record(result, id, question, answer, hint);
    if (result.ok) cheer();
    else buzz();
    state.play.message = { ok: !!result.ok, text: result.text };
    if (!result.reveal) state.play.sample = "";
  }

  function render(scroll) {
    const step = state.screen === "play" ? currentStep() : null;
    if (step && state.play.forStep !== state.step) initPlay(step);
    paintHue();
    app.innerHTML = shell(step);
    if (scroll) window.scrollTo(0, 0);
    const field = document.querySelector("[data-focus]");
    if (field) field.focus();
    wireDrag();
  }

  function shell(step) {
    return `${topbar()}${state.screen === "home" ? home() : ""}${state.screen === "play" ? play(step) : ""}${state.screen === "result" ? result() : ""}`;
  }

  function topbar() {
    const mod = currentModule();
    const title = mod && state.screen !== "home"
      ? `<h1>${esc(mod.zh)} · ${esc(mod.en)}</h1><p>${state.answered}/${state.total}</p>`
      : `<h1>Moral</h1><p>Dictation (2) · B2</p>`;
    const homeBtn = state.screen === "home"
      ? ""
      : `<button type="button" class="icon-btn" data-action="home" aria-label="回主頁">主頁</button>`;
    return `<header class="topbar"><div class="brand"><div class="brand-mark" aria-hidden="true">${BRAND}</div><div>${title}</div></div><div class="spacer"></div>${homeBtn}<button type="button" class="icon-btn" data-action="sound" aria-pressed="${state.sound ? "true" : "false"}" aria-label="${state.sound ? "音效開" : "音效關"}">${state.sound ? "音效開" : "音效關"}</button></header>`;
  }

  function teacherButton() {
    return `<button type="button" class="text-btn" data-action="teacher" aria-pressed="${state.teacher ? "true" : "false"}">${state.teacher ? esc(ui.teacherShut) : esc(ui.teacherOpen)}</button>`;
  }

  function home() {
    const cards = content.modules.map((mod, index) => {
      const saved = state.progress[mod.id];
      const n = saved ? saved.stars : 0;
      const ink = onBrand(mod.hue);
      return `<button type="button" class="quest" data-action="open" data-module="${esc(mod.id)}">
        <span class="quest-index" style="background:${esc(mod.hue)};color:${ink}">${index + 1}</span>
        <span>
          <h3>${esc(mod.zh)} <span class="en">${esc(mod.en)}</span></h3>
          <p class="blurb">${esc(mod.blurb)}</p>
          <div class="stars" aria-label="${n} stars">${stars(n)} ${n ? "" : `<span class="gloss">未玩過</span>`}</div>
        </span>
      </button>`;
    }).join("");
    return `<div class="main"><section class="hero">
      <p class="kicker">${esc(content.student)}</p>
      <h2>${esc(content.title)}</h2>
      <p>${esc(content.subtitle)}</p>
      <p class="motto" lang="en">${esc(content.motto)}</p>
      <p class="hero-note" lang="zh-Hant">${esc(content.hub)}</p>
      <p class="gloss" lang="zh-Hant">${esc(ui.scope)}</p>
      <p class="gloss" lang="zh-Hant">${esc(ui.order)}</p>
      <p class="gloss" lang="zh-Hant">${esc(ui.session)}</p>
    </section>
    ${state.teacher ? `<p class="help" lang="zh-Hant">${esc(ui.teacherOn)}</p>` : ""}
    <div class="map">${cards}</div>
    <div class="row">${teacherButton()}</div>
    <p class="footer-note">${esc(content.footer)}</p>
    </div>`;
  }

  function play(step) {
    const mod = currentModule();
    const pct = state.total ? Math.round((state.answered / state.total) * 100) : 0;
    const help = state.showHelp ? `<div class="help" lang="zh-Hant">${rich(mod.help)}</div>` : "";
    const note = state.play.message;
    const banked = step.kind === "bank";
    const teacher = state.teacher ? `<p class="help" lang="zh-Hant">${esc(ui.teacherOn)}</p>` : "";
    return `<div class="main${banked ? " has-bank" : ""}" data-station="${esc(mod.id)}" data-kind="${esc(step.kind)}">
      <div class="progress" aria-hidden="true"><div style="width:${pct}%"></div></div>
      <div class="row" style="margin-top:0"><button type="button" class="text-btn" data-action="help">${state.showHelp ? "收起提示" : "提示"}</button>${teacherButton()}</div>
      ${teacher}${help}
      ${renderStep(step)}
      <p id="feedback" class="feedback ${note ? (note.ok ? "good" : "bad") : ""}"${note ? langAttr(note.text) : ""} aria-live="polite">${note ? esc(note.text) : ""}</p>
    </div>${banked ? bankHtml(step) : ""}`;
  }

  function holdNote(step) {
    if (!step || step.kind === "teach" || step.kind === "checklist") return "";
    if (showModel(step)) return "";
    return `<p class="gloss hold-note" lang="zh-Hant">${esc(ui.hold)}</p>`;
  }

  function sampleBlock(step) {
    const model = modelView(step);
    if (!model) return "";
    const note = model.note ? `<p lang="zh-Hant">${esc(model.note)}</p>` : "";
    return `<div class="why teacher-key"><p class="kicker">範例／教師用</p><p class="sample" lang="en">${esc(model.text)}</p>${note}</div>`;
  }

  function renderStep(step) {
    if (step.kind === "teach") return teachHtml(step);
    if (step.kind === "mcq") return mcqHtml(step);
    if (step.kind === "iconHunt") return iconHuntHtml(step);
    if (step.kind === "bank") return bankStoryHtml(step);
    if (step.kind === "fix") return fixHtml(step);
    if (step.kind === "type") return typeHtml(step);
    if (step.kind === "checklist") return checklistHtml(step);
    return "";
  }

  function teachHtml(step) {
    let body = "";
    if (step.intro) body += `<p lang="zh-Hant">${esc(step.intro)}</p>`;
    if (step.passage) {
      const spoken = step.passage.map((para) => para.replace(/\*\*/g, "")).join(" ");
      body += `<div class="passage">${step.passage.map((para) => `<p lang="en">${rich(para)}</p>`).join("")}</div>`;
      if (step.speak) {
        body += `<button type="button" class="text-btn" data-action="speak" data-word="${esc(spoken)}">朗讀短文</button>`;
      }
    }
    if (step.pairs) {
      body += `<ul class="pair-list">${step.pairs.map((pair) => `<li><button type="button" class="pair" data-action="speak" data-word="${esc(pair.en)}"><strong lang="en">${esc(pair.en)}</strong><span lang="zh-Hant">${esc(pair.zh)}</span><span class="gloss">朗讀</span></button></li>`).join("")}</ul>`;
    }
    if (step.callouts) {
      body += `<div class="callout" lang="zh-Hant">${step.callouts.map((line) => `<p>${rich(line)}</p>`).join("")}</div>`;
    }
    return `<section class="panel"><p class="kicker">學一學</p><h2 class="step-title"${langAttr(step.title)}>${esc(step.title)}</h2>${body}<button type="button" class="big-go" data-action="next">開始練習</button></section>`;
  }

  function continueLabel() {
    const mod = currentModule();
    const step = currentStep();
    const lastItem = !step.items || state.play.i + 1 >= step.items.length;
    const lastStep = state.step + 1 >= mod.steps.length;
    if (lastItem && lastStep) return "完成";
    if (lastItem) return "繼續";
    return "下一題";
  }

  function mcqHtml(step) {
    const item = currentItem(step);
    const total = step.items.length;
    const buttons = state.play.revealed ? "" : (state.play.options || item.options).map((option) => {
      const off = state.play.disabled[option] ? "disabled" : "";
      const flash = state.play.flash === option ? " is-wrong" : "";
      return `<button type="button" class="choice${flash}" data-action="mcq" data-option="${esc(option)}" ${langAttr(option)} ${off}>${esc(option)}</button>`;
    }).join("");
    const next = state.play.revealed
      ? `<button type="button" class="big-go" data-action="next-item">${continueLabel()}</button>`
      : "";
    return `<section class="panel"><p class="kicker">${esc(step.title)} · ${state.play.i + 1}/${total}</p><p lang="zh-Hant">${esc(step.intro || "")}</p><h2 class="step-title" lang="zh-Hant">${esc(item.q)}</h2>${holdNote(step)}<div class="choices">${buttons}</div>${sampleBlock(step)}${next}</section>`;
  }

  function iconHuntHtml(step) {
    const item = step.items[state.play.order[state.play.i]];
    const buttons = state.play.revealed ? "" : (state.play.pool || step.pool).map((name) => {
      const off = state.play.disabled[name] ? "disabled" : "";
      const flash = state.play.flash === name ? " is-wrong" : "";
      return `<button type="button" class="icon-pick is-text${flash}" data-action="hunt" data-id="${esc(name)}" ${off}><strong lang="en">${esc(name)}</strong></button>`;
    }).join("");
    const next = state.play.revealed
      ? `<button type="button" class="big-go" data-action="next-item">${continueLabel()}</button>`
      : "";
    return `<section class="panel"><p class="kicker">${esc(step.title)} · ${state.play.i + 1}/${step.items.length}</p><p lang="zh-Hant">${esc(step.intro || "")}</p><p class="prompt-word" lang="zh-Hant">${esc(item.say)}</p>${holdNote(step)}<div class="icon-grid">${buttons}</div>${sampleBlock(step)}${next}</section>`;
  }

  function blankButton(item) {
    const filled = state.play.slots[item.id];
    const locked = state.play.done[item.id];
    const cls = locked ? "blank is-locked" : state.play.selected ? "blank is-armed" : "blank";
    const label = filled || "______";
    const before = item.before || "";
    const after = item.after || "";
    const left = before && !/\s$/.test(before) ? " " : "";
    const right = after && !/^[\s.,!?;:，。！？]/.test(after) ? " " : "";
    return `<p class="story-bit" lang="en">${esc(before)}${left}<button type="button" class="${cls}" data-action="blank" data-id="${esc(item.id)}" ${locked ? "disabled" : ""}>${esc(label)}</button>${right}${esc(after)}</p>`;
  }

  function bankStoryHtml(step) {
    const bits = step.items.map((item) => blankButton(item)).join("");
    const done = step.items.every((item) => state.play.done[item.id]);
    const next = done ? `<button type="button" class="big-go" data-action="next">繼續</button>` : "";
    return `<section class="panel"><p class="kicker">${esc(step.title)}</p><p lang="zh-Hant">${esc(step.intro || "")}</p>${holdNote(step)}${bits}${sampleBlock(step)}${next}</section>`;
  }

  function bankHtml(step) {
    const chips = (state.play.chips || []).map((chip) => {
      const used = chipUsed(chip);
      const selected = state.play.selected === chip.id ? "is-selected" : "";
      return `<button type="button" class="chip ${selected}" data-action="chip" data-chip="${esc(chip.id)}" data-word="${esc(chip.word)}" ${used ? "disabled" : ""}>${esc(chip.word)}</button>`;
    }).join("");
    return `<div class="bank"><p class="gloss bank-note" lang="zh-Hant">點選英文，再點空格。</p><div class="bank-tray">${chips}</div></div>`;
  }

  function chipUsed(chip) {
    return Object.keys(state.play.done).some((id) => state.play.done[id] && state.play.chipOf && state.play.chipOf[id] === chip.id);
  }

  function typedField(kind) {
    if (state.play.revealed) return "";
    if (kind === "type") {
      return `<textarea class="type-box" data-type-input data-focus rows="6" lang="en" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off">${esc(state.play.draft || "")}</textarea>`;
    }
    return `<input class="type-box" data-fix-input data-focus lang="en" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" enterkeyhint="done" value="${esc(state.play.draft || "")}" aria-label="英文答案">`;
  }

  function fixHtml(step) {
    const item = currentItem(step);
    const next = state.play.revealed
      ? `<button type="button" class="big-go" data-action="next-item">${continueLabel()}</button>`
      : `<button type="button" class="big-go" data-action="submit">提交</button>`;
    return `<section class="panel"><p class="kicker">${esc(step.title)} · ${state.play.i + 1}/${step.items.length}</p><p lang="zh-Hant">${esc(step.intro || "")}</p><h2 class="step-title" lang="en">${esc(item.prompt)}</h2>${holdNote(step)}${typedField("fix")}${sampleBlock(step)}${next}</section>`;
  }

  function typeHtml(step) {
    const item = currentItem(step);
    const next = state.play.revealed
      ? `<button type="button" class="big-go" data-action="next-item">${continueLabel()}</button>`
      : `<button type="button" class="big-go" data-action="submit">提交</button>`;
    return `<section class="panel"><p class="kicker">${esc(step.title)} · ${state.play.i + 1}/${step.items.length}</p><p lang="zh-Hant">${esc(step.intro || "")}</p><p class="prompt-copy" lang="zh-Hant">${esc(item.prompt)}</p>${holdNote(step)}${typedField("type")}${sampleBlock(step)}${next}</section>`;
  }

  function checklistHtml(step) {
    const buttons = step.items.map((label, index) => {
      const on = !!state.play.ticks[index];
      return `<button type="button" class="tick${on ? " is-on" : ""}" data-action="tick" data-id="${index}" aria-pressed="${on ? "true" : "false"}"><span class="tick-box" aria-hidden="true">${on ? "✓" : ""}</span><span>${esc(label)}</span></button>`;
    }).join("");
    const all = step.items.every((_, index) => state.play.ticks[index]);
    const next = all
      ? `<button type="button" class="big-go" data-action="next">完成自查</button>`
      : `<p class="gloss" lang="zh-Hant">請逐項勾選。這張清單不計分。</p>`;
    return `<section class="panel"><p class="kicker">自查</p><h2 class="step-title">${esc(step.title)}</h2><p lang="zh-Hant">${esc(step.intro || "")}</p><div class="tick-list">${buttons}</div>${next}</section>`;
  }

  function result() {
    const mod = currentModule();
    const ids = content.modules.map((item) => item.id);
    const nextId = ids[ids.indexOf(mod.id) + 1];
    const misses = state.misses.length
      ? `<h3 lang="zh-Hant">再看一眼</h3><p class="kicker">範例／教師用</p><ul class="miss-list">${state.misses.map((miss) => `<li><strong${langAttr(miss.q)}>${esc(miss.q)}</strong><br><span lang="en">答案：${esc(miss.a)}</span>${miss.why ? `<br><span class="gloss"${langAttr(miss.why)}>${esc(miss.why)}</span>` : ""}</li>`).join("")}</ul>`
      : `<p lang="zh-Hant">全部一次答對。</p>`;
    const headline = state.earned === 3 ? "三星。" : state.earned === 2 ? "兩星。" : "完成這一關。";
    const all = content.modules.every((item) => (state.progress[item.id] || {}).stars > 0);
    return `<div class="main"><section class="panel" data-result data-station="${esc(mod.id)}" data-perfect="${state.perfect}" data-total="${state.total}">
      <p class="kicker">${esc(mod.zh)}完成</p>
      <h2 class="step-title">${headline}</h2>
      <div class="score-stars" aria-label="${state.earned} stars">${stars(state.earned)}</div>
      <p lang="zh-Hant">第一次就對 ${state.perfect}/${state.total}</p>
      ${misses}
      ${all ? `<div class="why"><strong lang="en">${esc(content.motto)}</strong><p lang="zh-Hant">四關都練過了。</p></div>` : ""}
      <div class="row">
        <button type="button" class="big-go" data-action="replay">再練一次</button>
        ${nextId ? `<button type="button" class="text-btn" data-action="open" data-module="${esc(nextId)}">下一關</button>` : ""}
        <button type="button" class="text-btn" data-action="home">回主頁</button>
      </div>
      <p class="footer-note">${esc(content.footer)}</p>
    </section></div>`;
  }

  function onMcq(option) {
    const step = currentStep();
    if (!step || state.play.revealed || state.play.disabled[option]) return;
    const item = currentItem(step);
    const result = grade(item.id, option === item.answer, item.hint);
    if (result.ok || result.reveal) {
      applyOutcome(result, item.id, item.q, item.answer, item.hint);
      state.play.revealed = true;
      state.play.sample = item.answer;
      state.play.flash = null;
    } else {
      applyOutcome(result, item.id, item.q, item.answer, item.hint);
      state.play.disabled[option] = true;
      state.play.flash = option;
    }
    render(false);
  }

  function onHunt(id) {
    const step = currentStep();
    if (!step || state.play.revealed || state.play.disabled[id]) return;
    const index = state.play.order[state.play.i];
    const item = step.items[index];
    const result = grade(item.id, id === item.answer, item.hint);
    if (result.ok || result.reveal) {
      applyOutcome(result, item.id, item.say, item.answer, item.hint);
      state.play.revealed = true;
      state.play.sample = item.answer;
      state.play.flash = null;
    } else {
      applyOutcome(result, item.id, item.say, item.answer, item.hint);
      state.play.disabled[id] = true;
      state.play.flash = id;
    }
    render(false);
  }

  function nextItem() {
    const step = currentStep();
    if (step.kind === "mcq") {
      advance(() => {
        const item = step.items[state.play.i];
        state.play.options = shuffle(item.options.slice());
      });
      return;
    }
    advance();
  }

  function advance(setup) {
    const step = currentStep();
    if (state.play.i + 1 >= step.items.length) {
      nextStep();
      return;
    }
    state.play.i += 1;
    state.play.revealed = false;
    state.play.message = null;
    state.play.sample = "";
    state.play.sampleNote = "";
    state.play.draft = "";
    state.play.disabled = {};
    state.play.flash = null;
    if (setup) setup();
    render(true);
  }

  function placeBank(chipId, blankId) {
    const step = currentStep();
    if (!step || step.kind !== "bank") return;
    const chip = (state.play.chips || []).find((entry) => entry.id === chipId);
    const item = step.items.find((entry) => entry.id === blankId);
    if (!chip || !item || state.play.done[item.id] || chipUsed(chip)) return;
    const result = grade(item.id, chip.word === item.answer, item.hint);
    if (result.ok || result.reveal) {
      const shown = result.ok ? chip.word : item.answer;
      if (result.ok) state.play.chipOf[item.id] = chip.id;
      else {
        const match = state.play.chips.find((entry) => entry.word === item.answer && !chipUsed(entry));
        if (match) state.play.chipOf[item.id] = match.id;
      }
      state.play.slots[item.id] = shown;
      state.play.done[item.id] = true;
      state.play.selected = null;
      state.play.sample = item.answer;
      applyOutcome(result, item.id, checks.blankSentence(item, "______"), item.answer, item.hint);
    } else {
      state.play.selected = null;
      state.play.sample = "";
      state.play.flash = item.id;
      applyOutcome(result, item.id, checks.blankSentence(item, "______"), item.answer, item.hint);
    }
    render(false);
    if (state.play.flash) {
      const blank = document.querySelector(`[data-action="blank"][data-id="${cssEscape(item.id)}"]`);
      if (blank) blank.classList.add("is-wrong");
    }
  }

  function cssEscape(value) {
    if (window.CSS && CSS.escape) return CSS.escape(value);
    return String(value).replace(/"/g, "");
  }

  function readField(selector) {
    const box = document.querySelector(selector);
    if (box) state.play.draft = box.value;
    return state.play.draft || "";
  }

  function onSubmit() {
    const step = currentStep();
    if (!step || state.play.revealed) return;
    const item = currentItem(step);
    const selector = step.kind === "fix" ? "[data-fix-input]" : "[data-type-input]";
    const typed = readField(selector);
    if (!checks.normalizeWritten(typed, false)) {
      state.play.message = { ok: false, text: ui.empty };
      render(false);
      return;
    }
    const mode = step.kind === "type" ? "dictation" : "fix";
    const correct = checks.answersMatch(typed, item.answer, mode);
    const result = grade(item.id, correct, item.hint);
    if (result.ok || result.reveal) {
      applyOutcome(result, item.id, item.prompt, item.answer, item.hint);
      state.play.revealed = true;
      state.play.sample = item.answer;
      state.play.sampleNote = step.kind === "type" && checks.softOrganising(typed, item.answer) ? ui.softNote : "";
    } else {
      state.play.sample = "";
      state.play.sampleNote = "";
      applyOutcome(result, item.id, item.prompt, item.answer, item.hint);
    }
    render(false);
  }

  function wireDrag() {
    document.querySelectorAll(".chip[data-chip]").forEach((chip) => {
      chip.addEventListener("pointerdown", (event) => {
        if (chip.disabled) return;
        chip.setPointerCapture(event.pointerId);
        const word = chip.dataset.word;
        const chipId = chip.dataset.chip;
        let moved = false;
        const ghost = document.createElement("div");
        ghost.className = "ghost-chip";
        ghost.textContent = word;
        const move = (ev) => {
          if (Math.abs(ev.clientX - event.clientX) + Math.abs(ev.clientY - event.clientY) > 12) {
            moved = true;
            if (!ghost.parentNode) document.body.appendChild(ghost);
          }
          ghost.style.left = `${ev.clientX}px`;
          ghost.style.top = `${ev.clientY}px`;
        };
        const up = (ev) => {
          ghost.remove();
          chip.removeEventListener("pointermove", move);
          chip.removeEventListener("pointerup", up);
          if (!moved) return;
          suppressClick = true;
          setTimeout(() => { suppressClick = false; }, 350);
          const el = document.elementFromPoint(ev.clientX, ev.clientY);
          const blank = el && el.closest("[data-action='blank']");
          if (blank && chipId) placeBank(chipId, blank.dataset.id);
        };
        chip.addEventListener("pointermove", move);
        chip.addEventListener("pointerup", up);
      });
    });
  }

  app.addEventListener("click", (event) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button || button.disabled) return;
    const action = button.dataset.action;
    if (action === "sound") {
      state.sound = !state.sound;
      if (state.sound) beep(660, 0.08);
      render(false);
      return;
    }
    if (action === "teacher") {
      state.teacher = !state.teacher;
      render(false);
      return;
    }
    if (action === "home") {
      state.screen = "home";
      state.moduleId = null;
      render(true);
      return;
    }
    if (action === "open") {
      startModule(button.dataset.module);
      return;
    }
    if (action === "help") {
      state.showHelp = !state.showHelp;
      render(false);
      return;
    }
    if (action === "speak") {
      speak(button.dataset.word);
      return;
    }
    if (action === "next") {
      nextStep();
      return;
    }
    if (action === "replay") {
      startModule(state.moduleId);
      return;
    }
    if (action === "mcq") {
      onMcq(button.dataset.option);
      return;
    }
    if (action === "hunt") {
      onHunt(button.dataset.id);
      return;
    }
    if (action === "next-item") {
      nextItem();
      return;
    }
    if (action === "chip") {
      const token = button.dataset.chip;
      state.play.selected = state.play.selected === token ? null : token;
      render(false);
      return;
    }
    if (action === "blank") {
      if (!state.play.selected) {
        state.play.message = { ok: false, text: "請先點下面的英文。" };
        render(false);
        return;
      }
      placeBank(state.play.selected, button.dataset.id);
      return;
    }
    if (action === "submit") {
      onSubmit();
      return;
    }
    if (action === "tick") {
      const id = button.dataset.id;
      state.play.ticks[id] = !state.play.ticks[id];
      render(false);
    }
  });

  app.addEventListener("input", (event) => {
    const fix = event.target.closest("[data-fix-input]");
    if (fix) state.play.draft = fix.value;
    const typed = event.target.closest("[data-type-input]");
    if (typed) state.play.draft = typed.value;
  });

  app.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.target.closest("[data-fix-input]")) {
      event.preventDefault();
      onSubmit();
    }
  });

  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  render(true);
})();
