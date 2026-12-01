const fs = require("fs");
const http = require("http");
const path = require("path");
const vm = require("vm");
const puppeteer = require("puppeteer-core");

const root = path.resolve(__dirname, "..");
const sandbox = {};
vm.runInNewContext(fs.readFileSync(path.join(root, "js/content.js"), "utf8"), sandbox);
const content = sandbox.B2_CONTENT;

function step(modId, kind) {
  return content.modules.find((mod) => mod.id === modId).steps.find((item) => item.kind === kind);
}

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome-stable",
    "/usr/bin/google-chrome",
    "/usr/local/bin/google-chrome",
  ].filter(Boolean);
  return candidates.find((file) => fs.existsSync(file));
}

function startServer() {
  const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
  };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    const file = path.resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(`${root}${path.sep}`)) {
      res.writeHead(403);
      res.end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

async function clickData(page, action, dataset) {
  const found = await page.evaluate((name, extra) => {
    const node = [...document.querySelectorAll(`[data-action="${name}"]`)].find((el) => {
      if (el.disabled) return false;
      return Object.entries(extra || {}).every(([key, value]) => el.dataset[key] === value);
    });
    if (!node) return false;
    node.click();
    return true;
  }, action, dataset || null);
  if (!found) throw new Error(`missing ${action} ${JSON.stringify(dataset || {})}`);
}

async function feedback(page) {
  return page.$eval("#feedback", (el) => el.textContent);
}

async function setField(page, selector, value) {
  await page.waitForSelector(selector);
  await page.$eval(selector, (el, next) => {
    el.value = next;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

async function noSample(page) {
  const count = await page.$$eval(".teacher-key", (nodes) => nodes.length);
  if (count) throw new Error("model answer was visible");
}

async function sampleIs(page, answer) {
  await page.waitForFunction((expected) => {
    const node = document.querySelector(".teacher-key .sample");
    return node && node.textContent === expected;
  }, {}, answer);
}

async function overflow(page) {
  const box = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    width: window.innerWidth,
  }));
  if (box.scroll > box.width + 1) throw new Error(`horizontal overflow ${box.scroll} > ${box.width}`);
}

async function walkRead(page) {
  await clickData(page, "open", { module: "read" });
  await page.waitForSelector(".passage");
  const passage = await page.$eval(".passage", (el) => el.textContent);
  if (passage.includes("events") || passage.includes("organizing")) throw new Error("passage shows the uncorrected wording");
  if (!passage.includes("activities") || !passage.includes("organising") || !passage.includes("sore throat")) {
    throw new Error("passage is missing a keyed phrase");
  }
  const strong = await page.$$eval(".passage strong", (nodes) => nodes.map((node) => node.textContent));
  if (!strong.includes("activities") || !strong.includes("When there is a drought, people may have very little food because a lot of plants die.")) {
    throw new Error(`bold phrases ${strong.join(" | ")}`);
  }
  const callout = await page.$eval(".callout", (el) => el.textContent);
  if (!callout.includes("溫習紙把 events 改成 activities。")) throw new Error("missing correction line");
  const struck = await page.$eval(".callout s", (el) => el.textContent);
  if (struck !== "events") throw new Error("events was not struck");
  await overflow(page);

  await clickData(page, "next");
  await page.waitForSelector("[data-action=mcq]");
  await clickData(page, "mcq", { option: "events" });
  if (await feedback(page) !== content.ui.retry) throw new Error(`first events miss: ${await feedback(page)}`);
  await noSample(page);
  const early = await page.evaluate(() => document.body.innerText);
  if (early.includes("溫習紙手寫把 events 改成 activities。")) throw new Error("reason showed on the first miss");

  await clickData(page, "mcq", { option: "expensive" });
  if (await feedback(page) !== "溫習紙手寫把 events 改成 activities。") throw new Error("second miss did not show the reason");
  await noSample(page);

  await clickData(page, "mcq", { option: "drought" });
  if (await feedback(page) !== content.ui.reveal) throw new Error("third miss did not ask for the model");
  await sampleIs(page, "activities");
  await clickData(page, "next-item");
  await page.waitForSelector("[data-result]");
  const result = await page.$eval("[data-result]", (el) => ({ perfect: el.dataset.perfect, total: el.dataset.total, station: el.dataset.station }));
  if (result.station !== "read" || result.total !== "1" || result.perfect !== "0") throw new Error(`read result ${JSON.stringify(result)}`);
}

async function walkPhrases(page) {
  await clickData(page, "open", { module: "phrases" });
  await page.waitForSelector(".pair-list");
  const cards = await page.$eval(".pair-list", (el) => el.innerHTML);
  if (/<img\b/i.test(cards) || /\p{Extended_Pictographic}/u.test(cards)) throw new Error("study list has a picture");
  await clickData(page, "next");
  await page.waitForSelector(".icon-grid");

  let first = true;
  const hunt = step("phrases", "iconHunt");
  while (await page.$("[data-kind=iconHunt] .prompt-word")) {
    const say = await page.$eval(".prompt-word", (el) => el.textContent.trim());
    const item = hunt.items.find((entry) => entry.say === say);
    const grid = await page.$eval(".icon-grid", (el) => el.innerHTML);
    if (/<img\b/i.test(grid) || grid.includes("emoji") || /\p{Extended_Pictographic}/u.test(grid)) throw new Error("answer card is not English text");
    const labels = await page.$$eval(".icon-pick", (nodes) => nodes.map((node) => node.textContent.trim()));
    if (labels.some((label) => /[\u4e00-\u9fff]/.test(label))) throw new Error("answer card includes Chinese");
    if (first) {
      const wrongs = hunt.pool.filter((word) => word !== item.answer).slice(0, 3);
      await clickData(page, "hunt", { id: wrongs[0] });
      if (await feedback(page) !== content.ui.retry) throw new Error("phrase first miss");
      await noSample(page);
      await clickData(page, "hunt", { id: wrongs[1] });
      if (await feedback(page) !== item.hint) throw new Error(`phrase hint ${await feedback(page)}`);
      await noSample(page);
      await clickData(page, "hunt", { id: wrongs[2] });
      await sampleIs(page, item.answer);
      first = false;
    } else {
      await clickData(page, "hunt", { id: item.answer });
      if (await feedback(page) !== content.ui.pass) throw new Error("phrase first try");
      await sampleIs(page, item.answer);
    }
    await clickData(page, "next-item");
  }

  await page.waitForSelector("[data-kind=bank]");
  await overflow(page);
  const bank = step("phrases", "bank");
  for (let index = 0; index < bank.items.length; index += 1) {
    const item = bank.items[index];
    if (index === 0) {
      const wrong = bank.bank.find((word) => word !== item.answer);
      await clickData(page, "chip", { word: wrong });
      await clickData(page, "blank", { id: item.id });
      if (await feedback(page) !== content.ui.retry) throw new Error("blank first miss");
      const blank = await page.evaluate((id) => [...document.querySelectorAll("[data-action=blank]")].find((node) => node.dataset.id === id).textContent, item.id);
      if (blank.includes(item.answer)) throw new Error("blank filled on the first miss");
    }
    await clickData(page, "chip", { word: item.answer });
    await clickData(page, "blank", { id: item.id });
    const filled = await page.evaluate((id) => [...document.querySelectorAll("[data-action=blank]")].find((node) => node.dataset.id === id).textContent, item.id);
    if (filled !== item.answer) throw new Error(`blank ${item.id} shows ${filled}`);
  }
  const story = await page.$eval("[data-kind=bank]", (el) => el.innerText);
  if (!story.includes("When there is a drought, people may have very little food because a lot of plants die.")) {
    throw new Error("p13 sentence did not join");
  }
  await clickData(page, "next");

  await page.waitForSelector("[data-fix-input]");
  const fix = step("phrases", "fix");
  await setField(page, "[data-fix-input]", "meaningful events");
  await clickData(page, "submit");
  if (await feedback(page) !== content.ui.retry) throw new Error("fix events first miss");
  await noSample(page);
  await setField(page, "[data-fix-input]", fix.items[0].answer);
  await clickData(page, "submit");
  await sampleIs(page, fix.items[0].answer);
  await clickData(page, "next-item");

  const wrongs = ["doctors", "little doctors", "very little doctor"];
  for (let index = 0; index < 3; index += 1) {
    await setField(page, "[data-fix-input]", wrongs[index]);
    await clickData(page, "submit");
  }
  await sampleIs(page, "very few doctors");
  if (await feedback(page) !== content.ui.reveal) throw new Error("fix third miss");
  await clickData(page, "next-item");

  await setField(page, "[data-fix-input]", fix.items[2].answer);
  await clickData(page, "submit");
  await sampleIs(page, fix.items[2].answer);
  await clickData(page, "next-item");

  await setField(page, "[data-fix-input]", "organizing a fundraising event");
  await clickData(page, "submit");
  if (await feedback(page) !== content.ui.retry) throw new Error("organizing was accepted on the fix");
  await noSample(page);
  await setField(page, "[data-fix-input]", "organising a fundraising event");
  await clickData(page, "submit");
  await sampleIs(page, "organising a fundraising event");
  await clickData(page, "next-item");

  await page.waitForSelector("[data-result]");
  const result = await page.$eval("[data-result]", (el) => el.dataset.total);
  if (result !== "29") throw new Error(`phrases total ${result}`);
}

async function walkComprehension(page) {
  await clickData(page, "open", { module: "comprehension" });
  const items = step("comprehension", "mcq").items;
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    await page.waitForFunction((q) => document.body.innerText.includes(q), {}, item.q);
    if (index === 0) {
      const wrongs = item.options.filter((option) => option !== item.answer);
      await clickData(page, "mcq", { option: wrongs[0] });
      if (await feedback(page) !== content.ui.retry) throw new Error("comprehension first miss");
      await noSample(page);
      await clickData(page, "mcq", { option: wrongs[1] });
      if (await feedback(page) !== item.hint) throw new Error("comprehension reason");
      await noSample(page);
    }
    await clickData(page, "mcq", { option: item.answer });
    await sampleIs(page, item.answer);
    await clickData(page, "next-item");
  }
  const result = await page.$eval("[data-result]", (el) => ({
    station: el.dataset.station,
    total: el.dataset.total,
    perfect: el.dataset.perfect,
  }));
  if (result.station !== "comprehension" || result.total !== "8" || result.perfect !== "7") {
    throw new Error(`comprehension result ${JSON.stringify(result)}`);
  }
}

async function walkDictation(page) {
  await clickData(page, "open", { module: "dictation" });
  await page.waitForSelector("[data-type-input]");
  await overflow(page);
  const items = step("dictation", "type").items;
  const pageText = await page.evaluate(() => document.body.innerText);
  if (pageText.includes(items[0].answer)) throw new Error("dictation showed the answer before submit");

  await setField(page, "[data-type-input]", `  ${items[0].answer.replace(/\.$/, "")}   `);
  await clickData(page, "submit");
  if (await feedback(page) !== content.ui.pass) throw new Error("d1 spacing");
  await sampleIs(page, items[0].answer);
  await clickData(page, "next-item");

  await setField(page, "[data-type-input]", items[1].answer);
  await clickData(page, "submit");
  await sampleIs(page, items[1].answer);
  await clickData(page, "next-item");

  await setField(page, "[data-type-input]", "They need to go to the forest to search beetles.");
  await clickData(page, "submit");
  if (await feedback(page) !== content.ui.retry) throw new Error("d3 first miss");
  await noSample(page);
  await setField(page, "[data-type-input]", "They need to go to the forest to search beetles.");
  await clickData(page, "submit");
  if (await feedback(page) !== items[2].hint) throw new Error("d3 hint");
  await noSample(page);
  await setField(page, "[data-type-input]", items[2].answer);
  await clickData(page, "submit");
  await sampleIs(page, items[2].answer);
  await clickData(page, "next-item");

  await setField(page, "[data-type-input]", items[3].answer.replace("very few doctors", "very little doctors"));
  await clickData(page, "submit");
  if (await feedback(page) !== content.ui.retry) throw new Error("very little doctors was accepted");
  const mid = await page.evaluate(() => document.body.innerText);
  if (mid.includes(items[3].hint)) throw new Error("d4 hint showed on the first miss");
  await setField(page, "[data-type-input]", items[3].answer);
  await clickData(page, "submit");
  await sampleIs(page, items[3].answer);
  await clickData(page, "next-item");

  const american = `${items[4].answer.replace(/organising/g, "organizing").replace(/ /g, "  ")}!`;
  await setField(page, "[data-type-input]", american);
  await clickData(page, "submit");
  if (await feedback(page) !== content.ui.pass) throw new Error("organizing was not accepted in dictation");
  await sampleIs(page, items[4].answer);
  const note = await page.$eval(".teacher-key", (el) => el.innerText);
  if (!note.includes(content.ui.softNote)) throw new Error("teacher key did not note organizing");
  await clickData(page, "next-item");

  const events = items[5].answer.replace("activities", "events");
  await setField(page, "[data-type-input]", events);
  await clickData(page, "submit");
  if (await feedback(page) !== content.ui.retry) throw new Error("events was accepted in dictation");
  const hidden = await page.evaluate(() => document.body.innerText);
  if (hidden.includes(items[5].answer) || hidden.includes("不是 events")) throw new Error("d6 leaked the model or the hint");
  await setField(page, "[data-type-input]", items[5].answer);
  await clickData(page, "submit");
  await sampleIs(page, items[5].answer);
  await clickData(page, "next-item");

  await page.waitForSelector(".tick");
  const checks = await page.$eval(".tick-list", (el) => el.textContent);
  ["organising 用英式拼寫", "activities 不是 events", "very few doctors（不是 very little doctors）", "sore throat、crowded small hut、donate money 拼啱"].forEach((line) => {
    if (!checks.includes(line)) throw new Error(`missing checklist ${line}`);
  });
  while (await page.$("[data-action=tick][aria-pressed=false]")) {
    await page.evaluate(() => {
      document.querySelector("[data-action=tick][aria-pressed=false]").click();
    });
  }
  await clickData(page, "next");
  const result = await page.$eval("[data-result]", (el) => ({
    station: el.dataset.station,
    total: el.dataset.total,
    perfect: el.dataset.perfect,
  }));
  if (result.station !== "dictation" || result.total !== "6") throw new Error(`dictation result ${JSON.stringify(result)}`);
  await overflow(page);
}

async function main() {
  const executablePath = chromePath();
  if (!executablePath) throw new Error("Chrome is not installed");
  const server = await startServer();
  const port = server.address().port;
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  try {
    await page.setViewport({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".hero h2");
    const home = await page.evaluate(() => ({
      title: document.title,
      h2: document.querySelector(".hero h2").textContent,
      sub: document.querySelector(".hero p:not(.kicker):not(.motto):not(.hero-note):not(.gloss)").textContent,
      motto: document.querySelector(".motto").textContent,
      hub: document.querySelector(".hero-note").textContent,
      stations: [...document.querySelectorAll(".quest h3")].map((node) => node.textContent.replace(/\s+/g, " ").trim()),
      hues: [...document.querySelectorAll(".quest-index")].map((node) => node.getAttribute("style")),
    }));
    if (home.title !== content.title || home.h2 !== content.title) throw new Error(`title ${home.title}`);
    if (home.sub !== content.subtitle) throw new Error(`subtitle ${home.sub}`);
    if (home.motto !== content.motto) throw new Error(`motto ${home.motto}`);
    if (home.hub !== content.hub) throw new Error(`hub ${home.hub}`);
    if (home.stations.join(" | ") !== "閱讀短文 Read the passage | 重點詞語 Key phrases | 理解練習 Comprehension | 默寫短文 Write the passage") {
      throw new Error(`stations ${home.stations.join(" | ")}`);
    }
    ["#0e8f7a", "#0b5cab", "#6c4ed4", "#e07a2f"].forEach((hue) => {
      if (!home.hues.some((style) => style.toLowerCase().includes(hue))) throw new Error(`missing hue ${hue}`);
    });
    const tokens = [["Lai", " Ho", " Shing"], ["P6", "C"], ["胡", "素貞"]].map((parts) => parts.join(""));
    const leaked = await page.evaluate((list) => list.find((token) => document.body.innerText.includes(token)) || "", tokens);
    if (leaked) throw new Error("page shows a student identifier");
    await overflow(page);
    await page.setViewport({ width: 1280, height: 800 });
    await overflow(page);
    await page.setViewport({ width: 390, height: 844 });

    await clickData(page, "open", { module: "dictation" });
    await clickData(page, "teacher");
    await sampleIs(page, step("dictation", "type").items[0].answer);
    await clickData(page, "teacher");
    await noSample(page);
    const hidden = await page.evaluate(() => document.body.innerText);
    if (hidden.includes(step("dictation", "type").items[0].answer)) throw new Error("answer stayed after teacher mode closed");
    await clickData(page, "home");

    await walkRead(page);
    await walkPhrases(page);
    await walkComprehension(page);
    await walkDictation(page);

    const stored = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
      cookie: document.cookie,
    }));
    if (stored.local.length || stored.session.length || stored.cookie) throw new Error(`persistent data ${JSON.stringify(stored)}`);
    await clickData(page, "home");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(".stars");
    const stars = await page.$$eval(".stars", (nodes) => nodes.map((node) => node.textContent));
    if (stars.length !== 4 || stars.some((text) => !text.includes("未玩過"))) throw new Error(`stars survived reload ${stars.join(" / ")}`);
    if (errors.length) throw new Error(errors.join("\n"));
    console.log("ok · walked four stations");
  } catch (err) {
    const text = await page.evaluate(() => document.body.innerText).catch(() => "");
    console.error(text.slice(0, 2500));
    await page.screenshot({ path: "/tmp/b2-walk.png", fullPage: true }).catch(() => {});
    throw err;
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
