// Shared classic script in the offscreen document and the isolated page world.
function createFader(context) {
  const node = context.createGain();
  const gain = node.gain;
  let from = 1, to = 1, start = 0, end = 0, duration = 0;

  function valueAt(time) {
    if (time >= end) return to;
    const progress = (time - start) / (end - start);
    return from * (to / from) ** progress;
  }

  function set(target, settings, immediate = false) {
    if (!(target > 0 && target <= 1)) throw new RangeError("Invalid gain");
    const now = context.currentTime;
    const current = valueAt(now);
    const nextDuration = immediate ? 0 :
      (target < current ? settings.attack : settings.release) / 1000;
    let seconds = nextDuration;
    if (!immediate && to === target) {
      if (now >= end || seconds === duration) return Math.max(0, end - now);
      // Changing a time slider in flight preserves the fraction already covered.
      seconds *= (end - now) / duration;
    }
    duration = nextDuration;
    from = immediate ? target : current;
    to = target;
    start = now;
    end = from === to ? now : now + seconds;
    // Pin the start even after a long idle period. The last scheduled event
    // may be far in the past, or the previous ramp may still be in progress.
    gain.cancelAndHoldAtTime(now);
    gain.setValueAtTime(from, now);
    if (end > now) gain.exponentialRampToValueAtTime(to, end);
    return end - now;
  }

  return { node, set, level: () => valueAt(context.currentTime) };
}
