// Injected only into the top frame of an exact, permitted site during a duck.
// This world is isolated from page scripts. Never assign media.volume or muted.
if (!globalThis.tabDuckSite) {
  globalThis.tabDuckSite = true;
  let context, fader, command, port;
  const routed = new WeakMap();
  const unavailable = new WeakSet();

  function supports(media) {
    if (!media.currentSrc || media.error || media.srcObject || media.mediaKeys ||
        media.sinkId || media.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
        unavailable.has(media)) return false;
    if (routed.get(media) === media.currentSrc) return true;
    const url = new URL(media.currentSrc);
    if (url.protocol === "blob:") return url.origin === location.origin;
    if (url.protocol === "data:") return true;
    if (url.origin !== location.origin && !media.crossOrigin) return false;

    // A same-origin URL may redirect to an opaque resource. Chrome rejects
    // captureStream() in that case, whereas createMediaElementSource() would
    // irreversibly bind the element and silently output zeros. Read no frames.
    const probe = media.captureStream();
    // Chrome may add new tracks to this stream on a later source change.
    probe.onaddtrack = event => event.track.stop();
    try {
      return probe.getAudioTracks().length > 0;
    } finally {
      probe.getTracks().forEach(track => track.stop());
    }
  }

  function route(media) {
    try {
      if (!supports(media)) return false;
      if (!routed.has(media)) {
        const source = context.createMediaElementSource(media);
        try {
          source.connect(fader.node);
        } catch {
          source.connect(context.destination);
          return false;
        }
      }
      routed.set(media, media.currentSrc);
      return true;
    } catch (error) {
      // Protected, tainted or already owned by the page's audio graph.
      if (error.name === "InvalidStateError") unavailable.add(media);
      return false;
    }
  }

  function needsReload() {
    // Web Audio has no detach operation. Detect a player that switched to
    // unreadable media even if the result can no longer set tabs.audible.
    return [...document.querySelectorAll("audio, video")].some(media => {
      if (!routed.has(media) || media.paused || !media.currentSrc ||
          media.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return false;
      try {
        if (!supports(media)) return true;
        routed.set(media, media.currentSrc);
        return false;
      } catch {
        return true;
      }
    });
  }

  function restore(immediate = false, settings = command?.settings) {
    // Also cancel a release already in progress on a handoff to tabCapture.
    if (fader && (settings || immediate)) fader.set(1, settings, immediate);
    command = null;
    port?.disconnect();
    port = null;
  }

  function refresh() {
    try {
      chrome.runtime.sendMessage({ type: "media" }).catch(() => restore(true));
    } catch {
      restore(true);
    }
  }

  function watchLifetime() {
    if (port) return;
    const current = chrome.runtime.connect({ name: "audio" });
    port = current;
    current.onDisconnect.addListener(() => {
      if (port !== current) return;
      port = null;
      // Runtime invalidation happens just after disconnect. A sleeping worker
      // can resync existing audio, but disabling the extension must restore it.
      setTimeout(() => {
        if (!command || port) return;
        if (chrome.runtime?.id) refresh();
        else restore(true);
      }, 0);
    });
  }

  function apply(initial) {
    const playing = [...document.querySelectorAll("audio, video")].filter(media =>
      !media.paused && !media.ended && !media.muted && media.volume > 0);
    if (!playing.length) return { active: false };
    if (!context) {
      context = new AudioContext();
      fader = createFader(context);
      fader.node.connect(context.destination);
      context.onstatechange = () => {
        if (command) refresh();
      };
      if (context.state !== "running") context.resume().catch(() => restore(true));
    }
    if (initial != null) fader.set(initial, command.settings, true);
    if (context.state !== "running") return { active: false };
    fader.set(command.target, command.settings);
    const count = playing.filter(route).length;
    if (count) watchLifetime();
    return { active: count > 0, partial: count < playing.length };
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== chrome.runtime.id || sender.tab || message.to !== "site") return;
    try {
      if (message.inspect) {
        reply({ needsReload: needsReload() });
      } else if (message.origin !== location.origin || message.target === 1) {
        const level = fader?.level();
        restore(message.handoff, message.settings);
        reply({ active: false, level });
      } else {
        command = message;
        reply(apply(message.initial));
      }
    } catch {
      restore(true);
      reply({ active: false });
    }
  });

  // Capture-phase events cover replacement players without observing the DOM.
  for (const event of ["playing", "pause", "emptied", "volumechange"]) {
    document.addEventListener(event, e => {
      if (command && e.target instanceof HTMLMediaElement) refresh();
    }, true);
  }
  window.addEventListener("pagehide", () => restore(true));
  window.addEventListener("pageshow", e => {
    if (e.persisted && chrome.runtime?.id) refresh();
  });
}
