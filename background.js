async function refreshColumns() {
  const { zones, spacing } = await messenger.storage.local.get(defaults);
  await messenger.timeColumns.configure(zones, spacing);
}

messenger.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.zones || changes.spacing)) {
    refreshColumns().catch(console.error);
  }
});
refreshColumns().catch(console.error);
