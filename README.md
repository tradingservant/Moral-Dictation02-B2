# Moral · Dictation (2) · B2

小六英文默書溫習。本站只練習 **B2 短文**（Amy in Laos 與 Peter 的籌款），四關：閱讀短文、重點詞語、理解練習、默寫短文。

**Moral · Dictation (2) · B2**  
Passage · Amy in Laos & Peter's fundraising

Motto: **Read carefully. Spell carefully. Write carefully!**

題目用繁體中文，學生作答用英文。沒有登入、沒有伺服器、沒有資料庫。分數只留在這一次開啟頁面的記憶體，關閉頁面就會清除。範例／教師用要等提交之後，或開啟教師模式，才會顯示。

## 自己電腦點開 / Open locally

在這個資料夾：

```bash
python3 -m http.server 8080
```

然後開啟 http://localhost:8080

手機和電腦都可以使用。iPhone 用 Safari 時，可以加入主畫面。朗讀使用瀏覽器語音，沒有必須的錄音檔。

檢查答案和四關走訪：

```bash
npm install
npm test
```

`npm test` 會先核對全部答案匙，再用 Chrome 走完四關。走訪需要本機的 Google Chrome。

## GitHub Pages

這個修改申請**沒有**開啟 GitHub Pages，也沒有改倉庫設定。擁有人日後若要發布，請用 branch **main**、folder **/**（root）。網址會是：

https://tradingservant.github.io/Moral-Dictation02-B2/

## 只開修改申請 / Pull request only

改動以 pull request 提交。不要合併，不要在這個申請裡開啟 Pages。倉庫不放密鑰，也不放溫習紙照片或 PDF。

## 鎖定 / Locked

- 公開名稱只用 **Moral**。
- 短文用 meaningful **activities**。溫習紙把 events 改成 activities。閱讀關會標出這項改正。寫 events 是錯的。
- 答案匙用英式拼寫 **organising**。
- 四關 id：`read` · `phrases` · `comprehension` · `dictation`
- 題數：閱讀 1 ＋ 詞語 29 ＋ 理解 8 ＋ 默寫 6 ＝ **44**

## 比對方式

默書和改正題會忽略句末標點與多餘空格。句中的句號、逗號，以及 `second-hand` 的連字號，都要保留。名字的大小寫要對，例如 Amy、Annie、Laos、Peter。

`organizing` 只在默寫關寬鬆接受，提交後會在範例／教師用註明教師答案仍是 `organising`。改正題要把美式拼寫改成 `organising`，不能直接交 `organizing`。

第一次答錯只顯示「再試一次」，就算選了 events 也是這樣。第二次才顯示提示或原因。第三次仍錯，才顯示標明範例／教師用的答案。詞語關的填空句子用規格表上的句子，包括縮短的句子和 p11 的省略號。
