const CALENDAR_ID = "783da56c0eb669182662debbda9deac997e1348cd94ad6e42ff6f697854b9e8a@group.calendar.google.com";
const CALENDAR_URL = `https://www.googleapis.com/calendar/v3/calendars/${CALENDAR_ID}/events`;
const MAX_EVENTS = 25;

function escapeHtml(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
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
        eventsList.innerHTML = ""; // Clear loading text

        if (data.items.length > 0) {
            data.items.forEach(event => {
                const li = document.createElement("li");

                const eventTitle = event.summary || "Wydarzenie";
                const eventDate = parseEventTime(event.start);
                const eventLink = `/wydarzenia/?id=${event.id}`;

                const eventDateFormatted = eventDate.date.toLocaleDateString("pl-PL", { timeZone: eventDate.timeZone, day: "2-digit", month: "2-digit", year: "numeric" });
                const eventLocation = event.location || "";
                li.innerHTML = `<span class="glyphicon glyphicon-calendar"></span> ${eventDateFormatted}, <b>${escapeHtml(eventLocation)}</b> <a href="${eventLink}">${escapeHtml(eventTitle)}</a>`;
                eventsList.appendChild(li);
            });
        } else {
            eventsList.innerHTML = "<li>Brak wydarzeń.</li>";
        }
    } catch (error) {
        console.error("Error fetching events:", error);
        eventsList.innerHTML = "<li>Wystąpił błąd.</li>";
    }
}

function parseEventTime(time) {
    if (time.dateTime) {
        return { date: new Date(time.dateTime), allDay: false, timeZone: "Europe/Warsaw" };
    }
    return { date: new Date(time.date), allDay: true, timeZone: "UTC" };
}

function formatDay(t) {
    return t.date.toLocaleDateString("pl-PL", { timeZone: t.timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function formatHour(t) {
    return t.date.toLocaleTimeString("pl-PL", { timeZone: t.timeZone, hour: "2-digit", minute: "2-digit" });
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
    if (!eventId) {
        container.innerHTML = '<p>Wybierz wydarzenie z listy nadchodzących wydarzeń.</p>';
        return;
    }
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
        container.innerHTML = '<p>Nie znaleziono wydarzenia. <a href="/">Wróć na stronę główną</a>.</p>';
    }
}

fetchEvents();
fetchEvent();
