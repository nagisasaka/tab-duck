import { DEFAULTS, audioSettings, audible, hostPattern, plan, webOrigin } from "./model.js";

const popupUrl = chrome.runtime.getURL("popup.html");
const popups = new Set();
const local = chrome.storage.local;
const session = chrome.storage.session;
const tabProblem = "Tab audio is unavailable. Turn Duck this tab off and on here to reconnect.";
const siteProblem = "This player may not support automatic ducking. Try Duck this tab for full tab audio.";
let icon;
let queue = Promise.resolve();
let queued = false;
let watching = true;

function enqueue(task) {
  const result = queue.then(task);
  queue = result.catch(error => {
    if (error.message !== "The browser is shutting down.") {
      console.warn("Tab Duck could not update", error.message);
    }
  });
  return result;
}

// Coalesce tab events, and serialize changes across popups and worker wakeups.
function refresh() {
  if (queued) return;
  queued = true;
  enqueue(async () => {
    queued = false;
    await update();
  });
}

async function setStatus(status) {
  if (status === icon) return;
  const path = {};
  for (const size of [16, 24, 32, 48]) {
    path[size] = `icons/${status.toLowerCase()}-${size}.png`;
  }
  await Promise.all([
    chrome.action.setIcon({ path }),
    chrome.action.setTitle({ title: `Tab Duck · ${status}` })
  ]);
  icon = status;
}

async function mixer(message) {
  // An unresponsive processor must never retain the browser's output.
  let timer;
  try {
    const result = await Promise.race([
      chrome.runtime.sendMessage({ ...message, to: "mixer" }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Audio timed out")), 5000);
      })
    ]);
    if (!result) throw new Error("No audio response");
    return result;
  } catch (error) {
    await chrome.offscreen.closeDocument().catch(() => {});
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function site(id, options) {
  const send = () => chrome.tabs.sendMessage(id, { ...options, to: "site" }, { frameId: 0 });
  try {
    return await send();
  } catch {
    if (options.target === 1) return;
  }
  try {
    await chrome.scripting.executeScript({
      target: { tabId: id }, files: ["fade.js", "site.js"], injectImmediately: true
    });
    return await send();
  } catch {
    // The tab may have navigated or the origin permission may have changed.
    return null;
  }
}

async function syncTabs(tabs, targets, start, target, settings) {
  const ids = targets.filter(t => t.temporary).map(t => t.tab.id);
  const muted = tabs.filter(t => t.mutedInfo?.muted).map(t => t.id);
  const handoff = targets.filter(t => t.automatic && !t.temporary && target < 1 && audible(t.tab))
    .map(t => t.tab.id);
  const existing = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (!existing.length) {
    if (!ids.some(id => start.includes(id))) return {};
    await chrome.offscreen.createDocument({
      url: "mixer.html", reasons: ["USER_MEDIA"],
      justification: "Play user-selected tab audio through a local gain control."
    });
  }

  const result = await mixer({ type: "sync", ids, muted, handoff, target, settings });
  for (const id of start) {
    if (!ids.includes(id) || result.ids?.includes(id)) continue;
    try {
      const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: id });
      // A single attenuation stage owns the tab. Cancel any site release too.
      const previous = await site(id, { target: 1, handoff: true });
      const opened = await mixer({
        type: "open", id, streamId, muted: muted.includes(id), target, settings,
        initial: previous?.level
      });
      if (!opened.error) result.ids = opened.ids;
    } catch {
      // A new invocation may be required after crossing origins while disabled.
    }
  }
  return { ...result, idle: !result.ids?.length };
}

async function update(start = [], retime = false) {
  const [preferences, memory, tabs] = await Promise.all([
    local.get({ enabled: true, sites: [], settings: DEFAULTS }),
    session.get({ tabIds: [], duckedSites: [] }),
    chrome.tabs.query({})
  ]);
  const { enabled, sites } = preferences;
  const settings = audioSettings(preferences.settings);
  const { tabIds, duckedSites } = memory;
  watching = enabled && (tabIds.length > 0 || sites.length > 0);
  const { targets, trigger } = plan(tabs, tabIds, sites);
  const target = enabled && trigger ? settings.volume / 100 : 1;
  const { ids: captured = [], levels = {}, idle } =
    await syncTabs(tabs, enabled ? targets : [], start, target, settings).catch(() => ({}));

  // The site's own gain can make its tab fall below Chrome's audible
  // threshold. Only external triggers decide when to release an active duck.
  const activeSites = targets.filter(({ tab, automatic }) =>
    target < 1 && automatic && !captured.includes(tab.id) &&
    (audible(tab) || duckedSites.includes(tab.id)));
  const nextSites = activeSites.map(t => t.tab.id);
  const restoring = new Set(duckedSites);
  // A release can still be in flight after the trigger ended. On a settings
  // edit, retime existing controllers without injecting any new ones.
  if (retime && target === 1) {
    for (const { tab, automatic } of targets) if (automatic) restoring.add(tab.id);
  }
  const issues = {};
  let ducking = false;
  for (const { tab, temporary } of targets) {
    if (!enabled || !temporary) continue;
    if (!captured.includes(tab.id)) issues[tab.id] = tabProblem;
    else if (target < 1 && audible(tab)) ducking = true;
  }

  // Remember active documents across service worker restarts, including when
  // an origin has just been removed and is no longer identifiable by its URL.
  await Promise.all([
    nextSites.join() !== duckedSites.join() && session.set({ duckedSites: nextSites }),
    ...[...restoring].filter(id => !nextSites.includes(id)).map(id =>
      site(id, { target: 1, settings, handoff: captured.includes(id) })),
    ...activeSites.map(async ({ tab, origin }) => {
      const response = await site(tab.id, { origin, settings, target, initial: levels[tab.id] });
      if (response?.active && !tab.mutedInfo?.muted) ducking = true;
      if (audible(tab) && (!response?.active || response.partial)) issues[tab.id] ||= siteProblem;
    })
  ]);
  if (idle) await chrome.offscreen.closeDocument().catch(() => {});

  const status = !enabled ? "Disabled" : ducking ? "Ducking" : "Standby";
  await setStatus(status);
  if (!popups.size) return;
  const selected = tabs.filter(tab => tabIds.includes(tab.id)).map(tab => ({
    id: tab.id, title: tab.title || webOrigin(tab.url) || `Tab ${tab.index + 1}`
  }));
  for (const port of popups) {
    try {
      port.postMessage({ enabled, sites, settings, selected, status, issues });
    } catch {
      popups.delete(port);
    }
  }
}

async function changeTab(id, checked) {
  const { tabIds } = await session.get({ tabIds: [] });
  const ids = tabIds.filter(value => value !== id);
  if (checked) {
    await chrome.tabs.get(id);
    ids.push(id);
  }
  await session.set({ tabIds: ids });
  await update(checked ? [id] : []);
}

async function changeSite(origin, checked) {
  const { sites } = await local.get({ sites: [] });
  const next = sites.filter(site => site !== origin);
  if (checked) next.push(origin);
  await local.set({ sites: next });
  await update();
  if (!checked) await chrome.permissions.remove({ origins: [hostPattern(origin)] });
}

function popupAction(message) {
  switch (message.type) {
    case "tab":
      return enqueue(() => changeTab(message.id, message.checked));
    case "site": {
      const origin = webOrigin(message.origin);
      if (!origin) throw new Error("Unsupported site");
      if (!message.checked) return enqueue(() => changeSite(origin, false));
      // Start inside the popup click's user gesture. The browser's permission
      // prompt can close the popup before the user has made a choice.
      return chrome.permissions.request({ origins: [hostPattern(origin)] }).then(granted => {
        if (!granted) throw new Error("Site access was not granted.");
        return enqueue(() => changeSite(origin, true));
      });
    }
    case "enabled":
      return enqueue(async () => {
        const enabled = Boolean(message.enabled);
        await local.set({ enabled });
        const { tabIds } = await session.get({ tabIds: [] });
        await update(enabled ? tabIds : []);
      });
    case "settings":
      return enqueue(async () => {
        await local.set({ settings: audioSettings(message.settings) });
        await update([], true);
      });
    default:
      throw new Error("Unsupported action");
  }
}

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "popup" || port.sender?.url !== popupUrl) return;
  popups.add(port);
  port.onDisconnect.addListener(() => popups.delete(port));
  refresh();
});

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  if (message.type === "media" && sender.tab && sender.frameId === 0) {
    refresh();
    reply(true);
  } else if (sender.url === popupUrl) {
    const fail = error => {
      reply({ error: error.message });
      refresh();
    };
    try {
      popupAction(message).then(() => reply({}), fail);
    } catch (error) {
      fail(error);
    }
    return true;
  }
});

chrome.tabs.onUpdated.addListener((_id, change, tab) => {
  if (!watching && !popups.size) return;
  if ("audible" in change || "mutedInfo" in change || "url" in change ||
      (tab.audible && change.status === "complete") || (popups.size && "title" in change)) refresh();
});
chrome.tabs.onRemoved.addListener(id => enqueue(async () => {
  const { tabIds } = await session.get({ tabIds: [] });
  if (tabIds.includes(id)) await session.set({ tabIds: tabIds.filter(value => value !== id) });
  if (watching || popups.size) await update();
}));
chrome.tabs.onReplaced.addListener((added, removed) => enqueue(async () => {
  const { tabIds } = await session.get({ tabIds: [] });
  if (tabIds.includes(removed)) {
    await session.set({ tabIds: tabIds.map(id => id === removed ? added : id) });
  }
  await update([added]);
}));
chrome.tabCapture.onStatusChanged.addListener(({ status }) => {
  if (status === "stopped" || status === "error") refresh();
});
chrome.permissions.onRemoved.addListener(({ origins }) => enqueue(async () => {
  if (!origins?.length) return;
  const { sites } = await local.get({ sites: [] });
  const remaining = sites.filter(origin => !origins.includes(hostPattern(origin)));
  if (sites.length !== remaining.length) await local.set({ sites: remaining });
  await update();
}));
chrome.runtime.onStartup.addListener(refresh);
chrome.runtime.onInstalled.addListener(() => {
  local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  refresh();
});
