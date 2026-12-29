const CALENDAR_ID = "783da56c0eb669182662debbda9deac997e1348cd94ad6e42ff6f697854b9e8a@group.calendar.google.com";
const CALENDAR_URL = `https://www.googleapis.com/calendar/v3/calendars/${CALENDAR_ID}/events`;
const MAX_EVENTS = 25;
const EVENT_FORMS = { one: "wydarzenie", few: "wydarzenia", many: "wydarzeń" };
const PLURAL_RULES = new Intl.PluralRules("pl-PL");

function escapeHtml(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function parseEventTime(time) {
    if (time.dateTime) {
        return { date: new Date(time.dateTime), allDay: false, timeZone: "Europe/Warsaw" };
    }
    return { date: new Date(time.date), allDay: true, timeZone: "UTC" };
}

function formatDate(t) {
    return t.date.toLocaleDateString("pl-PL", { timeZone: t.timeZone, day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDay(t) {
    return t.date.toLocaleDateString("pl-PL", { timeZone: t.timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function formatHour(t) {
    return t.date.toLocaleTimeString("pl-PL", { timeZone: t.timeZone, hour: "2-digit", minute: "2-digit" });
}

function eventLink(event) {
    return `<a href="/wydarzenia/?id=${event.id}">${escapeHtml(event.summary || "Wydarzenie")}</a>`;
}

function eventItem(event, withTime) {
    const start = parseEventTime(event.start);
    const time = withTime && !start.allDay ? `, ${formatHour(start)}` : "";
    return `<li><span class="glyphicon glyphicon-calendar"></span> ${formatDate(start)}${time}, <b>${escapeHtml(event.location || "")}</b> ${eventLink(event)}</li>`;
}

async function fetchEvents() {
    const eventsList = document.getElementById("pzt-upcoming-events");
    if (!eventsList) {
        return;
    }

    const now = new Date().toISOString();
    const url = `${CALENDAR_URL}?key=${CALENDAR_API_KEY}&maxResults=${MAX_EVENTS}&orderBy=startTime&singleEvents=true&timeMin=${now}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();

        if (data.items.length > 0) {
            eventsList.innerHTML = data.items.map(event => eventItem(event, false)).join("");
        } else {
            eventsList.innerHTML = "<li>Brak wydarzeń.</li>";
        }
    } catch (error) {
        console.error("Error fetching events:", error);
        eventsList.innerHTML = "<li>Wystąpił błąd.</li>";
    }
}

function groupBy(items, key) {
    const groups = new Map();
    items.forEach(item => {
        const k = key(item);
        if (!groups.has(k)) {
            groups.set(k, []);
        }
        groups.get(k).push(item);
    });
    return groups;
}

function renderUpcoming(events) {
    if (events.length === 0) {
        return "<p>Brak nadchodzących wydarzeń.</p>";
    }
    const months = groupBy(events, event => {
        const start = parseEventTime(event.start);
        return start.date.toLocaleDateString("pl-PL", { timeZone: start.timeZone, month: "long", year: "numeric" });
    });
    return [...months].map(([month, items]) => `
        <p class="mb-1 mt-3"><b>${month}</b></p>
        <ul class="list-unstyled">${items.map(event => eventItem(event, true)).join("")}</ul>`).join("");
}

// A separate function, because the minifier strips spaces inside nested ones.
function archiveRow(event) {
    return `<tr><td class="pzt-postlist-date"><small>${formatDate(parseEventTime(event.start))}</small></td><td><b>${escapeHtml(event.location || "")}</b> ${eventLink(event)}</td></tr>`;
}

function renderArchive(events) {
    const years = groupBy(events, event => {
        const start = parseEventTime(event.start);
        return start.date.toLocaleDateString("pl-PL", { timeZone: start.timeZone, year: "numeric" });
    });
    return [...years].map(([year, items]) => `
        <details class="mt-2">
          <summary><b>${year}</b> (${items.length} ${EVENT_FORMS[PLURAL_RULES.select(items.length)]})</summary>
          <table class="vtop cleantable">
            ${items.map(archiveRow).join("")}
          </table>
        </details>`).join("");
}

async function fetchEventList() {
    const container = document.getElementById("pzt-event");
    const sidebar = document.getElementById("pzt-events-sidebar");
    const url = `${CALENDAR_URL}?key=${CALENDAR_API_KEY}&maxResults=2500&orderBy=startTime&singleEvents=true&fields=items(id,summary,location,start,end)`;
    sidebar.innerHTML = '<h2 class="pzt-card-title">Archiwum</h2><p>...</p>';

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const events = (await response.json()).items;
        const now = new Date();
        const isPast = event => parseEventTime(event.end).date < now;

        container.innerHTML = `<h2 class="pzt-card-title">Nadchodzące wydarzenia</h2>${renderUpcoming(events.filter(event => !isPast(event)))}`;
        sidebar.innerHTML = `<h2 class="pzt-card-title">Archiwum</h2>${renderArchive(events.filter(isPast).reverse())}`;
    } catch (error) {
        console.error("Error fetching events:", error);
        container.innerHTML = "<p>Wystąpił błąd.</p>";
    }
}

function formatEventWhen(start, end) {
    if (start.allDay) {
        // The end date of all-day events is exclusive.
        const lastDay = { ...end, date: new Date(end.date.getTime() - 24 * 3600 * 1000) };
        if (formatDay(start) === formatDay(lastDay)) {
            return `${formatDay(start)} (cały dzień)`;
        }
        return `${formatDay(start)} – ${formatDay(lastDay)}`;
    }
    if (formatDay(start) === formatDay(end)) {
        return `${formatDay(start)}, ${formatHour(start)}–${formatHour(end)}`;
    }
    return `${formatDay(start)}, ${formatHour(start)} – ${formatDay(end)}, ${formatHour(end)}`;
}

function renderEvent(container, event) {
    const start = parseEventTime(event.start);
    const end = parseEventTime(event.end);
    const title = event.summary || "Wydarzenie";
    const when = formatEventWhen(start, end);
    const isPast = end.date < new Date();
    const description = event.description || "";

    document.title = title;

    let location = "";
    if (event.location) {
        location = `<br><span class="glyphicon glyphicon-map-marker"></span> <b>${escapeHtml(event.location)}</b>`;
    }

    container.innerHTML = `
        <h2 class="pzt-card-title">${escapeHtml(title)}</h2>
        <p>
          <span class="glyphicon glyphicon-time"></span> <b>${escapeHtml(when)}</b>
          ${location}
          <br><span class="glyphicon glyphicon-calendar"></span> <a href="${escapeHtml(event.htmlLink)}" target="_blank">Zobacz w Kalendarzu Google</a>
        </p>
        ${isPast ? "<p><i>To wydarzenie już się odbyło.</i></p>" : ""}
        <hr>
        ${/<[a-z]/i.test(description) ? description : escapeHtml(description).replace(/\n/g, "<br>")}`;
}

async function fetchEvent() {
    const container = document.getElementById("pzt-event");
    if (!container) {
        return;
    }

    const eventId = new URLSearchParams(window.location.search).get("id");
    try {
        // Google event ids use only letters, digits and "_"; anything else could change the API path, e.g. "..".
        if (!/^[A-Za-z0-9_]+$/.test(eventId)) {
            throw new Error(`Invalid event id: ${eventId}`);
        }
        const response = await fetch(`${CALENDAR_URL}/${eventId}?key=${CALENDAR_API_KEY}`);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        renderEvent(container, await response.json());
    } catch (error) {
        console.error("Error fetching event:", error);
        container.innerHTML = '<p>Nie znaleziono wydarzenia. <a href="/wydarzenia/">Zobacz wszystkie wydarzenia</a>.</p>';
    }
}

// The events page without an id shows the full list; one request fills both columns.
if (document.getElementById("pzt-event") && !new URLSearchParams(window.location.search).has("id")) {
    fetchEventList();
} else {
    fetchEvents();
    fetchEvent();
}
