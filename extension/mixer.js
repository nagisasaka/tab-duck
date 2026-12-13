// The offscreen document owns the streams, including while the worker sleeps.
const channels = new Map();
const context = new AudioContext();

function stop(id) {
  const channel = channels.get(id);
  if (!channel) return;
  channels.delete(id);
  clearTimeout(channel.timer);
  channel.stream.getTracks().forEach(track => track.stop());
  channel.source.disconnect();
  channel.fader.node.disconnect();
  channel.gate.disconnect();
}

function stopAll() {
  for (const id of channels.keys()) stop(id);
}

context.onstatechange = () => {
  if (context.state !== "running") stopAll();
};
window.addEventListener("pagehide", stopAll);

async function open({ id, streamId, muted, target, settings, initial }) {
  if (channels.has(id)) return;
  await context.resume();
  if (context.state !== "running") throw new Error("Audio output unavailable");
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } },
    video: false
  });
  try {
    const [track] = stream.getAudioTracks();
    if (track?.readyState !== "live" || context.state !== "running") {
      throw new Error("No live tab audio");
    }
    const source = context.createMediaStreamSource(stream);
    const fader = createFader(context);
    const gate = context.createGain();
    // A Chrome tab mute does not mute the captured track.
    gate.gain.value = muted ? 0 : 1;
    if (initial != null) fader.set(initial, settings, true);
    fader.set(target, settings);
    source.connect(fader.node).connect(gate).connect(context.destination);
    channels.set(id, { stream, source, fader, gate, timer: null });
    track.onended = () => {
      if (channels.get(id)?.stream === stream) stop(id);
    };
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    throw error;
  }
}

function sync({ ids, muted, handoff, target, settings }) {
  const levels = {};
  for (const [id, channel] of channels) {
    channel.gate.gain.value = muted.includes(id) ? 0 : 1;
    clearTimeout(channel.timer);
    channel.timer = null;
    if (ids.includes(id)) {
      channel.fader.set(target, settings);
    } else if (handoff.includes(id)) {
      // Release Chrome's native path before the site controller takes over.
      levels[id] = channel.fader.level();
      stop(id);
    } else {
      const seconds = channel.fader.set(1, settings);
      if (seconds > 0) channel.timer = setTimeout(() => stop(id), seconds * 1000 + 30);
      else stop(id);
    }
  }
  return levels;
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.tab || sender.id !== chrome.runtime.id || message.to !== "mixer") return;
  (async () => {
    if (message.type === "open") await open(message);
    const levels = message.type === "sync" ? sync(message) : undefined;
    return { ids: [...channels.keys()], levels };
  })().then(reply, () => {
    if (message.type === "sync") stopAll();
    reply({ error: true });
  });
  return true;
});
