const { ExtensionSupport } = ChromeUtils.importESModule(
  "resource:///modules/ExtensionSupport.sys.mjs"
);
const { cal } = ChromeUtils.importESModule("resource:///modules/calendar/calUtils.sys.mjs");

const HOUR = 3600000;
const DAY = 24 * HOUR;

// Represent a zone's wall clock as a UTC number for calendar arithmetic only.
function wallClock(zone) {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  return instant => {
    const parts = {};
    for (const { type, value } of format.formatToParts(instant)) {
      parts[type] = value;
    }
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  };
}

function buildRows(midnight, source, zones) {
  const local = wallClock(source);
  const targets = zones.map(({ zone }) => wallClock(zone));
  // Sample both sides of any offset change. Round-trip each candidate to
  // distinguish nonexistent and repeated hours on Thunderbird's 24-row grid.
  const offsets = new Set();
  for (let t = midnight - DAY; t <= midnight + 2 * DAY; t += 6 * HOUR) {
    offsets.add(local(t) - t);
  }
  return Array.from({ length: 24 }, (_, hour) => {
    const wall = midnight + hour * HOUR;
    const instants = Array.from(offsets, offset => wall - offset)
      .filter(t => local(t) === wall).sort((a, b) => a - b);
    return targets.map(target => {
      const dates = instants.map(t => new Date(target(t)).toISOString());
      if (!dates.length) {
        return { time: "—", delta: "", detail: `Skipped hour in ${source}` };
      }
      const delta = Math.floor((target(instants[0]) - midnight) / DAY);
      return {
        time: dates[0].slice(11, 16) + (dates.length > 1 ? "*" : ""),
        delta: delta ? (delta > 0 ? "+" : "") + delta : "",
        detail: dates.map(date => date.slice(0, 16).replace("T", " ")).join(" or "),
      };
    });
  });
}

const css = spacing => `
  .multiday-timebar-time:has(> .ctc-cell), .ctc-head {
    display: flex;
    align-items: baseline;
    font-variant-numeric: tabular-nums;
  }
  .ctc-head {
    position: absolute;
    inset: auto 5px 4px;
  }
  .ctc-head .ctc-label, .ctc-base {
    font-weight: 600;
  }
  .ctc-cell {
    flex: none;
    box-sizing: border-box;
    font-weight: normal;
    inline-size: calc(6.75ch + ${2 * spacing}px);
    text-align: center;
    border-inline-end: 1px solid var(--viewBorderColor);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--viewTimeBoxColor);
  }
  .ctc-gap { flex: 1 0 ${spacing}px; }
  .ctc-cell[data-delta]:not([data-delta=""])::after {
    content: attr(data-delta);
    vertical-align: top;
    font-size: 70%;
    color: AccentColor;
  }
  .ctc-base { margin-inline-start: auto; padding-inline-start: ${spacing}px; }
`;

// Feature-detect the calendar structure rather than branching on release numbers.
function calendarLayout(view) {
  if (view.hidden || view.getAttribute("orient") === "horizontal" ||
      view.querySelector(".multiday-grid-rotated")) {
    return null;
  }
  const bar = view.timebar ?? view.querySelector(".multiday-timebar");
  const header = view.headerCorner ?? view.querySelector(".multiday-header-corner");
  if (!bar || !header) {
    return null;
  }
  const hours = view.hourBoxes?.length === 24 ? view.hourBoxes :
    bar.querySelectorAll(":scope > .multiday-timebar-time");
  if (hours.length !== 24 || !Array.from(hours).every(hour => hour.parentNode === bar)) {
    return null;
  }
  // The native Day getter assumes the first column already exists during startup.
  const date = (view.dayColumns?.length && view.selectedDay) ||
    view.querySelector(".day-column-selected calendar-event-column")?.date ||
    view.dayColumns?.[0]?.date || view.querySelector("calendar-event-column")?.date;
  if (!date || ![date.year, date.month, date.day].every(Number.isInteger)) {
    return null;
  }
  return { bar, header, hours, date };
}

function watchView(view, getZones) {
  const doc = view.ownerDocument;
  const win = doc.defaultView;
  let key, bar, frame;
  const added = [];
  function clear() {
    for (const node of added.splice(0)) {
      node.remove();
    }
    key = bar = null;
  }

  function render() {
    frame = null;
    const zones = getZones();
    const layout = zones.length && calendarLayout(view);
    if (!layout) {
      clear();
      return;
    }
    const { date, header, hours } = layout;
    const source = cal.dtz.defaultTimezone.tzid;
    const midnight = Date.UTC(date.year, date.month, date.day);
    const next = JSON.stringify([midnight, source, zones]);
    if (key === next && bar === layout.bar && added[0]?.parentNode === header &&
        added.every(node => node.isConnected)) {
      return;
    }
    clear();
    const rows = buildRows(midnight, source, zones);
    const day = new Date(midnight).toISOString().slice(0, 10);
    function element(cls, text, title) {
      const node = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
      node.className = cls;
      node.textContent = text;
      node.title = title;
      return node;
    }
    const head = element("ctc-head", "", day);
    for (const { label, zone } of zones) {
      const cell = element("ctc-cell", "", `${zone} • ${day}`);
      cell.append(element("ctc-label", label, cell.title));
      head.append(cell);
    }
    head.append(element("ctc-base", "Cal", `${source} • ${day}`));
    header.append(head);
    added.push(head);
    rows.forEach((row, hour) => {
      const cells = row.map(({ time, delta, detail }, i) => {
        const cell = element("ctc-cell", time, `${zones[i].zone} • ${detail}`);
        cell.dataset.delta = delta;
        return cell;
      });
      cells.push(element("ctc-gap", "", ""));
      hours[hour].prepend(...cells);
      added.push(...cells);
    });
    bar = layout.bar;
    key = next;
  }

  function schedule() {
    frame ??= win.requestAnimationFrame(render);
  }
  // Views initialize lazily when the calendar tab first opens.
  const observer = new win.MutationObserver(schedule);
  observer.observe(view, { childList: true, attributeFilter: ["hidden", "orient"] });
  view.addEventListener("dayselect", schedule);
  Services.prefs.addObserver("calendar.timezone.", schedule);
  schedule();
  return {
    schedule,
    destroy() {
      Services.prefs.removeObserver("calendar.timezone.", schedule);
      view.removeEventListener("dayselect", schedule);
      observer.disconnect();
      if (frame != null) {
        win.cancelAnimationFrame(frame);
      }
      clear();
    },
  };
}

this.timeColumns = class extends ExtensionCommon.ExtensionAPI {
  windows = new Map();

  attach(win) {
    const doc = win.document;
    const style = doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
    style.textContent = css(this.spacing);
    doc.documentElement.append(style);
    const views = ["day", "week"].map(type => doc.getElementById(`${type}-view`) ??
      doc.querySelector(`calendar-${type}-view`))
      .filter(Boolean).map(view => watchView(view, () => this.zones));
    this.windows.set(win, { style, views });
  }

  detach(win) {
    const entry = this.windows.get(win);
    if (entry) {
      entry.views.forEach(view => view.destroy());
      entry.style.remove();
      this.windows.delete(win);
    }
  }

  getAPI(context) {
    return { timeColumns: {
      configure: async (zones, spacing) => {
        this.zones = zones;
        this.spacing = spacing;
        if (!this.listenerId) {
          this.listenerId = context.extension.id;
          ExtensionSupport.registerWindowListener(this.listenerId, {
            chromeURLs: ["chrome://messenger/content/messenger.xhtml"],
            onLoadWindow: win => this.attach(win),
            onUnloadWindow: win => this.detach(win),
          });
        }
        for (const { views, style } of this.windows.values()) {
          style.textContent = css(spacing);
          views.forEach(view => view.schedule());
        }
      },
    } };
  }

  onShutdown() {
    if (this.listenerId) {
      ExtensionSupport.unregisterWindowListener(this.listenerId);
    }
    for (const win of this.windows.keys()) {
      this.detach(win);
    }
  }
};
