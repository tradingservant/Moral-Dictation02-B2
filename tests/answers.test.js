const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const code = fs.readFileSync(path.join(root, "js/content.js"), "utf8");
const sandbox = {};
vm.runInNewContext(code, sandbox);
const content = sandbox.B2_CONTENT;
const checks = content.checks;

const failures = [];
function assert(cond, message) {
  if (!cond) failures.push(message);
}

assert(content.title === "Moral · Dictation (2) · B2", "title");
assert(content.subtitle === "Passage · Amy in Laos & Peter's fundraising", "subtitle");
assert(content.motto === "Read carefully. Spell carefully. Write carefully!", "motto");
assert(content.hub === "四關：閱讀短文、重點詞語、理解練習、默寫短文", "hub");
assert(content.student === "Moral", "student label");
assert(content.studentEn === undefined && content.className === undefined, "no class fields");
assert(content.footer === "Moral · Dictation (2) · B2", "footer");
assert(content.ui.retry === "再試一次", "retry copy");
assert(content.ui.pass === "太棒了！", "pass copy");
assert(content.ui.again === "今次對了！", "again copy");
assert(content.ui.reveal === "請看範例／教師用。", "reveal copy");
assert(content.ui.empty === "請先輸入英文。", "empty copy");
assert(content.ui.softNote.includes("organizing") && content.ui.softNote.includes("organising"), "soft note");

const ids = content.modules.map((mod) => mod.id);
assert(ids.join() === "read,phrases,comprehension,dictation", "module ids");

const hues = { read: "#0e8f7a", phrases: "#0b5cab", comprehension: "#6c4ed4", dictation: "#e07a2f" };
const names = {
  read: ["閱讀短文", "Read the passage", "Amy 在老撾，Peter 籌款幫助窮人", "先讀兩段短文。留意粗體重點，以及紙上改正：meaningful activities（不是 events）。"],
  phrases: ["重點詞語", "Key phrases", "短文粗體部分：意思同拼寫", "題目用中文。答案是英文。留意 organising、sore throat、very few doctors。"],
  comprehension: ["理解練習", "Comprehension", "讀完短文後作答", "根據 B2 兩段短文選正確答案。"],
  dictation: ["默寫短文", "Write the passage", "按提示寫出短文句子", "像默書：先看中文提示，再打出英文。可以分段寫。提交後才顯示答案。"],
};
content.modules.forEach((mod) => {
  assert(mod.hue === hues[mod.id], `${mod.id} hue`);
  assert(mod.zh === names[mod.id][0] && mod.en === names[mod.id][1], `${mod.id} name`);
  assert(mod.blurb === names[mod.id][2], `${mod.id} blurb`);
  assert(mod.help === names[mod.id][3], `${mod.id} help`);
});

const expectedCounts = { read: 1, phrases: 29, comprehension: 8, dictation: 6 };
let total = 0;
content.modules.forEach((mod) => {
  const n = mod.steps.reduce((sum, step) => sum + checks.countItems(step), 0);
  total += n;
  assert(n === expectedCounts[mod.id], `${mod.id} graded ${n}`);
});
assert(total === 44, `total ${total}`);

function findStep(modId, kind) {
  return content.modules.find((mod) => mod.id === modId).steps.find((step) => step.kind === kind);
}

const glosses = [
  ["spent two months", "待了兩個月"],
  ["crowded small hut", "擠迫的小茅屋"],
  ["to search for beetles", "去尋找甲蟲"],
  ["When there is a drought, people may have very little food because a lot of plants die.", "當有乾旱時，人們可能只有很少食物，因為很多植物會死。"],
  ["sore throat", "喉嚨痛"],
  ["very few doctors", "很少醫生"],
  ["to do some charity work to help the poor", "做一些慈善工作幫助窮人"],
  ["organising a fundraising event", "舉辦籌款活動"],
  ["to sell some old clothes", "賣一些舊衣服"],
  ["donate money", "捐錢"],
  ["activities", "活動（不是 events）"],
  ["learn to treasure everything", "學習珍惜一切"],
  ["will support it", "會支持它"],
];
assert(content.glossPairs.length === 13, "13 glosses");
content.glossPairs.forEach((pair, index) => {
  assert(pair.en === glosses[index][0] && pair.zh === glosses[index][1], `gloss ${index} ${pair.en}`);
});

const teach = findStep("read", "teach");
assert(teach.callouts[0] === "溫習紙把 events 改成 activities。", "callout line");
assert(teach.callouts[1].includes("meaningful ~~events~~") && teach.callouts[1].includes("**activities**"), "correction mark");
assert(teach.callouts[1].includes("寫 events 是錯的。"), "events is wrong");
const plain = teach.passage.map((para) => para.replace(/\*\*/g, "")).join(" ");
const bolds = teach.passage.join("\n").match(/\*\*(.+?)\*\*/g).map((item) => item.slice(2, -2));
assert(bolds.join("|") === [
  "spent two months",
  "crowded small hut",
  "to search for beetles",
  "When there is a drought, people may have very little food because a lot of plants die.",
  "sore throat",
  "very few doctors",
  "to do some charity work to help the poor",
  "organising a fundraising event",
  "to sell some old clothes",
  "donate money",
  "activities",
  "learn to treasure everything",
  "will support it",
].join("|"), "bold phrases");
assert(!/\bevents\b/.test(plain), "passage body has no events");
assert(!/organizing/i.test(plain), "passage uses organising");
assert(plain.includes("meaningful activities") && plain.includes("sore throat"), "corrected passage");

const readMcq = findStep("read", "mcq").items[0];
assert(readMcq.q === "「這些是有意義的 ______」正確詞是？", "read question");
assert(readMcq.options.join("|") === "activities|events|expensive|drought", "read options");
assert(readMcq.answer === "activities", "read answer");
assert(readMcq.hint === "溫習紙手寫把 events 改成 activities。", "read why");

const hunt = findStep("phrases", "iconHunt");
assert(hunt.hideIcons === true, "text cards");
assert(hunt.items.length === 12 && hunt.pool.length === 12, "12 matches");
const huntAnswers = [
  "spent two months",
  "crowded small hut",
  "to search for beetles",
  "sore throat",
  "very few doctors",
  "organising a fundraising event",
  "to sell some old clothes",
  "donate money",
  "activities",
  "learn to treasure everything",
  "will support it",
  "to do some charity work to help the poor",
];
hunt.items.forEach((item, index) => {
  assert(item.answer === huntAnswers[index], `hunt answer ${index}`);
  assert(item.say === glosses.find((pair) => pair[0] === item.answer)[1], `hunt say ${item.answer}`);
  assert(hunt.pool.includes(item.answer), `pool ${item.answer}`);
  assert(!item.emoji && !item.image, `no picture ${item.id}`);
  assert(item.hint && item.hint !== item.answer, `hunt hint ${item.id}`);
});
assert(!hunt.items.some((item) => item.answer.startsWith("When there is a drought")), "drought sentence stays out of the cards");

const bank = findStep("phrases", "bank");
const stems = {
  p1: "Amy ______ in Laos with Annie.",
  p2: "They live in a ______.",
  p3: "They go to the forest ______.",
  p4: "Amy had a ______.",
  p5: "There are ______ in Laos.",
  p6: "Peter is planning ______.",
  p7: "He suggests ______.",
  p8: "He wants to run a second-hand stall ______.",
  p9: "Classmates can ______ to the poor.",
  p10: "These are meaningful ______.",
  p11: "\u2026 for everyone to ______.",
  p12: "He hopes more students ______.",
  p13: "______, people may have very little food because a lot of plants die.",
};
const bankAnswers = {
  p1: "spent two months",
  p2: "crowded small hut",
  p3: "to search for beetles",
  p4: "sore throat",
  p5: "very few doctors",
  p6: "to do some charity work to help the poor",
  p7: "organising a fundraising event",
  p8: "to sell some old clothes",
  p9: "donate money",
  p10: "activities",
  p11: "learn to treasure everything",
  p12: "will support it",
  p13: "When there is a drought",
};
assert(bank.items.length === 13, "13 blanks");
assert(bank.bank.join("|") === Object.values(bankAnswers).join("|"), "bank chips");
bank.items.forEach((item) => {
  assert(checks.blankSentence(item) === stems[item.id], `stem ${item.id} ${checks.blankSentence(item)}`);
  assert(item.answer === bankAnswers[item.id], `bank answer ${item.id}`);
  assert(checks.blankSentence(item, item.answer).includes(item.answer), `filled ${item.id}`);
  assert(item.hint && !item.hint.includes(item.answer) || item.answer === "activities", `bank hint ${item.id}`);
});
assert(checks.blankSentence(bank.items.find((item) => item.id === "p13"), "When there is a drought") === "When there is a drought, people may have very little food because a lot of plants die.", "p13 filled");
assert(!bank.bank.includes("events") && !bank.bank.includes("organizing"), "bank offers the corrected forms");

const fix = findStep("phrases", "fix");
const fixRows = [
  ["f1", "Fix: meaningful events", "meaningful activities"],
  ["f2", "Fix: very little doctors", "very few doctors"],
  ["f3", "Fix: search beetles（欠詞）", "to search for beetles"],
  ["f4", "Fix: organizing a fundraising event（美式拼寫）", "organising a fundraising event"],
];
assert(fix.items.length === 4, "4 fixes");
fix.items.forEach((item, index) => {
  assert(item.id === fixRows[index][0] && item.prompt === fixRows[index][1] && item.answer === fixRows[index][2], `fix ${item.id}`);
  assert(checks.answersMatch(item.answer, item.answer, "fix"), `fix self ${item.id}`);
  assert(!checks.answersMatch(item.prompt.replace(/^Fix:\s*/, ""), item.answer, "fix"), `prompt is wrong ${item.id}`);
});
assert(!checks.answersMatch("meaningful events", "meaningful activities", "fix"), "events fix rejected");
assert(!checks.answersMatch("very little doctors", "very few doctors", "fix"), "little doctors fix rejected");
assert(!checks.answersMatch("search beetles", "to search for beetles", "fix"), "missing words rejected");
assert(!checks.answersMatch("organizing a fundraising event.", "organising a fundraising event", "fix"), "fix does not accept organizing");
assert(checks.answersMatch("  meaningful   activities. ", "meaningful activities", "fix"), "fix spacing and trailing stop");

const comp = findStep("comprehension", "mcq").items;
const compRows = [
  ["c1", "Amy 的工作是？", "an aid worker|a doctor|a teacher|a sponsor", "an aid worker"],
  ["c2", "Amy 在 Laos 待了多久？", "two months|two weeks|two years|two days", "two months"],
  ["c3", "Annie 一家住在？", "a crowded small hut|a big flat|a bright school|an expensive hotel", "a crowded small hut"],
  ["c4", "乾旱時為什麼可能很少食物？", "a lot of plants die|there are too many doctors|flags are expensive|water is bright", "a lot of plants die"],
  ["c5", "Amy 害怕是因為 Laos ______。", "has very few doctors|has too many doctors|has no beetles|has a tsunami every day", "has very few doctors"],
  ["c6", "Peter 建議？", "organising a fundraising event|buying an expensive phone|sleeping in a hut|searching for a typhoon", "organising a fundraising event"],
  ["c7", "Peter 想開什麼攤？", "a second-hand stall|a typhoon stall|a doctor stall|a drought stall", "a second-hand stall"],
  ["c8", "Peter 希望更多同學怎樣？", "will support it|will buy a hut|will drink dirty water|will have a sore throat", "will support it"],
];
assert(comp.length === 8, "8 comprehension");
comp.forEach((item, index) => {
  const row = compRows[index];
  assert(item.id === row[0] && item.q === row[1], `comp q ${item.id}`);
  assert(item.options.join("|") === row[2], `comp options ${item.id}`);
  assert(item.answer === row[3], `comp answer ${item.id}`);
  assert(item.options.includes(item.answer), `comp option has answer ${item.id}`);
  assert(new Set(item.options).size === 4, `comp four ${item.id}`);
  assert(item.hint && !item.hint.includes(item.answer), `comp hint hides the English answer ${item.id}`);
  assert(/[\u4e00-\u9fff]/.test(item.q), `comp Chinese ${item.id}`);
  assert(!/[\u4e00-\u9fff]/.test(item.answer), `comp English ${item.id}`);
});

const dict = findStep("dictation", "type").items;
const dictRows = [
  ["d1", "Amy 是援助工作者。她在老撾和 Annie 待了兩個月。", "Amy is an aid worker. She spent two months in Laos with Annie."],
  ["d2", "老撾的生活很艱苦。Annie 和她的家人只住在一間擠迫的小茅屋。", "The life in Laos is hard. Annie and her family only live in a crowded small hut."],
  ["d3", "他們需要到森林去尋找甲蟲。", "They need to go to the forest to search for beetles."],
  ["d4", "當有乾旱時，人們可能只有很少食物，因為很多植物會死。Amy 喉嚨痛。她很害怕，因為老撾很少醫生。", "When there is a drought, people may have very little food because a lot of plants die. Amy had a sore throat. She was scared because there are very few doctors in Laos."],
  ["d5", "Peter 計劃做一些慈善工作幫助窮人。他建議舉辦一場籌款活動。他想擺二手攤賣一些舊衣服。", "Peter is planning to do some charity work to help the poor. He suggests organising a fundraising event. He wants to run a second-hand stall to sell some old clothes."],
  ["d6", "他也想邀請同學捐錢給窮人。他認為這些是有意義的活動，讓大家學習珍惜一切。他希望有更多學生會支持它。", "He also wants to invite his classmates to donate money to the poor. He thinks these are meaningful activities for everyone to learn to treasure everything. He hopes that more students will support it."],
];
assert(dict.length === 6, "6 dictation segments");
dict.forEach((item, index) => {
  const row = dictRows[index];
  assert(item.id === row[0] && item.prompt === row[1] && item.answer === row[2], `dict ${item.id}`);
  assert(checks.answersMatch(item.answer, item.answer, "dictation"), `dict self ${item.id}`);
  assert(checks.answersMatch(`  ${item.answer.replace(/[.!?]+$/, "")}!!!  `, item.answer, "dictation"), `trailing punct ${item.id}`);
  assert(checks.answersMatch(item.answer.replace(/ /g, "   "), item.answer, "dictation"), `extra spaces ${item.id}`);
  assert(!checks.answersMatch(item.answer[0].toLowerCase() + item.answer.slice(1), item.answer, "dictation"), `case ${item.id}`);
  assert(!item.hint.includes(item.answer), `dict hint is not the model ${item.id}`);
  if (item.answer.includes(". ")) {
    assert(!checks.answersMatch(item.answer.replace(". ", " "), item.answer, "dictation"), `internal stop ${item.id}`);
  }
});
assert(plain === dict.map((item) => item.answer).join(" "), "dictation rebuilds the passage");
const d4 = dict.find((item) => item.id === "d4");
const d5 = dict.find((item) => item.id === "d5");
const d6 = dict.find((item) => item.id === "d6");
assert(!checks.answersMatch(d4.answer.replace(", ", " "), d4.answer, "dictation"), "comma stays");
assert(!checks.answersMatch(d4.answer.replace("very few doctors", "very little doctors"), d4.answer, "dictation"), "very little doctors fails");
assert(!checks.answersMatch(d5.answer.replace("second-hand", "second hand"), d5.answer, "dictation"), "hyphen stays");
assert(checks.answersMatch(d5.answer.replace(/organising/g, "organizing"), d5.answer, "dictation"), "organizing loose accept");
assert(checks.answersMatch(d5.answer.replace(/organising/g, "ORGANIZING") + "??", d5.answer, "dictation"), "ORGANIZING loose accept");
assert(checks.softOrganising(d5.answer.replace(/organising/g, "organizing"), d5.answer), "soft flag");
assert(!checks.softOrganising(d5.answer, d5.answer), "British is not the soft path");
assert(!checks.answersMatch(d6.answer.replace("activities", "events"), d6.answer, "dictation"), "events is not activities");
assert(checks.normalizeWritten("meaningful events", true) === "meaningful events", "events is never rewritten");
assert(checks.normalizeWritten("organizing", true) === "organising", "organizing folds only when asked");
assert(!checks.answersMatch("fundraising events", "fundraising event", "dictation"), "events does not match event");

const list = findStep("dictation", "checklist");
assert(checks.countItems(list) === 0, "checklist ungraded");
assert(list.items.join("|") === [
  "organising 用英式拼寫",
  "activities 不是 events",
  "very few doctors（不是 very little doctors）",
  "sore throat、crowded small hut、donate money 拼啱",
].join("|"), "checklist");

const hint = "溫習紙手寫把 events 改成 activities。";
const first = checks.gradeAttempt(0, false, hint);
assert(first.text === "再試一次" && first.reveal === false && first.misses === 1, "first miss is only retry");
const second = checks.gradeAttempt(1, false, hint);
assert(second.text === hint && second.reveal === false && second.misses === 2, "second miss shows the reason");
const third = checks.gradeAttempt(2, false, hint);
assert(third.reveal === true && third.text === "請看範例／教師用。" && !third.text.includes("activities"), "third miss reveals without putting the answer in the retry line");
assert(checks.gradeAttempt(0, true, hint).text === "太棒了！" && checks.gradeAttempt(0, true, hint).first === true, "first-try pass");
assert(checks.gradeAttempt(1, true, hint).text === "今次對了！" && checks.gradeAttempt(1, true, hint).first === false, "recovered pass");

const keyed = [];
content.modules.forEach((mod) => {
  mod.steps.forEach((step) => {
    (step.items || []).forEach((item) => {
      if (item && item.answer) keyed.push(item);
    });
  });
});
assert(keyed.length === 44, `keyed answers ${keyed.length}`);
keyed.forEach((item) => {
  assert(!/organizing/i.test(item.answer), `keyed form is organising ${item.id}`);
  assert(!/\bevents\b/i.test(item.answer), `keyed form is not events ${item.id}`);
});

const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
const css = fs.readFileSync(path.join(root, "css/styles.css"), "utf8");

assert(!game.includes("localStorage") && !game.includes("sessionStorage") && !game.includes("indexedDB"), "scores stay in memory");
assert(!game.includes("document.cookie"), "no cookies");
assert(game.includes("gradeAttempt"), "retry policy comes from the key file");
assert(game.includes("範例／教師用"), "model answers are labelled");
assert(game.includes("hideIcons") || game.includes("is-text"), "phrase cards are text");
assert(!game.includes("Amy is an aid worker"), "dictation answer stays in content");
assert(!game.includes("meaningful activities"), "activities answer stays in content");
assert(!html.includes("Amy is an aid worker") && !html.includes("organising") && !html.includes("activities"), "html has no answer key");
assert(!/href="\//.test(html) && !/src="\//.test(html), "relative html paths");
assert(html.includes('lang="zh-Hant"'), "page language");
assert(html.includes("manifest.webmanifest") && html.includes("js/content.js") && html.includes("js/game.js"), "assets");
assert(html.includes("<title>Moral · Dictation (2) · B2</title>"), "document title");
assert(manifest.name === "Moral · Dictation (2) · B2", "manifest name");
assert(manifest.short_name === "Moral B2", "manifest short name");
assert(manifest.start_url === "./" && manifest.scope === "./" && manifest.display === "standalone", "manifest scope");
assert(manifest.icons.some((icon) => icon.sizes === "192x192") && manifest.icons.some((icon) => icon.sizes === "512x512"), "manifest icons");
assert(!JSON.stringify(manifest).includes("http://") && !JSON.stringify(manifest).includes("https://"), "manifest stays relative");
assert(sw.includes("./index.html") && sw.includes("./js/content.js") && sw.includes("moral-dictation02-b2-v1"), "service worker");
assert(!/["']\/(?!\/)/.test(sw), "service worker avoids site-root paths");
assert(fs.existsSync(path.join(root, ".nojekyll")), "nojekyll is present for a later Pages setup");
assert(!fs.existsSync(path.join(root, ".github")), "no workflows");
assert(css.includes("#0e8f7a") && css.includes("#0b5cab") && css.includes("#6c4ed4") && css.includes("#e07a2f"), "station colours");

assert(readme.includes("Moral · Dictation (2) · B2"), "readme title");
assert(readme.includes("Read carefully. Spell carefully. Write carefully!"), "readme motto");
assert(readme.includes("npm test"), "readme tests");
assert(/pull request/i.test(readme), "readme pr only");
assert(readme.includes("activities") && readme.includes("organising"), "readme locked spellings");
assert(readme.includes("python3 -m http.server"), "local server");

function walk(dir, out) {
  fs.readdirSync(dir).forEach((name) => {
    if (name === ".git" || name === "node_modules") return;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  });
  return out;
}
const files = walk(root, []);
assert(!files.some((file) => /\.(pdf|jpe?g|heic|webp)$/i.test(file)), "no worksheet scans");
const pngs = files.filter((file) => file.endsWith(".png"));
assert(pngs.length === 2, "only the two app icons");
pngs.forEach((file) => {
  const bytes = fs.readFileSync(file);
  assert(bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47, `png ${path.basename(file)}`);
});
assert(fs.existsSync(path.join(root, "icons/favicon.svg")), "favicon");

const pii = [["Lai", " Ho", " Shing"], ["Ho", " Shing"], ["P6", "C"], ["P6", "A"], ["P6", "B"], ["P6", "D"], ["胡", "素貞"]].map((parts) => parts.join(""));
const siteFiles = files.filter((file) => !file.includes(`${path.sep}tests${path.sep}`));
siteFiles.forEach((file) => {
  if (file.endsWith(".png")) return;
  const text = fs.readFileSync(file, "utf8");
  pii.forEach((token) => assert(!text.includes(token), `identifier in ${path.relative(root, file)}`));
  assert(!text.includes("local" + "Storage"), `storage in ${path.relative(root, file)}`);
  assert(!text.includes("session" + "Storage"), `session storage in ${path.relative(root, file)}`);
});
files.forEach((file) => {
  if (file.endsWith(".png")) return;
  const text = fs.readFileSync(file, "utf8");
  pii.forEach((token) => assert(!text.includes(token), `identifier in ${path.relative(root, file)}`));
});

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(`ok · ${content.title} · graded ${total}`);
