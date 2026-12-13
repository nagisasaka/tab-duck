export const DEFAULTS = Object.freeze({ volume: 10, attack: 400, release: 750 });

export const RANGES = {
  volume: { min: 1, max: 99, step: 1 },
  attack: { min: 20, max: 2000, step: 10 },
  release: { min: 50, max: 5000, step: 10 }
};

export function audioSettings(input) {
  const values = { ...DEFAULTS };
  for (const [key, { min, max, step }] of Object.entries(RANGES)) {
    const value = input?.[key];
    if (Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0) {
      values[key] = value;
    }
  }
  return values;
}

export function webOrigin(url) {
  try {
    const { protocol, origin } = new URL(url);
    if (protocol === "http:" || protocol === "https:") return origin;
  } catch {
    // Chrome hides the URL of a tab we cannot read.
  }
  return null;
}

// An omitted port in a Chrome match pattern grants access to all ports.
export function hostPattern(origin) {
  const { protocol, hostname, port } = new URL(origin);
  return `${protocol}//${hostname}:${port || (protocol === "https:" ? 443 : 80)}/*`;
}

export function audible(tab) {
  return Boolean(tab.audible && !tab.mutedInfo?.muted);
}

export function plan(tabs, tabIds, sites) {
  const selected = new Set(tabIds);
  const registered = new Set(sites);
  const targets = [];
  let trigger = false;
  for (const tab of tabs) {
    const origin = webOrigin(tab.url);
    const temporary = selected.has(tab.id);
    const automatic = registered.has(origin);
    if (temporary || automatic) {
      targets.push({ tab, origin, temporary, automatic });
    } else if (audible(tab)) {
      trigger = true;
    }
  }
  return { trigger, targets };
}

export function decibels(percent) {
  return (20 * Math.log10(percent / 100)).toFixed(1).replace("-", "−") + " dB";
}
