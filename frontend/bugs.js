const content = document.getElementById("bugs");
const searchInput = document.getElementById("search");
const statusSelect = document.getElementById("status");
const prioritySelect = document.getElementById("priority");
const moduleSelect = document.getElementById("module");
const chipMine = document.getElementById("chip-mine");
const chipNew = document.getElementById("chip-new");
const resetButton = document.getElementById("reset-btn");
const countText = document.getElementById("count");
const createButton = document.getElementById("create-btn");
const list = document.getElementById("list");
const emptyBlock = document.getElementById("empty");
const emptyReset = document.getElementById("empty-reset");
const errorBlock = document.getElementById("error");
const retryButton = document.getElementById("retry-btn");
const pager = document.getElementById("pager");
const prevButton = document.getElementById("prev-btn");
const nextButton = document.getElementById("next-btn");
const pageInfo = document.getElementById("page-info");
const noProjects = document.getElementById("no-projects");
const cardTemplate = document.getElementById("ticket-card");


const PAGE_SIZE = 20;
const FINISHED_STATUSES = ["IN_REVIEW","CLOSED","REJECTED"];

let app = null;
let filters = {};
let page = 1;
let searchTimer = null;
let lastRequest = 0;


function getDefaultFilters() {
    return {
        search: "",
        status: "",
        priority: "",
        module_id: "",
        assignee_id: app.role === "DEVELOPER" ? app.user.id : ""
    };
}

function fillSelect(select, names) {
    select.append(new Option("Все",""));

    Object.keys(names).forEach((code) => {
        select.append(new Option(names[code], code));
    });
}

function buildQuery() {
    const params = new URLSearchParams();

    params.set("project_id", app.project.id);
    params.set("page", page);
    params.set("page_size", PAGE_SIZE);

    Object.keys(filters).forEach((key) => {
        if (filters[key]) {
            params.set(key, filters[key]);
        }
    });

    return "/tickets?" + params.toString();
}

function isOverdue(ticket) {
    return new Date(ticket.deadline) < new Date() && !FINISHED_STATUSES.includes(ticket.status);
}

function renderTicket(ticket) {
    const card = cardTemplate.content.cloneNode(true);
    const status = card.querySelector(".badge");
    const priority = card.querySelector(".priority");
    const deadline = card.querySelector(".ticket-deadline");
    const meta = ["BUG-" + ticket.number, "ПО «" + app.project.name + "»"];

    if (ticket.module_name) {
        meta.push("модуль «" + ticket.module_name + "»")
    }

    card.querySelector(".ticket-meta").textContent = meta.join(" · ");
    card.querySelector(".ticket-title").textContent = ticket.title;
    status.textContent = statusNames[ticket.status];
    status.classList.add("badge-" + ticket.status.toLowerCase().replace("_","-"));
    priority.textContent = priorityNames[ticket.priority];
    priority.classList.add("priority-" + ticket.priority.toLowerCase());
    card.querySelector(".ticket-assignee").textContent = "Ответственный: " + (ticket.assignee_full_name || "Не назначен");

    if (!ticket.deadline) {
        deadline.textContent = "Дедлайн: -";
    } else if (isOverdue(ticket)) {
        deadline.textContent = "Просрочен: " + formatDate(ticket.deadline);
        deadline.classList.add("ticket-overdue");
    } else {
        deadline.textContent = "Дедлайн: " + formatDate(ticket.deadline);
    }

    card.querySelector(".ticket-open").href = "ticket.html?id=" + ticket.id;
    list.append(card);
}

function plural(count, one, few, many) {
    const lastTwo = count % 100;
    const last = count % 10;

    if (lastTwo >= 11 && lastTwo <= 14) {
        return many;
    }

    if (last === 1) {
        return one;
    }

    if (last >= 2 && last <= 4) {
        return few;
    }

    return many;
}

function showSkeletons() {
    list.replaceChildren();

    for (let i = 0; i < 3; i++) {
        const skeleton = document.createElement("div");

        skeleton.className = "ticket-skeleton";
        list.append(skeleton);
    }
}

async function loadTickets() {
    const requestId = ++lastRequest;

    showSkeletons();
    emptyBlock.hidden = true;
    errorBlock.hidden = true;
    pager.hidden = true;

    try {
        const result = await apiRequest("GET", buildQuery());
        const total = result.total_count;
        const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
        const word = plural(total, "баг", "бага", "багов");

        if (requestId !== lastRequest) {
            return;
        }

        list.replaceChildren();
        countText.textContent = "Найдено " + total + " " + word;
        result.items.forEach(renderTicket);
        emptyBlock.hidden = result.items.length > 0;
        pager.hidden = result.items.length === 0;
        pageInfo.textContent = page + " из " + pages;
        prevButton.disabled = page <= 1;
        nextButton.disabled = page >= pages;
    } catch (error) {
        if (requestId !== lastRequest) {
            return;
        }

        list.replaceChildren();

        if (error.status === 401) {
            handleError(error);
        } else {
            errorBlock.hidden = false;
        }
    }
}

function syncControls() {
    // searchInput.value = filters.search;
    if (searchInput.value.trim() !== filters.search) {
        searchInput.value = filters.search;
    }
    statusSelect.value = filters.status;
    prioritySelect.value = filters.priority;
    moduleSelect.value = filters.module_id;
    chipMine.classList.toggle("chip-selected", filters.assignee_id !== "");
    chipNew.classList.toggle("chip-selected", filters.status === "NEW");
}

function applyFilters() {
    page = 1;
    syncControls();
    loadTickets();
}

function resetFilters() {
    filters = getDefaultFilters();
    applyFilters();
}

searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        filters.search = searchInput.value.trim();
        applyFilters();
    }, 500);
});

searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        clearTimeout(searchTimer);
        filters.search = searchInput.value.trim();
        applyFilters();
    }
});

statusSelect.addEventListener("change", () => {
    filters.status = statusSelect.value;
    applyFilters();
});

prioritySelect.addEventListener("change", () => {
    filters.priority = prioritySelect.value;
    applyFilters();
});

moduleSelect.addEventListener("change", () => {
    filters.module_id = moduleSelect.value;
    applyFilters();
});

chipMine.addEventListener("click", () => {
    filters.assignee_id = filters.assignee_id ? "" : app.user.id;
    applyFilters();
});

chipNew.addEventListener("click", () => {
    filters.status = filters.status === "NEW" ? "" : "NEW";
    applyFilters();
});

resetButton.addEventListener("click", resetFilters);
emptyReset.addEventListener("click", resetFilters);
retryButton.addEventListener("click", loadTickets);

prevButton.addEventListener("click", () => {
    page--;
    loadTickets();
});

nextButton.addEventListener("click", () => {
    page++;
    loadTickets();
});

async function loadModules() {
    moduleSelect.append(new Option(app.project.name + " / все модули", ""));

    try {
        const path = "/projects/" + app.project.id + "/modules";
        const modules = await apiRequest("GET", path);

        modules.forEach((module) => {
            moduleSelect.append(new Option(app.project.name + " / " + module.name, module.id));
        });
    } catch (error) {
        moduleSelect.disabled = true;
    }
}

async function start() {
    app = await initPage("bugs");

    if (!app) {
        return;
    }

    if (!app.project) {
        noProjects.hidden = false;
        return;
    }

    fillSelect(statusSelect, statusNames);
    fillSelect(prioritySelect, priorityNames);
    chipMine.hidden = app.role !== "DEVELOPER";
    chipNew.hidden = app.role !== "LEAD";
    createButton.hidden = app.role !== "TESTER";
    content.hidden = false;

    await loadModules();
    resetFilters();
}

start();