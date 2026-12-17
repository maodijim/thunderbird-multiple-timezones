const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { basename } = require('node:path');
const manifest = require('../manifest.json');

const xpi = process.argv[2];
const { id, strict_min_version } = manifest.browser_specific_settings.gecko;
const hash = createHash('sha256').update(readFileSync(xpi)).digest('hex');
const update = {
  version: manifest.version,
  update_link: `${manifest.homepage_url}/releases/download/v${manifest.version}/${basename(xpi)}`,
  update_hash: `sha256:${hash}`,
  applications: { gecko: { strict_min_version } },
};

console.log(JSON.stringify({ addons: { [id]: { updates: [update] } } }, null, 2));
