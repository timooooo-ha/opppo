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
const assigneeSelect = document.getElementById('link');
const assigneeHint = document.getElementById('link-hint');

const noDevelopers = document.getElementById('no-developers');
const projectLink = document.getElementById('project-link');


const deadlineField = document.getElementById('link-field');
const deadlineInput = document.getElementById('assignee');
const deadlineHint = document.getElementById('assignee-hint');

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

}

async function loadTicket() {

}

async function start() {

}

start();