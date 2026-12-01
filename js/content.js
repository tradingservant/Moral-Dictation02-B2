/* Moral · Dictation (2) · B2
   Passage practice only. Keys stay in this file and are shown after submit
   or in teacher mode. Scores are not stored here. */
(function () {
  "use strict";

  const UI = {
    retry: "再試一次",
    pass: "太棒了！",
    again: "今次對了！",
    reveal: "請看範例／教師用。",
    empty: "請先輸入英文。",
    hold: "範例／教師用會在提交後，或開啟教師模式才顯示。",
    teacherOn: "教師模式已開啟。範例／教師用答案會顯示。學生練習時請關閉。",
    session: "分數只留在這一次練習，關閉頁面就會清除。",
    scope: "本站只練 B2 短文，不包括詞彙、背誦或文法。",
    order: "建議順序：閱讀、詞語、理解、默寫。",
    teacherOpen: "教師模式",
    teacherShut: "關閉教師模式",
    softNote: "已寬鬆接受 organizing。教師答案是英式拼寫 organising。",
  };

  const passage = [
    "Amy is an aid worker. She **spent two months** in Laos with Annie. The life in Laos is hard. Annie and her family only live in a **crowded small hut**. They need to go to the forest **to search for beetles**. **When there is a drought, people may have very little food because a lot of plants die.** Amy had a **sore throat**. She was scared because there are **very few doctors** in Laos.",
    "Peter is planning **to do some charity work to help the poor**. He suggests **organising a fundraising event**. He wants to run a second-hand stall **to sell some old clothes**. He also wants to invite his classmates to **donate money** to the poor. He thinks these are meaningful **activities** for everyone to **learn to treasure everything**. He hopes that more students **will support it**.",
  ];

  const glossPairs = [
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

  const gloss = Object.fromEntries(glossPairs);

  function normalizeWritten(value, foldOrganising) {
    let text = String(value || "")
      .replace(/\u00A0/g, " ")
      .replace(/[\u2018\u2019\u02BC\u00B4]/g, "'")
      .replace(/[\u201C\u201D]/g, "\"");
    if (foldOrganising) text = text.replace(/organizing/gi, "organising");
    text = text.replace(/\s+/g, " ").trim();
    text = text.replace(/[.!?。！？；;，,、：:]+$/g, "").trim();
    return text;
  }

  function answersMatch(input, expected, mode) {
    const fold = mode === "dictation";
    const wants = Array.isArray(expected) ? expected : [expected];
    const got = normalizeWritten(input, fold);
    if (!got) return false;
    return wants.some((item) => got === normalizeWritten(item, fold));
  }

  function softOrganising(input, expected) {
    if (!/organizing/i.test(String(input || ""))) return false;
    return answersMatch(input, expected, "dictation");
  }

  function gradeAttempt(priorMisses, correct, hint) {
    const prior = priorMisses || 0;
    if (correct) {
      return {
        ok: true,
        reveal: true,
        misses: prior,
        first: prior === 0,
        text: prior === 0 ? UI.pass : UI.again,
      };
    }
    const misses = prior + 1;
    if (misses === 1) {
      return { ok: false, reveal: false, misses: misses, first: false, text: UI.retry };
    }
    if (misses === 2) {
      const reason = String(hint || "").trim();
      return { ok: false, reveal: false, misses: misses, first: false, text: reason || UI.retry };
    }
    return { ok: false, reveal: true, misses: misses, first: false, text: UI.reveal };
  }

  function countItems(step) {
    if (!step || step.kind === "teach" || step.kind === "checklist") return 0;
    if (step.items) return step.items.length;
    return 0;
  }

  function blankSentence(item, fill) {
    const word = fill || "______";
    const before = item.before || "";
    const after = item.after || "";
    let text = before;
    if (before && !/\s$/.test(before)) text += " ";
    text += word;
    if (after && !/^[\s.,!?;:，。！？]/.test(after)) text += " ";
    text += after;
    return text.replace(/ +/g, " ").trim();
  }

  const matchSpec = [
    ["h1", "spent two months", "兩個月，英文要有 two。"],
    ["h2", "crowded small hut", "又擠又小的屋子。"],
    ["h3", "to search for beetles", "記得 to 和 for。"],
    ["h4", "sore throat", "喉嚨痛，留意 throat 的拼寫。"],
    ["h5", "very few doctors", "用 few，不是 little。"],
    ["h6", "organising a fundraising event", "選英式拼寫的那一張。"],
    ["h7", "to sell some old clothes", "賣舊衣服。"],
    ["h8", "donate money", "捐出的是錢。"],
    ["h9", "activities", "溫習紙手寫把 events 改成 activities。"],
    ["h10", "learn to treasure everything", "學習珍惜。"],
    ["h11", "will support it", "會支持。"],
    ["h12", "to do some charity work to help the poor", "幫助窮人的慈善工作。"],
  ];

  const blankSpec = [
    ["p1", "Amy", "in Laos with Annie.", "spent two months", "她待在老撾的時間。"],
    ["p2", "They live in a", ".", "crowded small hut", "屋子又擠又小。"],
    ["p3", "They go to the forest", ".", "to search for beetles", "記得 to 和 for。"],
    ["p4", "Amy had a", ".", "sore throat", "她的喉嚨不舒服。"],
    ["p5", "There are", "in Laos.", "very few doctors", "醫生要用 few，不是 little。"],
    ["p6", "Peter is planning", ".", "to do some charity work to help the poor", "他想做幫助窮人的工作。"],
    ["p7", "He suggests", ".", "organising a fundraising event", "請用英式拼寫，不是 organizing。"],
    ["p8", "He wants to run a second-hand stall", ".", "to sell some old clothes", "攤檔賣的是舊衣服。"],
    ["p9", "Classmates can", "to the poor.", "donate money", "同學可以給出錢。"],
    ["p10", "These are meaningful", ".", "activities", "溫習紙手寫把 events 改成 activities。"],
    ["p11", "\u2026 for everyone to", ".", "learn to treasure everything", "學習去珍惜。"],
    ["p12", "He hopes more students", ".", "will support it", "他希望同學支持。"],
    ["p13", "", ", people may have very little food because a lot of plants die.", "When there is a drought", "開頭是乾旱的時候。"],
  ];

  const fixSpec = [
    ["f1", "Fix: meaningful events", "meaningful activities", "溫習紙手寫把 events 改成 activities。"],
    ["f2", "Fix: very little doctors", "very few doctors", "醫生是可數名詞，用 few，不用 little。"],
    ["f3", "Fix: search beetles（欠詞）", "to search for beetles", "要補 to 和 for。"],
    ["f4", "Fix: organizing a fundraising event（美式拼寫）", "organising a fundraising event", "這是美式拼寫，請改成英式。"],
  ];

  const readMcq = {
    id: "r1",
    q: "「這些是有意義的 ______」正確詞是？",
    options: ["activities", "events", "expensive", "drought"],
    answer: "activities",
    hint: "溫習紙手寫把 events 改成 activities。",
  };

  const comprehension = [
    ["c1", "Amy 的工作是？", ["an aid worker", "a doctor", "a teacher", "a sponsor"], "an aid worker", "短文說 Amy 是援助工作者。"],
    ["c2", "Amy 在 Laos 待了多久？", ["two months", "two weeks", "two years", "two days"], "two months", "她和 Annie 一起待了兩個月。"],
    ["c3", "Annie 一家住在？", ["a crowded small hut", "a big flat", "a bright school", "an expensive hotel"], "a crowded small hut", "他們住在擠迫的小茅屋。"],
    ["c4", "乾旱時為什麼可能很少食物？", ["a lot of plants die", "there are too many doctors", "flags are expensive", "water is bright"], "a lot of plants die", "因為很多植物會死。"],
    ["c5", "Amy 害怕是因為 Laos ______。", ["has very few doctors", "has too many doctors", "has no beetles", "has a tsunami every day"], "has very few doctors", "因為那裏很少醫生。"],
    ["c6", "Peter 建議？", ["organising a fundraising event", "buying an expensive phone", "sleeping in a hut", "searching for a typhoon"], "organising a fundraising event", "他建議辦籌款活動，要用英式拼寫。"],
    ["c7", "Peter 想開什麼攤？", ["a second-hand stall", "a typhoon stall", "a doctor stall", "a drought stall"], "a second-hand stall", "他想開二手攤。"],
    ["c8", "Peter 希望更多同學怎樣？", ["will support it", "will buy a hut", "will drink dirty water", "will have a sore throat"], "will support it", "他希望更多學生支持。"],
  ];

  const dictation = [
    ["d1", "Amy 是援助工作者。她在老撾和 Annie 待了兩個月。", "Amy is an aid worker. She spent two months in Laos with Annie.", "先寫她的工作，再寫待了兩個月。"],
    ["d2", "老撾的生活很艱苦。Annie 和她的家人只住在一間擠迫的小茅屋。", "The life in Laos is hard. Annie and her family only live in a crowded small hut.", "兩句：生活艱苦，以及擠迫的小茅屋。"],
    ["d3", "他們需要到森林去尋找甲蟲。", "They need to go to the forest to search for beetles.", "要有 to search for。"],
    ["d4", "當有乾旱時，人們可能只有很少食物，因為很多植物會死。Amy 喉嚨痛。她很害怕，因為老撾很少醫生。", "When there is a drought, people may have very little food because a lot of plants die. Amy had a sore throat. She was scared because there are very few doctors in Laos.", "記得乾旱、植物、喉嚨痛，以及 very few doctors。"],
    ["d5", "Peter 計劃做一些慈善工作幫助窮人。他建議舉辦一場籌款活動。他想擺二手攤賣一些舊衣服。", "Peter is planning to do some charity work to help the poor. He suggests organising a fundraising event. He wants to run a second-hand stall to sell some old clothes.", "記得慈善工作、英式拼寫，以及二手攤。"],
    ["d6", "他也想邀請同學捐錢給窮人。他認為這些是有意義的活動，讓大家學習珍惜一切。他希望有更多學生會支持它。", "He also wants to invite his classmates to donate money to the poor. He thinks these are meaningful activities for everyone to learn to treasure everything. He hopes that more students will support it.", "捐錢、activities（不是 events）、珍惜一切、會支持。"],
  ];

  const checklist = [
    "organising 用英式拼寫",
    "activities 不是 events",
    "very few doctors（不是 very little doctors）",
    "sore throat、crowded small hut、donate money 拼啱",
  ];

  const modules = [
    {
      id: "read",
      zh: "閱讀短文",
      en: "Read the passage",
      blurb: "Amy 在老撾，Peter 籌款幫助窮人",
      help: "先讀兩段短文。留意粗體重點，以及紙上改正：meaningful activities（不是 events）。",
      hue: "#0e8f7a",
      steps: [
        {
          kind: "teach",
          title: "改正後的短文",
          intro: "先讀兩段短文。粗體是讀默要寫對的部分。",
          passage: passage,
          speak: true,
          callouts: [
            "溫習紙把 events 改成 activities。",
            "紙上改正：meaningful ~~events~~ → meaningful **activities**。寫 events 是錯的。",
          ],
        },
        {
          kind: "mcq",
          title: "改正記憶",
          intro: "請選出正確的英文詞。",
          items: [readMcq],
        },
      ],
    },
    {
      id: "phrases",
      zh: "重點詞語",
      en: "Key phrases",
      blurb: "短文粗體部分：意思同拼寫",
      help: "題目用中文。答案是英文。留意 organising、sore throat、very few doctors。",
      hue: "#0b5cab",
      steps: [
        {
          kind: "teach",
          title: "重點短語",
          intro: "先看英文和中文意思。後面的答案卡只顯示英文。",
          pairs: glossPairs.map(([en, zh]) => ({ en: en, zh: zh })),
        },
        {
          kind: "iconHunt",
          title: "中文配英文",
          intro: "請按中文意思選出英文。答案卡只有英文。",
          hideIcons: true,
          pool: matchSpec.map((row) => row[1]),
          items: matchSpec.map((row) => ({
            id: row[0],
            say: gloss[row[1]],
            answer: row[1],
            hint: row[2],
          })),
        },
        {
          kind: "bank",
          title: "填空",
          intro: "請先點選下面的英文，再點句子裏的空格。",
          bank: blankSpec.map((row) => row[3]),
          items: blankSpec.map((row) => ({
            id: row[0],
            before: row[1],
            after: row[2],
            answer: row[3],
            hint: row[4],
          })),
        },
        {
          kind: "fix",
          title: "改正",
          intro: "請改成正確英文，然後按提交。",
          items: fixSpec.map((row) => ({
            id: row[0],
            prompt: row[1],
            answer: row[2],
            hint: row[3],
          })),
        },
      ],
    },
    {
      id: "comprehension",
      zh: "理解練習",
      en: "Comprehension",
      blurb: "讀完短文後作答",
      help: "根據 B2 兩段短文選正確答案。",
      hue: "#6c4ed4",
      steps: [
        {
          kind: "mcq",
          title: "理解選擇",
          intro: "請根據短文選出正確答案。",
          items: comprehension.map((row) => ({
            id: row[0],
            q: row[1],
            options: row[2],
            answer: row[3],
            hint: row[4],
          })),
        },
      ],
    },
    {
      id: "dictation",
      zh: "默寫短文",
      en: "Write the passage",
      blurb: "按提示寫出短文句子",
      help: "像默書：先看中文提示，再打出英文。可以分段寫。提交後才顯示答案。",
      hue: "#e07a2f",
      steps: [
        {
          kind: "type",
          title: "分段默寫",
          intro: "請按中文提示寫出英文，然後按提交。",
          items: dictation.map((row) => ({
            id: row[0],
            prompt: row[1],
            answer: row[2],
            hint: row[3],
          })),
        },
        {
          kind: "checklist",
          title: "默寫自查",
          intro: "請逐項自查。這張清單不計分。",
          items: checklist,
        },
      ],
    },
  ];

  const plain = passage.map((para) => para.replace(/\*\*/g, "")).join(" ");
  if (/\bevents\b/.test(plain) || /organizing/i.test(plain)) {
    throw new Error("passage must use activities and organising");
  }
  if (!plain.includes("meaningful activities") || !plain.includes("organising")) {
    throw new Error("passage locked wording missing");
  }
  const graded = modules.reduce((sum, mod) => sum + mod.steps.reduce((inner, step) => inner + countItems(step), 0), 0);
  if (graded !== 44) throw new Error("graded total " + graded);

  globalThis.B2_CONTENT = {
    title: "Moral · Dictation (2) · B2",
    subtitle: "Passage · Amy in Laos & Peter's fundraising",
    motto: "Read carefully. Spell carefully. Write carefully!",
    hub: "四關：閱讀短文、重點詞語、理解練習、默寫短文",
    student: "Moral",
    footer: "Moral · Dictation (2) · B2",
    ui: UI,
    passage: passage,
    glossPairs: glossPairs.map(([en, zh]) => ({ en: en, zh: zh })),
    modules: modules,
    checks: {
      normalizeWritten: normalizeWritten,
      answersMatch: answersMatch,
      softOrganising: softOrganising,
      gradeAttempt: gradeAttempt,
      countItems: countItems,
      blankSentence: blankSentence,
    },
  };
})();
