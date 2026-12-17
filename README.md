# Multiple Time Zones for Thunderbird

Compare up to five extra time zones side by side in Thunderbird’s **Day** and **Week** calendar views. The native calendar clock (**Cal**) stays next to the event grid.

## Install

1. Download the XPI from the [latest GitHub release](https://github.com/maodijim/thunderbird-multiple-timezones/releases/latest). In Thunderbird, open **Add-ons and Themes → Extensions**.
2. Open the gear menu, select **Install Add-on From File…**, and choose `thunderbird-multiple-timezones.xpi`.
3. Open Calendar and select Day or Week. To customize the columns, open the add-on’s **Preferences** in the Extensions manager.

The extension uses Thunderbird’s privileged Experiment API to insert labels into the calendar window. This triggers Thunderbird’s full-access permission prompt. Settings are stored locally.

## Updates

If you installed 1.2.6 or earlier, install the latest XPI over your existing copy once. Starting with 1.2.7, Thunderbird checks GitHub Releases for updates and installs them according to your add-on update settings. To check manually, open **Add-ons and Themes → Extensions → ⚙ → Check for Updates**.

## Scheduling

The default clocks are UTC, New York and London. Choose up to five IANA time zones, give each a short label, and save. Remove all rows and save to hide the extra clocks.

Use **Column spacing** to adjust horizontal padding from 0 to 24 px per side (default 1 px). **Save changes** updates open calendars immediately.

In Week view, select the meeting day first. The shared clock column uses that date for daylight-saving rules. Find the desired time in the other city’s column, then create the meeting in the same row of the calendar. Extra clocks use 24-hour time.

- `+1` and `-1` indicate a date change relative to the calendar day. Hover for the full date and time.
- `—` indicates a skipped calendar hour. `*` marks a repeated hour; hover for both conversions.
- Rotated views and month grids have no left-hand time scale.

## Screenshots

**Week view** — Compare UTC, New York, Hong Kong and India alongside the calendar clock.

![Week view with four additional time zones](screenshots/week-view.png)

**Day view** — The blue +1 indicates when a meeting falls on the following day in another time zone.

![Day view with next-day indicators](screenshots/day-view.png)

**Preferences** — Choose up to five time zones, customize their labels and adjust column spacing.

![Preferences showing four time zones and the column spacing slider](screenshots/preferences.png)

## Support

[Report an issue or suggest a feature](https://github.com/maodijim/thunderbird-multiple-timezones/issues). For layout problems, include your Thunderbird version and operating system.

## Development

The manifest requires Thunderbird 128.0 or later and sets no upper version limit. Day and Week views were smoke-tested headlessly on macOS with 128.14.0 ESR, 140.0 ESR, 153.0 ESR and 162.0. Changes to Thunderbird’s calendar interface may affect compatibility with newer versions.

The Experiment uses Thunderbird’s calendar properties first and falls back to looking up the header, time scale, hour rows and selected date in the calendar DOM. If it cannot identify a date and 24 hour rows, it skips adding columns to that view.

For temporary development installs, load `manifest.json` in Thunderbird’s add-on debugger.

Run the conversion tests and package from this directory:

```sh
node --test tests/time.test.cjs
zip -q -MM thunderbird-multiple-timezones.xpi manifest.json schema.json defaults.js background.js experiment.js options.html options.js icons/*.png
```

## Release

After committing and pushing the release files, including `icons/` and `.github/workflows/release.yml`, tag the release commit with `v` followed by the exact version in `manifest.json`:

```sh
tag="v$(node -p 'require("./manifest.json").version')"
git tag "$tag"
git push origin "$tag"
```

GitHub Actions checks the version, runs the tests, builds and verifies the XPI, then publishes it alongside `updates.json`. Thunderbird reads the [latest release's update manifest](https://github.com/maodijim/thunderbird-multiple-timezones/releases/latest/download/updates.json), which includes the version-specific XPI URL and its SHA-256 checksum. Keep both assets on every release marked Latest.
