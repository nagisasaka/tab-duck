import { DEFAULTS, RANGES, decibels, webOrigin } from "./model.js";

const $ = id => document.getElementById(id);
const controls = Object.keys(RANGES);
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const origin = webOrigin(tab?.url);
const supported = origin && origin !== "https://chromewebstore.google.com";
let pendingSettings = 0;
let lastList;
let needsReload = false;
const reloadNotice = "This player changed audio sources. If silent, remove the site, reload the page and use Duck this tab.";

$("title").textContent = tab?.title || "Current tab";
$("origin").textContent = origin || "Restricted page";
for (const id of ["title", "origin"]) $(id).title = $(id).textContent;

function notice(text, info = false) {
  $("notice").textContent = text || "";
  $("notice").hidden = !text;
  $("notice").classList.toggle("info", info);
}

async function send(message) {
  try {
    const result = await chrome.runtime.sendMessage(message);
    if (result?.error) notice(result.error);
  } catch {
    notice("Could not reach Tab Duck. Reopen the popup to try again.");
  }
}

function showAudio(settings) {
  for (const key of controls) {
    const input = $(key);
    const value = settings[key];
    input.value = value;
    const amount = (value - input.min) / (input.max - input.min);
    input.style.setProperty("--fill", `${100 * amount}%`);
    const unit = key === "volume" ? "%" : " ms";
    document.querySelector(`output[for="${key}"]`).value = value + unit;
    input.setAttribute("aria-valuetext", value + unit);
  }
  $("db").textContent = decibels(settings.volume);
}

async function saveAudio(settings) {
  showAudio(settings);
  pendingSettings++;
  await send({ type: "settings", settings });
  pendingSettings--;
}

for (const key of controls) {
  Object.assign($(key), RANGES[key]);
  $(key).oninput = () => saveAudio(Object.fromEntries(controls.map(k => [k, $(k).valueAsNumber])));
}
$("reset").onclick = () => saveAudio(DEFAULTS);
$("enabled").onchange = () => send({ type: "enabled", enabled: $("enabled").checked });
$("tab").onchange = () => send({ type: "tab", id: tab.id, checked: $("tab").checked });
$("site").onchange = () => send({ type: "site", origin, checked: $("site").checked });

function entry(label, action) {
  const item = $("item").content.firstElementChild.cloneNode(true);
  const text = item.querySelector("span");
  text.textContent = label;
  text.title = label;
  const kind = action.type;
  item.querySelector("use").setAttribute("href", "#" + kind + "-icon");
  const remove = item.querySelector("button");
  remove.title = `Remove ${kind} · ${label}`;
  remove.setAttribute("aria-label", remove.title);
  remove.onclick = () => send({ ...action, checked: false });
  return item;
}

function showTargets(selected, sites) {
  const signature = JSON.stringify([selected, sites]);
  if (lastList === signature) return;
  lastList = signature;
  const count = selected.length + sites.length;
  $("count").textContent = count;
  $("empty").hidden = count > 0;
  $("list").replaceChildren(
    ...selected.map(({ title, id }) => entry(title, { type: "tab", id })),
    ...sites.map(origin => entry(origin, { type: "site", origin }))
  );
}

const port = chrome.runtime.connect({ name: "popup" });
if (supported) {
  // Only ask an existing controller. Opening the popup never binds a player.
  chrome.tabs.sendMessage(tab.id, { to: "site", inspect: true }, { frameId: 0 }).then(result => {
    needsReload = result?.needsReload;
    if (needsReload) notice(reloadNotice);
  }).catch(() => {});
}
port.onMessage.addListener(({ enabled, sites, settings, selected, status, issues }) => {
  document.body.dataset.status = status;
  $("status").textContent = status;
  $("logo").src = `icons/${status.toLowerCase()}-128.png`;
  $("enabled").checked = enabled;
  $("tab").checked = selected.some(item => item.id === tab?.id);
  $("site").checked = sites.includes(origin);
  $("tab").disabled = !supported && !$("tab").checked;
  $("site").disabled = !supported && !$("site").checked;
  for (const key of [...controls, "reset", "enabled"]) $(key).disabled = false;
  if (!pendingSettings) showAudio(settings);
  showTargets(selected, sites);
  if (!supported) notice("Chrome restricts access to this page. Open a regular web page to add it.");
  else if (needsReload) notice(reloadNotice);
  else if (issues[tab.id]) notice(issues[tab.id]);
  else if ($("site").checked && !$("tab").checked) {
    notice("Auto mode works with compatible audio and video players. Use Duck this tab for other audio.", true);
  } else notice("");
});
port.onDisconnect.addListener(() => notice("Reopen the popup to reconnect."));
