const guest = document.querySelector("#guest");
const slots = document.querySelector("#slots");
const mine = document.querySelector("#mine");
const status = document.querySelector("#status");
const retry = document.querySelector("#retry");
let busy = false;

function button(label, accessibleName, onClick) {
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = label;
  control.setAttribute("aria-label", accessibleName);
  control.addEventListener("click", onClick);
  return control;
}

function render(data) {
  slots.replaceChildren();
  mine.replaceChildren();
  for (const { id, available } of data.slots) {
    const owned = data.bookings.some((item) => item.slotId === id);
    const control = button(id, "Book " + id, () => refresh("POST", id));
    const state = document.createElement("span");
    state.id = "slot-" + id.replace(":", "");
    state.textContent = owned ? "Yours" : available ? "Book" : "Taken";
    control.setAttribute("aria-describedby", state.id);
    control.disabled = !available;
    control.className = owned ? "owned" : available ? "open" : "taken";
    control.append(state);
    slots.append(control);
  }
  if (!data.bookings.length) mine.textContent = "No sessions booked yet.";
  for (const { id, slotId } of data.bookings) {
    const item = document.createElement("li");
    const time = document.createElement("strong");
    time.textContent = slotId;
    item.append(time, "Confirmed", button("Cancel", "Cancel " + slotId, () => refresh("DELETE", slotId, id)));
    mine.append(item);
  }
}

// Never infer success from a click. Read back the authoritative view even after a conflict.
async function refresh(method, slotId, id) {
  if (busy) return;
  busy = true;
  guest.disabled = true;
  slots.inert = mine.inert = true;
  retry.hidden = true;
  status.dataset.error = "false";
  status.textContent = method ? "Updating your session…" : "Checking availability…";
  const headers = { "X-Demo-Owner": guest.value };
  const name = guest.selectedOptions[0].textContent;
  let message = "";
  try {
    if (method) {
      const response = method === "POST"
        ? await fetch("/api/bookings", { method, headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ slotId }) })
        : await fetch("/api/bookings/" + id, { method, headers });
      if (response.ok) {
        message = method === "POST" ? slotId + " booked for " + name + "." : slotId + " cancelled.";
      } else {
        status.dataset.error = "true";
        if (response.status === 409) message = slotId + " is already booked. Choose another time.";
        else if (response.status === 404) message = "That booking is no longer active.";
        else message = "Could not update your booking. Please try again.";
      }
    }
    const response = await fetch("/api/bookings", { headers });
    if (!response.ok) throw new Error("Unavailable");
    render(await response.json());
    status.textContent = message || "Select an open time to book instantly.";
  } catch {
    slots.replaceChildren();
    mine.replaceChildren();
    status.textContent = "Can’t confirm current availability. Refresh before trying again.";
    status.dataset.error = "true";
    retry.hidden = false;
  } finally {
    slots.inert = mine.inert = false;
    guest.disabled = false;
    busy = false;
  }
}

guest.addEventListener("change", () => refresh());
retry.addEventListener("click", () => refresh());
refresh();
