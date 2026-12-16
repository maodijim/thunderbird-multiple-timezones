const rows = document.querySelector("#rows");
const add = document.querySelector("#add");
const output = document.querySelector('output[role="status"]');
const spacing = document.querySelector("#spacing");
const pixels = document.querySelector("#pixels");
const form = document.querySelector("form");

for (const zone of ["UTC", ...Intl.supportedValuesOf("timeZone")]) {
  document.querySelector("#zones").append(new Option(zone, zone));
}

function changed() {
  pixels.value = `${spacing.value} px`;
  add.disabled = rows.childElementCount >= 5;
  output.value = "";
  for (const field of rows.querySelectorAll("input")) {
    field.setCustomValidity("");
  }
}

function addRow({ zone = "", label = "" } = {}) {
  const row = document.querySelector("template").content.firstElementChild.cloneNode(true);
  const [place, name] = row.querySelectorAll("input");
  place.value = zone;
  name.value = label;
  place.addEventListener("change", () => {
    if (!name.value.trim()) {
      name.value = place.value.trim().split("/").pop().replaceAll("_", " ").slice(0, 6);
    }
  });
  row.querySelector("button").onclick = () => {
    row.remove();
    changed();
  };
  rows.append(row);
  changed();
  return place;
}

function populate(settings) {
  spacing.value = settings.spacing;
  rows.replaceChildren();
  settings.zones.forEach(addRow);
  changed();
}

form.oninput = changed;
add.onclick = () => addRow().focus();
document.querySelector("#reset").onclick = () => populate(defaults);
form.onsubmit = async event => {
  event.preventDefault();
  const zones = [];
  for (const row of rows.children) {
    const [place, name] = row.querySelectorAll("input");
    const label = name.value.trim();
    try {
      const zone = new Intl.DateTimeFormat("en", { timeZone: place.value.trim() })
        .resolvedOptions().timeZone;
      if (zones.some(item => item.zone === zone)) {
        place.setCustomValidity("This time zone is already listed.");
      }
      if (!label || zones.some(item => item.label === label)) {
        name.setCustomValidity("Choose a unique label.");
      }
      zones.push({ zone, label });
    } catch {
      place.setCustomValidity("Enter a valid time zone, such as Asia/Tokyo.");
    }
  }
  if (form.reportValidity()) {
    try {
      await messenger.storage.local.set({ zones, spacing: spacing.valueAsNumber });
      output.value = "Saved";
    } catch (error) {
      output.value = error.message;
    }
  }
};
messenger.storage.local.get(defaults).then(populate);
