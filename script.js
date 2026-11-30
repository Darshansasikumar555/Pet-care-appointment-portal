// Each page has a title, a sidebar icon and a short description.
const pages = {
  dashboard: ["Dashboard", "grid", "Here’s an overview of your pets and their care."],
  pets: ["My Pets", "paw", "Manage your pets and their profile details."],
  services: ["Services", "case", "Explore care options and sample prices per visit."],
  providers: ["Service Providers", "people", "Meet the demo care team and explore available timings."],
  booking: ["Book Appointment", "book", "Choose your pet, care provider and a convenient time."],
  appointments: ["My Appointments", "calendar", "Review your bookings and manage upcoming visits."],
  historyPage: ["Service History", "history", "A record of your pets’ completed visits."],
  notifications: ["Notifications", "bell", "Booking updates and reminders for visits within the next 48 hours."],
  profile: ["My Profile", "user", "Try simulated registration and profile editing with fictional details."],
  admin: ["Admin Panel", "shield", "Demo administration for all users, appointments and care options."]
};

const $ = selector => document.querySelector(selector);
const key = "pet-care-appointment-portal-v1";
const booking = $("#bookingForm");
const petForm = $("#petForm");
const profileForm = $("#profileForm");
let page = "dashboard";
let editingPet = "";
let registering = false;
let noticeTimer;

// Store dates as local YYYY-MM-DD strings so a booking keeps its calendar day.
function day(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateLabel(date) {
  return new Date(date + "T12:00").toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric"
  });
}

function timeLabel(time) {
  return new Date("2000-01-01T" + time).toLocaleTimeString("en-IN", {
    hour: "numeric", minute: "2-digit", hour12: true
  }).toUpperCase();
}

function sampleData() {
  return {
    activeUser: "u1",
    users: [{ id: "u1", name: "Aarav Sharma", email: "aarav@example.com", phone: "0000000000" }],
    pets: [
      { id: "p1", user: "u1", name: "Bruno", type: "Dog", breed: "Golden Retriever", age: 3 },
      { id: "p2", user: "u1", name: "Luna", type: "Cat", breed: "Persian", age: 2 }
    ],
    services: [
      { id: "s1", name: "Veterinary consultation", icon: "stethoscope", price: 600, active: true },
      { id: "s2", name: "Pet grooming", icon: "scissors", price: 800, active: true },
      { id: "s3", name: "Vaccination", icon: "syringe", price: 450, active: true },
      { id: "s4", name: "Pet training", icon: "paw", price: 1000, active: true },
      { id: "s5", name: "Health check-up", icon: "heart", price: 700, active: true }
    ],
    providers: [
      { id: "v1", name: "Dr. Meera Rao", speciality: "Veterinary medicine", services: ["s1", "s3", "s5"], times: ["09:00", "10:30", "14:00"], rating: "4.9", active: true },
      { id: "v2", name: "Riya Shah", speciality: "Pet grooming", services: ["s2"], times: ["10:00", "13:00", "15:30"], rating: "4.8", active: true },
      { id: "v3", name: "Kabir Singh", speciality: "Behaviour and training", services: ["s4"], times: ["09:30", "11:30", "16:00"], rating: "4.7", active: true }
    ],
    visits: [
      { id: "a1", user: "u1", pet: "p1", petName: "Bruno", service: "s1", provider: "v1", date: day(1), time: "10:30", status: "Confirmed" },
      { id: "a2", user: "u1", pet: "p2", petName: "Luna", service: "s2", provider: "v2", date: day(4), time: "13:00", status: "Confirmed" },
      { id: "a3", user: "u1", pet: "p1", petName: "Bruno", service: "s3", provider: "v1", date: day(-12), time: "09:00", status: "Completed" }
    ],
    notes: [{ user: "u1", text: "Booking confirmed for Bruno’s veterinary consultation.", date: day(), read: false }]
  };
}

function load() {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch {
    // The demo can still run in memory when browser storage is unavailable.
  }
  return sampleData();
}

let data = load();
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    message("Browser storage is unavailable. Changes will last for this session.");
  }
}

function message(text) {
  $("#message").textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $("#message").textContent = ""; }, 4500);
}

// Escape user-entered names before including them in HTML templates.
function escapeText(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function icon(name, extra = "") {
  return `<svg class="icon ${extra}" aria-hidden="true"><use href="#${name}"></use></svg>`;
}

const find = (list, id) => list.find(item => item.id === id);
const mine = list => list.filter(item => item.user === data.activeUser);
const active = list => list.filter(item => item.active);
const price = service => "₹" + service.price.toLocaleString("en-IN");
const startTime = visit => new Date(visit.date + "T" + visit.time).getTime();
const chronological = (a, b) => startTime(a) - startTime(b);
const upcoming = () => mine(data.visits).filter(v => v.status === "Confirmed" && startTime(v) > Date.now()).sort(chronological);
const empty = text => `<p class="empty">${text}</p>`;

function menu(open) {
  document.body.classList.toggle("nav-open", open);
  $("#backdrop").hidden = !open;
  $("#menuButton").setAttribute("aria-expanded", String(open));
  if (open) $("#nav .active").focus();
}

function navigate(next) {
  page = next;
  registering = false;
  menu(false);
  render();
  $("#main").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function stats(items) {
  return items.map(([label, count, symbol]) => `<div class="stat">
    <div class="metric-top"><span class="tile-icon">${icon(symbol)}</span><b class="number">${count}</b></div>
    <span class="stat-label">${label}</span></div>`).join("");
}

function petFace(type) {
  const symbol = { Dog: "dog", Cat: "cat" }[type] || "paw";
  return `<span class="pet-face">${icon(symbol, symbol === "paw" ? "generic" : "")}</span>`;
}

function petRow(pet) {
  return `<div class="pet-row">${petFace(pet.type)}<div><strong>${escapeText(pet.name)}</strong>
    <small>${escapeText(pet.breed)} · ${pet.age} ${pet.age === 1 ? "year" : "years"}</small></div>
    <button class="link" data-edit="${pet.id}" aria-label="Edit ${escapeText(pet.name)}">${icon("chevron")}</button></div>`;
}

function dashboard() {
  const visits = upcoming();
  const pets = mine(data.pets);
  const services = active(data.services);
  $("#dashboardStats").innerHTML = stats([
    ["Total pets", pets.length, "paw"], ["Upcoming appointments", visits.length, "calendar"],
    ["Completed visits", mine(data.visits).filter(v => v.status === "Completed").length, "check"],
    ["Available services", services.length, "case"]
  ]);
  const visit = visits[0];
  $("#nextVisit").innerHTML = visit ? `<div class="ticket"><div class="ticket-body">${icon("paw", "watermark")}
    <span class="status">Confirmed</span><h3 class="visit-title">${find(data.services, visit.service).name}</h3>
    <div class="with-icon">${icon("paw")} ${escapeText(visit.petName)} <span>·</span> ${find(data.providers, visit.provider).name}</div></div>
    <div class="ticket-foot"><span class="with-icon">${icon("calendar")}${dateLabel(visit.date)}</span>
    <span class="with-icon">${icon("clock")}${timeLabel(visit.time)}</span></div></div>` : empty("No upcoming visits. Book an appointment to plan your pet’s next visit.");
  $("#petPreview").innerHTML = pets.slice(0, 2).map(petRow).join("") +
    '<button class="add-small" data-add-pet>＋ Add pet</button>';
  $("#servicePreview").innerHTML = services.slice(0, 3).map(s => `<button class="service-option" data-book="${s.id}">
    <span class="service-icon">${icon(s.icon)}</span><span><b>${s.name}</b><small>${price(s)} / visit</small></span></button>`).join("") || empty("No services are currently available.");
}

function petList() {
  $("#petList").innerHTML = mine(data.pets).map(p => `<article class="panel">${petFace(p.type)}
    <h3>${escapeText(p.name)}</h3><p>${escapeText(p.breed)} · ${p.type}</p><small>Age: ${p.age} years</small>
    <div class="actions"><button class="secondary" data-edit="${p.id}">Edit</button>
    <button class="link" data-delete="${p.id}">Delete</button></div></article>`).join("") || empty("Add your first pet to start booking care.");
}

function catalogue() {
  $("#services").innerHTML = active(data.services).map(s => `<article class="panel">
    <span class="service-icon">${icon(s.icon)}</span><h3>${s.name}</h3><p>${price(s)} per visit</p>
    <button class="secondary" data-book="${s.id}">Book service</button></article>`).join("") || empty("No available services.");
  $("#providers").innerHTML = active(data.providers).map(p => `<article class="panel">
    <span class="service-icon">${icon("user")}</span><h3>${p.name}</h3><p>${p.speciality}</p>
    <small>Sample rating · ${p.rating}/5</small>
    <p>${active(data.services).filter(s => p.services.includes(s.id)).map(s => s.name).join(", ") || "No active services"}</p>
    <small>Daily timings · ${p.times.map(timeLabel).join(", ")}</small></article>`).join("") || empty("No providers are currently available.");
}

function options(list, placeholder) {
  return `<option value="">${placeholder}</option>` + list.map(item =>
    `<option value="${item.id}">${escapeText(item.name)}</option>`).join("");
}

function bookingPage() {
  booking.reset();
  booking.elements.pet.innerHTML = options(mine(data.pets), "Select a pet");
  booking.elements.service.innerHTML = options(active(data.services), "Select a service");
  booking.elements.date.min = day();
  booking.elements.date.value = day(1);
  providersForService();
}

function providersForService() {
  const fields = booking.elements;
  const providers = active(data.providers).filter(p => p.services.includes(fields.service.value));
  fields.provider.innerHTML = options(providers, "Select a provider");
  if (providers.length === 1) fields.provider.value = providers[0].id;
  updateTimes();
}

function availableTimes() {
  const fields = booking.elements;
  const provider = find(active(data.providers), fields.provider.value);
  if (!provider || !fields.date.value) return [];
  return provider.times.filter(time => {
    const future = new Date(fields.date.value + "T" + time).getTime() > Date.now();
    const busy = data.visits.some(v => v.status === "Confirmed" && v.date === fields.date.value &&
      v.time === time && (v.provider === provider.id || v.pet === fields.pet.value));
    return future && !busy;
  });
}

function updateTimes() {
  const fields = booking.elements;
  const times = availableTimes();
  fields.time.innerHTML = options(times.map(t => ({ id: t, name: timeLabel(t) })), "Select a time");
  const service = find(data.services, fields.service.value);
  let hint = service ? "Visit fee: " + price(service) : "Select a service to see its providers and fee.";
  if (service && fields.provider.length === 1) hint = "No providers are available for this service.";
  if (fields.provider.value && !times.length) hint = "No open times on this date. Choose another date.";
  if (!mine(data.pets).length) hint = 'Add a pet in My Pets before booking.';
  $("#bookingHint").textContent = hint;
}

function action(label, id, attribute) {
  return `<button class="secondary" data-${attribute}="${id}">${label}</button>`;
}

function visitRows(visits, admin = false) {
  return visits.map(v => {
    const pet = escapeText(v.petName);
    const owner = admin ? " · " + escapeText(find(data.users, v.user).name) : "";
    let controls = "";
    if (v.status === "Confirmed") {
      controls = action("Cancel", v.id, "cancel");
      if (admin) controls += action("Complete", v.id, "complete");
    }
    return `<div class="list-row"><div><b>${find(data.services, v.service).name}</b>
      <small>${pet} · ${find(data.providers, v.provider).name}${owner}</small>
      <small>${dateLabel(v.date)} · ${timeLabel(v.time)}</small></div>
      <div class="actions"><span class="status">${v.status}</span>${controls}</div></div>`;
  }).join("") || empty("No visits to show.");
}

function note(text, user = data.activeUser) {
  data.notes.unshift({ user, text, date: day(), read: false });
}

function reminders() {
  return upcoming().filter(v => startTime(v) - Date.now() <= 48 * 60 * 60 * 1000);
}

function notifications() {
  const soon = reminders();
  const rows = soon.map(v => `<div class="list-row"><div><b>Upcoming visit for ${escapeText(v.petName)}</b>
    <small>${find(data.services, v.service).name} · ${dateLabel(v.date)} · ${timeLabel(v.time)}</small></div>${icon("clock")}</div>`);
  mine(data.notes).forEach(n => {
    rows.push(`<div class="list-row"><div><b>${escapeText(n.text)}</b><small>${dateLabel(n.date)}</small></div>${icon("bell")}</div>`);
    n.read = true;
  });
  $("#notifications").innerHTML = rows.join("") || empty("Booking updates will appear here.");
  save();
}

function profilePage() {
  const fields = profileForm.elements;
  const user = find(data.users, data.activeUser);
  ["name", "email", "phone"].forEach(key => { fields[key].value = registering ? "" : user[key]; });
  $("#profileTitle").textContent = registering ? "Register demo user" : "Profile details";
  $("#saveProfile").textContent = registering ? "Create demo profile" : "Save changes";
  $("#register").textContent = registering ? "Cancel registration" : "Register demo user";
  $("#userSelect").innerHTML = options(data.users, "Select user");
  $("#userSelect").firstElementChild.disabled = true;
  $("#userSelect").value = user.id;
}

function manageRows(list, kind) {
  return list.map(item => `<div class="list-row"><div><b>${item.name}</b>
    <small>${item.active ? "Available" : "Paused"}</small></div>
    ${action(item.active ? "Pause" : "Enable", item.id, kind)}</div>`).join("");
}

function adminPage() {
  $("#adminStats").innerHTML = stats([
    ["Total users", data.users.length, "people"], ["Total pets", data.pets.length, "paw"],
    ["Appointments", data.visits.length, "calendar"], ["Providers", data.providers.length, "case"]
  ]);
  $("#adminVisits").innerHTML = visitRows([...data.visits].sort(chronological), true);
  $("#adminServices").innerHTML = manageRows(data.services, "service");
  $("#adminProviders").innerHTML = manageRows(data.providers, "provider");
}

function render() {
  const user = find(data.users, data.activeUser);
  const title = pages[page][0];
  $("#currentPage").textContent = title;
  $("#pageTitle").textContent = page === "dashboard" ? `Welcome back, ${user.name.split(" ")[0]}.` : title;
  $("#subtitle").textContent = pages[page][2];
  $("#accountName").textContent = user.name;
  $("#initials").textContent = user.name.split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  $(".profile-button").setAttribute("aria-label", "Open profile for " + user.name);
  $("#quickBook").hidden = page !== "dashboard";
  Object.keys(pages).forEach(id => {
    const selected = id === page;
    document.getElementById(id).hidden = !selected;
    const button = $("#nav [data-page=" + id + "]");
    button.classList.toggle("active", selected);
    if (selected) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (page === "dashboard") dashboard();
  if (page === "pets") petList();
  if (page === "services" || page === "providers") catalogue();
  if (page === "booking") bookingPage();
  if (page === "appointments") $("#appointments").innerHTML = visitRows(mine(data.visits).sort(chronological));
  if (page === "historyPage") $("#historyPage").innerHTML = visitRows(mine(data.visits).filter(v => v.status === "Completed").sort((a, b) => chronological(b, a)));
  if (page === "notifications") notifications();
  if (page === "profile") profilePage();
  if (page === "admin") adminPage();
  $("#unread").hidden = !mine(data.notes).some(n => !n.read);
}

function openPet(id = "") {
  editingPet = id;
  petForm.reset();
  $("#petTitle").textContent = id ? "Edit pet" : "Add pet";
  if (id) {
    const pet = find(data.pets, id);
    ["name", "type", "breed", "age"].forEach(key => { petForm.elements[key].value = pet[key]; });
  }
  $("#petDialog").showModal();
}

function deletePet(id) {
  if (data.visits.some(v => v.pet === id && v.status === "Confirmed")) {
    return message("Manage this pet’s confirmed appointments before deleting the profile.");
  }
  if (!confirm("Delete this pet profile? Past visits will stay in the records.")) return;
  data.pets = data.pets.filter(p => p.id !== id);
  save();
  render();
  message("Pet profile deleted.");
}

function changeVisit(id, status) {
  const visit = find(data.visits, id);
  if (visit.status !== "Confirmed") return;
  if (!confirm(status === "Cancelled" ? "Cancel this appointment?" : "Mark this visit as completed?")) return;
  visit.status = status;
  note(`${visit.petName}’s appointment on ${dateLabel(visit.date)} was ${status.toLowerCase()}.`, visit.user);
  save();
  render();
  message("Appointment " + status.toLowerCase() + ".");
}

function formValues(form) {
  const values = Object.fromEntries(new FormData(form));
  for (const key of Object.keys(values)) {
    values[key] = values[key].trim();
    if (!values[key]) {
      form.elements[key].setCustomValidity("Enter a value here.");
      form.reportValidity();
      form.elements[key].setCustomValidity("");
      return null;
    }
  }
  return values;
}

petForm.onsubmit = event => {
  event.preventDefault();
  const values = formValues(petForm);
  if (!values) return;
  values.age = Number(values.age);
  if (editingPet) {
    Object.assign(find(data.pets, editingPet), values);
    data.visits.filter(v => v.pet === editingPet && v.status === "Confirmed").forEach(v => { v.petName = values.name; });
  } else {
    data.pets.push({ id: crypto.randomUUID(), user: data.activeUser, ...values });
  }
  $("#petDialog").close();
  save();
  render();
  message("Pet profile saved.");
};

booking.onchange = event => {
  if (event.target.name === "service") providersForService();
  else if (event.target.name !== "time") updateTimes();
};

booking.onsubmit = event => {
  event.preventDefault();
  const values = formValues(booking);
  if (!values) return;
  const pet = find(mine(data.pets), values.pet);
  if (!pet || !availableTimes().includes(values.time)) {
    updateTimes();
    return message("Choose an available pet and future time.");
  }
  data.visits.push({ id: crypto.randomUUID(), user: data.activeUser, petName: pet.name, status: "Confirmed", ...values });
  note(`Booking confirmed for ${pet.name} on ${dateLabel(values.date)} at ${timeLabel(values.time)}.`);
  save();
  navigate("appointments");
  message("Appointment booked.");
};

profileForm.onsubmit = event => {
  event.preventDefault();
  const values = formValues(profileForm);
  if (!values) return;
  if (data.users.some(u => u.email.toLowerCase() === values.email.toLowerCase() && (registering || u.id !== data.activeUser))) {
    return message("This email already belongs to a demo user.");
  }
  if (registering) {
    data.activeUser = crypto.randomUUID();
    data.users.push({ id: data.activeUser, ...values });
  } else {
    Object.assign(find(data.users, data.activeUser), values);
  }
  registering = false;
  save();
  render();
  message("Demo profile saved.");
};

// One click handler also works for buttons created when a list is redrawn.
document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const item = button.dataset;
  if (item.page) navigate(item.page);
  if (item.book) {
    navigate("booking");
    booking.elements.service.value = item.book;
    providersForService();
  }
  if (item.edit) openPet(item.edit);
  if (button.id === "addPet" || button.hasAttribute("data-add-pet")) openPet();
  if (item.delete) deletePet(item.delete);
  if (item.cancel) changeVisit(item.cancel, "Cancelled");
  if (item.complete) changeVisit(item.complete, "Completed");
  if (item.service || item.provider) {
    const record = item.service ? find(data.services, item.service) : find(data.providers, item.provider);
    record.active = !record.active;
    save();
    render();
  }
});

$("#closePet").onclick = () => $("#petDialog").close();
$("#register").onclick = () => { registering = !registering; profilePage(); };
$("#userSelect").onchange = event => {
  data.activeUser = event.target.value;
  registering = false;
  save();
  render();
};
$("#menuButton").onclick = () => menu(true);
$("#backdrop").onclick = () => menu(false);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && document.body.classList.contains("nav-open")) {
    menu(false);
    $("#menuButton").focus();
  }
});

$("#nav").innerHTML = Object.entries(pages).map(([id, [name, symbol]]) => {
  let group = "";
  if (id === "dashboard") group = '<div class="nav-group">Workspace</div>';
  if (id === "notifications") group = '<div class="nav-group account-group">Account</div>';
  return `${group}<button data-page="${id}">${icon(symbol)}${name}</button>`;
}).join("");

render();
save();
