// ClassFlow — виджет для Scriptable (iOS). Бесплатно.
// Настройка: в ClassFlow → Настройки → Расписание → «Скопировать для виджета»,
// затем запусти этот скрипт в Scriptable и выбери «Импорт из буфера».

const URL_JSON = ""; // необязательно: ссылка на schedule.json (например, на GitHub Pages)

const fm = FileManager.local();
const FILE = fm.joinPath(fm.documentsDirectory(), "classflow.json");
const SHORT = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);

function load() {
  try { return fm.fileExists(FILE) ? JSON.parse(fm.readString(FILE)) : null; } catch (e) { return null; }
}
function valid(d) { return d && d.sch && Array.isArray(d.bells) && d.bells.length; }

function lessonsFor(d, day) {
  return (d.sch[day] || []).map((l, i) => {
    const n = l[5] || i + 1, b = d.bells[n - 1] || d.bells[d.bells.length - 1];
    return { n, s: l[3] || b[0], e: l[4] || b[1], sub: l[0], room: String(l[1] || "") };
  });
}
function floorOf(room) {
  const m = /^\d{3,}/.test(room) ? room[0] : null;
  return m ? m + " эт." : "";
}
function status(L, now) {
  if (!L.length) return { k: "none" };
  const t = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  for (let i = 0; i < L.length; i++) {
    const s = mins(L[i].s), e = mins(L[i].e);
    if (t >= s && t < e) return { k: "now", i, left: Math.ceil(e - t), p: (t - s) / (e - s) };
    if (t < s) return { k: i == 0 ? "before" : "break", i, left: Math.ceil(s - t), p: 0 };
  }
  return { k: "over" };
}
function lum(hex) {
  const h = hex.replace("#", ""), n = parseInt(h.length == 3 ? h.split("").map(x => x + x).join("") : h, 16);
  return (.299 * (n >> 16 & 255) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255;
}
function bar(w, h, p, fg, bg) {
  const dc = new DrawContext();
  dc.size = new Size(w, h); dc.opaque = false; dc.respectScreenScale = true;
  const rr = (x, ww) => { const pa = new Path(); pa.addRoundedRect(new Rect(x, 0, ww, h), h / 2, h / 2); return pa; };
  dc.addPath(rr(0, w)); dc.setFillColor(bg); dc.fillPath();
  if (p > 0) { dc.addPath(rr(0, Math.max(h, w * Math.min(1, p)))); dc.setFillColor(fg); dc.fillPath(); }
  return dc.getImage();
}

function build(data, family) {
  const T = data.theme || {};
  const bg = T.bg || "#07130f", bg2 = T.bg2 || "#0d2a20", acc = T.acc || "#1db584";
  const light = lum(bg) > .6;
  const on = new Color(light ? "#14141f" : "#ffffff"), mut = new Color(light ? "#5d6075" : "#a5b2ad");
  const accC = new Color(acc);

  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = [new Color(bg), new Color(bg2)]; g.locations = [0, 1];
  g.startPoint = new Point(0, 0); g.endPoint = new Point(1, 1);
  w.backgroundGradient = g;
  w.setPadding(14, 14, 12, 14);

  const now = new Date();
  let day = now.getDay(), L = lessonsFor(data, day), st = status(L, now), label = SHORT[day], tomorrow = false;
  if (st.k == "over" || st.k == "none") {
    for (let k = 1; k <= 7; k++) {
      const d2 = (day + k) % 7, L2 = lessonsFor(data, d2);
      if (L2.length) { L = L2; label = (k == 1 ? "Завтра" : SHORT[d2]); tomorrow = true; break; }
    }
  }

  // Заголовок
  const head = w.addStack(); head.centerAlignContent();
  const t1 = head.addText("ClassFlow"); t1.font = Font.heavySystemFont(family == "small" ? 13 : 15); t1.textColor = accC;
  head.addSpacer();
  const t2 = head.addText(tomorrow ? label : SHORT[day]); t2.font = Font.semiboldSystemFont(12); t2.textColor = mut;
  w.addSpacer(4);

  // Статус
  let line1 = "", line2 = "";
  if (st.k == "now") { line1 = "Идёт: " + L[st.i].sub; line2 = "ещё " + st.left + " мин"; }
  else if (st.k == "before") { line1 = "Первый урок в " + L[st.i].s; line2 = "через " + st.left + " мин"; }
  else if (st.k == "break") { line1 = "Перемена · " + st.left + " мин"; line2 = "Следующий урок: " + L[st.i].sub; }
  else if (st.k == "over") { line1 = "На сегодня всё"; line2 = tomorrow ? "Далее: " + label : ""; }
  else { line1 = "Сегодня нет уроков"; line2 = tomorrow ? "Далее: " + label : ""; }

  const sr = w.addStack(); sr.centerAlignContent();
  if (st.k == "over") {
    const im = sr.addImage(SFSymbol.named("checkmark.circle.fill").image);
    im.imageSize = new Size(18, 18); im.tintColor = accC; sr.addSpacer(6);
  }
  const s1 = sr.addText(line1); s1.font = Font.boldSystemFont(family == "small" ? 15 : 18); s1.textColor = on; s1.lineLimit = 1; s1.minimumScaleFactor = .7;
  if (line2) { const s2 = w.addText(line2); s2.font = Font.mediumSystemFont(12); s2.textColor = mut; s2.lineLimit = 1; }

  // Прогресс
  if (st.k == "now" || st.k == "break" || st.k == "before") {
    w.addSpacer(6);
    const bi = w.addImage(bar(300, 6, st.k == "now" ? st.p : 0, accC, new Color(light ? "#000000" : "#ffffff", .14)));
    bi.imageSize = new Size(family == "small" ? 120 : 300, 6);
  }

  // Список уроков
  const max = family == "small" ? 0 : family == "medium" ? 3 : 8;
  if (max && L.length) {
    w.addSpacer(8);
    const cur = (!tomorrow && st.i != null) ? st.i : 0;
    const from = Math.max(0, Math.min(cur, L.length - max));
    L.slice(from, from + max).forEach((x, j) => {
      const isCur = !tomorrow && st.k == "now" && (from + j) == st.i;
      const isNext = !tomorrow && st.k != "now" && st.i != null && (from + j) == st.i;
      const row = w.addStack(); row.centerAlignContent(); row.setPadding(2, 6, 2, 6);
      row.cornerRadius = 8;
      if (isCur) row.backgroundColor = new Color(acc, .28);
      const tm = row.addText(x.s); tm.font = Font.monospacedDigitSystemFont(11, "medium"); tm.textColor = mut;
      row.addSpacer(8);
      const nm = row.addText(x.sub); nm.font = (isCur || isNext) ? Font.boldSystemFont(13) : Font.mediumSystemFont(13);
      nm.textColor = on; nm.lineLimit = 1;
      row.addSpacer();
      if (x.room) {
        const rm = row.addText(/^\d/.test(x.room) ? "каб. " + x.room : x.room);
        rm.font = Font.semiboldSystemFont(12); rm.textColor = on;
        const fl = floorOf(x.room);
        if (fl) { row.addSpacer(8); const ft = row.addText(fl); ft.font = Font.mediumSystemFont(11); ft.textColor = mut; }
      }
      w.addSpacer(2);
    });
  } else if (family == "small" && L.length && st.i != null && st.k != "over") {
    w.addSpacer(6);
    const x = L[st.i], r = x.room ? (/^\d/.test(x.room) ? "каб. " + x.room : x.room) : "";
    const a = w.addText(x.s + " · " + r + (floorOf(x.room) ? " · " + floorOf(x.room) : ""));
    a.font = Font.mediumSystemFont(11); a.textColor = mut; a.lineLimit = 1; a.minimumScaleFactor = .7;
  }

  // Обновление: ближайшая граница урока
  const t = now.getHours() * 60 + now.getMinutes();
  const edges = lessonsFor(data, now.getDay()).flatMap(x => [mins(x.s), mins(x.e)]).filter(v => v > t).sort((a, b) => a - b);
  const next = new Date(now);
  if (edges.length) next.setHours(0, edges[0], 0, 0); else next.setMinutes(now.getMinutes() + 30);
  if (next - now < 60000) next.setMinutes(now.getMinutes() + 1);
  w.refreshAfterDate = next;
  return w;
}

async function importClipboard() {
  try {
    const d = JSON.parse(Pasteboard.paste());
    if (!valid(d)) throw 0;
    fm.writeString(FILE, JSON.stringify(d));
    const a = new Alert(); a.title = "Готово"; a.message = "Расписание сохранено. Добавь виджет Scriptable на главный экран."; a.addAction("OK"); await a.present();
  } catch (e) {
    const a = new Alert(); a.title = "Не вышло"; a.message = "В буфере нет данных ClassFlow. Скопируй их в приложении: Настройки → Расписание → «Скопировать для виджета»."; a.addAction("OK"); await a.present();
  }
}
async function fetchUrl() {
  if (!URL_JSON) return;
  try { const d = await new Request(URL_JSON).loadJSON(); if (valid(d)) fm.writeString(FILE, JSON.stringify(d)); } catch (e) {}
}

if (config.runsInWidget) {
  await fetchUrl();
  const d = load();
  if (!valid(d)) {
    const w = new ListWidget(); const t = w.addText("ClassFlow: открой Scriptable и импортируй расписание"); t.font = Font.mediumSystemFont(12);
    Script.setWidget(w);
  } else Script.setWidget(build(d, config.widgetFamily || "medium"));
} else {
  const m = new Alert(); m.title = "ClassFlow";
  ["Импорт из буфера", "Предпросмотр: маленький", "Предпросмотр: средний", "Предпросмотр: большой"].forEach(x => m.addAction(x));
  m.addCancelAction("Закрыть");
  const i = await m.present();
  if (i == 0) await importClipboard();
  else if (i > 0) {
    await fetchUrl();
    const d = load();
    if (!valid(d)) { await importClipboard(); }
    else { const w = build(d, ["small", "medium", "large"][i - 1]); await w[["presentSmall", "presentMedium", "presentLarge"][i - 1]](); }
  }
}
Script.complete();
