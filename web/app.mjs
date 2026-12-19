const $ = id => document.getElementById(id);
const samples = /*EXAMPLES*/;
const colors = ["#244fde", "#a14733", "#087267", "#7648a5", "#7d5722", "#3c6380"];
const translations = [...document.querySelectorAll("[data-zh]")].map(e => [e, e.textContent]);
let zh = false, generated = "", previous = null;
const tr = (en, cn) => zh ? cn : en;
const mins = n => n + tr(" min", " 分钟");
const editor = $("editor");

function add(parent, tag, text, css = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = css;
  parent.append(el);
  return el;
}

function friendly(error) {
  return tr("", "请检查输入。") + error.message;
}

function selectedDemo() {
  return Object.keys(samples).find(k => editor.value.trim() === samples[k].trim());
}

function markSample() {
  const name = selectedDemo();
  for (const button of document.querySelectorAll("[data-demo]")) {
    button.setAttribute("aria-pressed", String(button.dataset.demo === name));
  }
}

function formatTime(t, offset, date) {
  const d = new Date((t + offset) * 60000).toISOString().split("T");
  return (d[0] === date ? "" : d[0] + " ") + d[1].slice(0,5);
}

function display(report) {
  const { jobs, open, day, work, cut, demand, deficit, assigned } = report;
  const color = new Map(jobs.map((job,i) => [job.id, colors[i % colors.length]]));
  const date = day?.date ?? stamp(open[0][0]).slice(0,10);
  const time = t => formatTime(t, day?.zone ?? 0, date);
  const available = open.reduce((s, [a,b]) => s + b - a, 0);
  $("result").classList.toggle("fit", deficit === 0);
  $("lead").textContent = deficit ? tr("Minimum shortfall","最少缺口") : tr("Completed plan","可行排期");
  $("verdict").textContent = deficit ? tr(`${deficit} min short`, `还差 ${deficit} 分钟`) : tr("Everything fits","全部排得下");
  $("assigned").textContent = mins(assigned);
  $("needed").textContent = mins(demand);
  $("unused").textContent = mins(available - assigned);
  $("tz").textContent = date + "  UTC" + (day && day.label !== "Z" ? day.label : "");
  for (const key of ["timeline", "legend", "intervals", "reasonTimes"]) $(key).replaceChildren();
  let pos = 0;
  for (const [a,b] of open) {
    const track = add($("timeline"), "div", "", "track");
    track.setAttribute("aria-hidden", "true");
    while (pos < work.length && work[pos].start < b) {
      const {start, end, id} = work[pos++];
      const width = (end - start) * 100 / (b - a);
      const block = add(track, "div", width > 20 && id.length <= 9 ? id : "", "block");
      block.style.left = (start-a)*100/(b-a)+"%";
      block.style.width = width+"%";
      block.style.backgroundColor = color.get(id);
      block.title = `${id}  ${time(start)} – ${time(end)}`;
      const row = add($("intervals"), "div", "", "item");
      add(row, "b", id).style.color = color.get(id);
      add(row, "span", `${time(start)} – ${time(end)}`);
      add(row, "span", mins(end-start));
    }
    const labels = add($("timeline"), "div", "", "times");
    for (const t of [time(a), mins(b-a), time(b)]) add(labels, "span", t);
  }
  if (!work.length) add($("intervals"), "p", tr("No work can be assigned.", "没有可安排的工作。"));
  for (const job of jobs) {
    const row = add($("legend"), "div", "", "key");
    add(row, "i", "", "dot").style.backgroundColor = color.get(job.id);
    add(row, "b", job.id);
    add(row, "span", `${job.used}/${job.need}`);
  }
  $("whyTitle").textContent = deficit ? tr("Why it cannot fit", "为什么排不下") : tr("Why it works", "为什么可行");
  if (deficit) {
    const who = cut.ids.join(zh ? "、" : ", ");
    $("whyText").textContent = tr(
      `${who} together require ${cut.needed} min. Their windows share just ${cut.capacity} available min. Even a different order loses at least ${deficit} min.`,
      `${who} 共需 ${cut.needed} 分钟，允许工作的时段合计只有 ${cut.capacity} 分钟。即使调整先后顺序，也至少缺 ${deficit} 分钟。`);
    const times = cut.spans.slice(0,4).map(([a,b]) => `${time(a)}–${time(b)}`);
    if (cut.spans.length > 4) times.push(`+${cut.spans.length-4}`);
    add($("reasonTimes"), "div", times.join(" · "), "witness");
  } else {
    $("whyText").textContent = tr(
      `All ${demand} minutes are inside both the open hours and the task windows. No two assignments overlap.`,
      `全部 ${demand} 分钟都符合个人空闲时间和任务时段限制。每一分钟最多分给一项任务。`);
  }
  $("repair").hidden = selectedDemo() !== "squeeze";
}

function inactive(message) {
  generated = "";
  $("analysis").hidden = true;
  $("notice").hidden = false;
  $("notice").textContent = message;
}

function run() {
  markSample();
  try {
    const proof = solve(editor.value);
    const report = verify(editor.value, proof);
    $("error").hidden = true;
    $("analysis").hidden = false;
    $("notice").hidden = true;
    display(report);
    generated = proof;
  } catch (e) {
    $("error").hidden = false;
    $("error").textContent = friendly(e);
    inactive(tr("Fix the input and check again.", "修正输入后重新计算。"));
  }
}

function replaceInput(value) {
  if (editor.value && value !== editor.value) previous = editor.value;
  editor.value = value;
  editor.scrollTop = editor.scrollLeft = 0;
  $("undo").hidden = previous === null;
  run();
}

function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type:"text/plain;charset=utf-8"}));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function recheck() {
  try {
    const plan = verify(editor.value, $("certificate").value);
    $("verification").className = "";
    $("verification").textContent = tr(
      `Valid. ${plan.assigned} min scheduled. Proven gap of ${plan.deficit} min.`,
      `复核通过。已安排 ${plan.assigned} 分钟，最少缺口为 ${plan.deficit} 分钟。`);
  } catch (error) {
    $("verification").className = "error";
    $("verification").textContent = friendly(error);
  }
}

function reset() {
  $("certificate").value = generated;
  recheck();
}
$("inspect").onclick = () => { reset(); $("inspector").showModal(); };
$("recheck").onclick = recheck;
$("reset").onclick = reset;
$("certificate").oninput = () => {
  $("verification").className = "";
  $("verification").textContent = tr("Edited. Verify again to check it.", "已编辑，请重新复核。");
};
$("guide").onclick = () => {
  const help = $("help");
  help.replaceChildren();
  add(help, "p", tr("Use one line per record. Times are in a fixed offset. The end minute is excluded.",
    "每行一条记录。使用固定时区偏移，结束时间不计入可用时段。"));
  add(help, "pre", "day 2026-12-20 +08:00\nopen 09:00 12:00 13:00 16:00\ntask Demo 90 10:00 12:00\ntask 复核 60 09:00 16:00");
  add(help, "p", tr("day sets the date and offset for short times. For a different date or offset, use a full stamp such as 2026-12-21T00:00Z. Avoid 24:00. There is no daylight-saving inference.",
    "day 设置短时间的日期和偏移。其他日期或时区要写全，例如 2026-12-21T00:00Z。不能写 24:00，也不会自动推断夏令时。"));
  add(help, "p", tr("open lists available start/end pairs. task takes a unique name, whole minutes needed and one or more allowed start/end pairs. Repeat lines for other tasks. Up to 64 tasks and 256 pairs overall.",
    "open 后面是成对的空闲起止时间。task 后依次填写唯一名称、所需分钟数、一组或多组允许的起止时间。最多 64 个任务，所有时段合计不超过 256 对。"));
  add(help, "p", tr("Each bar is one open interval, scaled to its own length. Stripes are unused minutes. The first number beside a task is assigned time, the second is requested time.",
    "每一条代表一个空闲时段，分别按各自时长缩放。斜纹表示未用时间，任务名称旁是已排分钟数和所需分钟数。"));
  add(help, "p", tr("Work can pause at every minute. The solver maximizes minutes, not the number of tasks. The cut in a proof lists tasks sharing too few available minutes. A separate checker compares that shortage to the schedule.",
    "工作每分钟都可以暂停。目标是尽量多安排工作分钟数。证明中的 cut 列出共同受限的任务，独立校验器会核对它们的缺口与时间表是否一致。"));
  $("details").showModal();
};
$("save").onclick = () => download("availability.txt", editor.value);
$("download").onclick = () => { if (generated) download("plan.txt", generated); };
$("load").onclick = () => $("file").click();
$("file").onchange = async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    if (file.size > LIMIT.problem) throw new Error(tr("File exceeds 96 KiB.", "文件超过 96 KiB。"));
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = new TextDecoder("utf-8", {fatal:true,ignoreBOM:true}).decode(bytes);
    // Reject a bare carriage return before the browser normalizes textarea lines.
    parse(text);
    replaceInput(text);
  } catch (error) {
    $("error").hidden = false;
    $("error").textContent = tr("File not loaded. ", "未载入文件。") + error.message;
  }
};
$("solve").onclick = run;
editor.oninput = () => {
  markSample();
  $("error").hidden = true;
  inactive(tr("Input changed. Check plan to recalculate.", "输入已更改，请重新计算。"));
};
editor.onkeydown = e => {
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(); }
};
for (const b of document.querySelectorAll("[data-demo]")) b.onclick = () => replaceInput(samples[b.dataset.demo]);
$("repair").onclick = () => replaceInput(samples.fits);
$("undo").onclick = () => {
  if (previous === null) return;
  editor.value = previous;
  previous = null;
  $("undo").hidden = true;
  run();
};
function language(cn) {
  zh = cn;
  document.documentElement.lang = cn ? "zh-CN" : "en";
  for (const [e, en] of translations) e.textContent = tr(en, e.dataset.zh);
  run();
}
$("lang").onclick = () => language(!zh);
editor.value = samples.squeeze;
language(location.hash === "#zh" || (!location.hash && /^zh/i.test(navigator.language)));
