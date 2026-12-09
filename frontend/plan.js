const content = document.getElementById('content');
const messageBlock = document.getElementById('message');
const messageTitle = document.getElementById('message-title');
const messageText = document.getElementById('message-text');
const messageLink = document.getElementById('message-link');
const backButton = document.getElementById('back-btn');
const breadcrumbs = document.getElementById('breadcrumbs');
const pageTitle = document.getElementById('page-title');
const titleText = document.getElementById('ticket-title');
const planForm = document.getElementById('plan-form');

const assigneeField = document.getElementById('assignee-field');
const assigneeSelect = document.getElementById('assignee');
const assigneeHint = document.getElementById('assignee-hint');

const noDevelopers = document.getElementById('no-developers');
const projectLink = document.getElementById('project-link');


const deadlineField = document.getElementById('deadline-field');
const deadlineInput = document.getElementById('deadline');
const deadlineHint = document.getElementById('deadline-hint');

const justificationField = document.getElementById('justification-field');
const justificationInput = document.getElementById('justification');
const justificationHint = document.getElementById('justification-hint');

const prioritySelect = document.getElementById('priority');

const statusAfter = document.getElementById('status-after');

const statusText = document.getElementById('current-status');
const authorText = document.getElementById('author');
const moduleText = document.getElementById('module');

const saveButton = document.getElementById('save-btn');
const cancelButton = document.getElementById('cancel-btn');

MAX_JUSTIFICATION = 2000;
const PLAN_STATUSES = ["NEW", "ASSIGNED", "RETURNED"];
const FINISHED_STATUSES = ["CLOSED", "REJECTED"];
const ASSIGNEE_HINT = "Только разработчики этого ПО";
const DEADLINE_HINT = "Не в прошлом";

const ticketId = getParam("id");

let app = null;
let ticket = null;
let project = null;

function showMessage(title, text) {
    messageTitle.textContent = title;
    messageText.textContent = text;
    content.hidden = true;
    messageBlock.hidden = false;
}

function showFieldError(field, hint, error, normalText) {
    field.classList.toggle("field-error", error !== "");
    hint.textContent = error || normalText;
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

function toLocalInput(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
    + "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
}

function getJustificationCounter() {
    return justificationInput.value.length + " / " + MAX_JUSTIFICATION;
}

async function countOpenTickets(userId) {
    const result = await apiRequest("GET", "/tickets/?project_id=" + project.id +
        "&assignee_id=" + userId + "&page_size=100");
    
    return result.items.filter((item) => !FINISHED_STATUSES.includes(item.status)).length;
}

async function fillDevelopers() {
    const members = await apiRequest("GET", "/projects/" + project.id + "/members");
    const developers = members.filter((member) => member.role === "DEVELOPER");

    assigneeSelect.replaceChildren(new Option("Выберите разработчика", ""));

    for (const developer of developers) {
        const count = await countOpenTickets(developer.user_id);
        const text = developer.full_name + " . " + count + " " +
            plural(count, "открытый тикет", "открытых тикета", "открытых тикетов");
        
        assigneeSelect.append(new Option(text, developer.user_id));
    }

    assigneeSelect.value = ticket.assignee_id || "";
    projectLink.href = "project.html?id=" + project.id;
    noDevelopers.hidden = developers.length > 0;
    assigneeHint.hidden = developers.length === 0;
    saveButton.disabled = developers.length === 0;

}

function renderTicket() {
    const isNew = ticket.status === "NEW";

    const page = isNew ? "Запланировать исправление" : "Изменить план";

    document.title = page + " BUG-" + ticket.number + " - Трекер багов";
    pageTitle.textContent = page;
        
    breadcrumbs.textContent = "Список багов / BUG-" + ticket.number + " / " + page;
    titleText.textContent = "BUG-" + ticket.number + " · " + ticket.title;
    
    statusText.textContent = statusNames[ticket.status];
    
    authorText.textContent = ticket.author_full_name;
    moduleText.textContent = ticket.module_name || "не указан";

    statusAfter.textContent = isNew 
        ? "Назначен (сейчас «Новый»)"
        : "Не меняется (сейчас «" + statusNames[ticket.status] + "»";
    
    
    deadlineInput.min = toLocalInput(new Date());

    deadlineInput.value = ticket.deadline ? toLocalInput(new Date(ticket.deadline)) : "";

    justificationInput.value = ticket.plan_justification || "";
    justificationHint.textContent = getJustificationCounter();

    Object.keys(priorityNames).forEach((code) => {
        prioritySelect.append(new Option(priorityNames[code], code));
    });

    prioritySelect.value = ticket.priority;
}

function validateAssignee() {
    const error = assigneeSelect.value === "" ? "Выберите разработчика" : "";

    showFieldError(assigneeField, assigneeHint, error, ASSIGNEE_HINT);
    
    return error === ";"
}

function validateDeadline() {
    let error = "";
    if (deadlineInput.value === "") {
        error = "Заполните поле";
    } else if (new Date(deadlineInput.value) <= new Date()) {
        error = "Дедлайн не может быть в прошлом";
    }


    showFieldError(deadlineField, deadlineHint, error, DEADLINE_HINT);
    
    return error === ";"
}

function validateJustification() {
    const error = justificationInput.value.trim() === "" ? "Выберите разработчика" : "";

    showFieldError(justificationField, justificationHint, error, getJustificationCounter());
    
    return error === ";"
}

function focusFirstError() {
    const field = planForm.querySelector(".field-error .field-input");

    if (field) {
        field.focus();
    }
}

async function loadTicket() {
    try {
        ticket = await apiRequest("GET", "/tickets/" + ticketId);
    } catch (error) {
        if (error.status === 401) {
            logout();
        } else if (error.status === 403 || error.status === 404) {
            showMessage("Тикет не найден или нет доступа", "Проверьте ссылку или откройте тикет из списка");       
        } else {
            showMessage("Не удалось загрузить тикет", "Проверьте связь и обновите страницу");
        }

        return;
    }

    project = app.projects.find((item) => item.id === ticket.project_id);
    
    
    const canPlan = project.current_user_role === "LEAD" && PLAN_STATUSES.includes(ticket.status);

    if (!canPlan) {
        showMessage("Действие недоступно", "Статус тикета: «" + statusNames[ticket.status] 
            + "» Планирует тимлид ПО, пока тикет «Новый», «Назначен», или «Возвращён».");
        return;
    }

    try {
        await fillDevelopers();
    } catch (error) {
        showMessage("Не удалось загрузить разработчиков", "Проверьте связь и обновите страницу");
        return;
    }

    renderTicket();
    content.hidden = false;
}

assigneeSelect.addEventListener("change", validateAssignee);

deadlineInput.addEventListener("input", () => {
    showFieldError(deadlineField, deadlineHint, "", DEADLINE_HINT);
});

deadlineInput.addEventListener("blur", () => validateDeadline);

justificationInput.addEventListener("input", () => {
    showFieldError(justificationField, justificationHint, "", getJustificationCounter());
});

deadlineInput.addEventListener("blur", () => validateJustification);

planForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();

    const isAssigneeValid = validateAssignee();
    const isDeadlineValid = validateDeadline();
    const isJustificationValid = validateJustification();

    if (!isAssigneeValid || !isDeadlineValid || !isJustificationValid) {
        focusFirstError();
        return;
    }

    saveButton.disabled = true;

    try {
        await apiRequest("PUT", "/tickets/" + ticket.id + "/plan", {
            assignee_id: assigneeSelect.value,
            deadline: new Date(deadlineInput.value).toISOString(),
            priority: prioritySelect.value,
            justification: justificationInput.value.trim()
        });

        sessionStorage.setItem("toast", ticket.status === "NEW" ? "Исправление запланировано" : "План изменён");
       
        window.location.href = "ticket.html?id=" + ticket.id;
    } catch (error) {
        const data = error.data || {};

        saveButton.disabled = false;

        if (error.status === 400 && data.assignee_id) {
            showFieldError(assigneeField, assigneeHint, "Выберите разработчика этого ПО", ASSIGNEE_HINT);
            focusFirstError();
        } else if (error.status === 400 && data.deadline){
            showFieldError(deadlineField, deadlineHint, "Дедлайн не может быть в прошлом", DEADLINE_HINT);
            focusFirstError();
        } else if (error.status === 409) {
            showToast("Тикет уже взят в работу, план не изменён", "error");
        } else {
            handleError(error);
        }
    }

});

async function start() {
    app = await initPage("bugs");

    if (!app) {
        return;
    }    

    backButton.href = "ticket.html?id=" + ticketId;
    cancelButton.href = "ticket.html?id=" + ticketId;
    messageLink.href = "ticket.html?id=" + ticketId;

    if(!ticketId) {
        showMessage("Тикет не найден или нет доступа", "Проверьте ссылку или откройте тикет из списка");
        return;
    }

    loadTicket();
}

start();