const ticketBlock = document.getElementById("ticket");
const notFound = document.getElementById("not-found");
const loadError = document.getElementById("load-error");
const commentTemplate = document.getElementById("comment-template");
const historyTemplate = document.getElementById("history-template");
const planTemplate = document.getElementById("plan-template");
const breadcrumbs = document.getElementById("breadcrumbs");
const returnNote = document.getElementById("return-note");
const returnText = document.getElementById("return-text");
const retryButton = document.getElementById("retry-btn");
const titleText = document.getElementById("ticket-title");
const placeText = document.getElementById("ticket-place");
const statusBadge = document.getElementById("ticket-status");
const priorityBadge = document.getElementById("ticket-priority");
const peopleText = document.getElementById("ticket-people");
const descriptionText = document.getElementById("ticket-description");
const stepsText = document.getElementById("ticket-steps");
const noFiles = document.getElementById("no-files");
const fileList = document.getElementById("files");
const noComments = document.getElementById("no-comments");
const commentList = document.getElementById("comments");
const commentField = document.getElementById("comment-field");
const commentInput = document.getElementById("comment-input");
const commentCount = document.getElementById("comment-count");
const commentError = document.getElementById("comment-error");
const sendButton = document.getElementById("send-btn");
const historyList = document.getElementById("history");
const editButton = document.getElementById("edit-btn");
const verifyButton = document.getElementById("verify-btn");
const startButton = document.getElementById("start-btn");
const fixButton = document.getElementById("fix-btn");
const planButton = document.getElementById("plan-btn");
const planButtonText = document.getElementById("plan-btn-text");
const rejectButton = document.getElementById("reject-btn");
const noActions = document.getElementById("no-actions");
const noPlan = document.getElementById("no-plan");
const planList = document.getElementById("plan");

const MAX_COMMENT = 2000;
const FINISHED_STATUSES = ["IN_REVIEW","CLOSED","REJECTED"];
const HISTORY_VALUES = ["status", "priority", "assignee_id", "deadline", "fixed_in_version", "fix_link", "reject_reason"];

const commentKindNames = {
    RETURN_REASON: "Причина возврата",
    REJECT_REASON: "Причина отклонения",
    FIX_NOTE: "Исправление"
};

const commentKindClasses = {
    RETURN_REASON: "badge-returned",
    REJECT_REASON: "badge-rejected",
    FIX_NOTE: "badge-in-review"
};

const historyFieldNames = {
    status: "статус",
    priority: "приоритет",
    assignee_id: "ответственный",
    deadline: "дедлайн",
    justification: "обоснование",
    fixed_in_version: "версия с исправлением",
    fix_link: "ссылка на коммит/MR",
    reject_reason: "причина отклонения",
    duplicate_of_id: "исходный тикет",
    title: "название",
    description: "описание",
    reproduction_steps: "шаги воспроизведения",
    module_id: "модуль",
    attachments: "вложения"
};

const ticketId = getParam("id");

let app = null;
let ticket = null;
let ticketProject = null;

function renderInfo() {
    const place = ["ПО: " + ticketProject.name];
    const preople = [
        "Автор: " + ticket.author_full_name,
        "Ответственный: " + (ticket.assignee_full_name || "не назначен"),
        "Создан: " + formatDate(ticket.created_at),
    ];

    if (ticket.modile_name) {
        place.push("Модуль: " + ticket.module_name);
    }

    document.title = "BUG-" + ticket.number + " - Трекер багов";
    breadcrumbs.textContent = "Список багов / BUG-" + ticket.number;
    titleText.textContent = "BUG-" + ticket.number + " · " + ticket.title;
    placeText.textContent = place.join(" · ");
    statusBadge.textContent = statusNames[ticket.status];
    statusBadge.className = "badge badge-" + ticket.status.toLowerCase().replace("_","-");
    priorityBadge.textContent = priorityNames[ticket.priority];
    priorityBadge.className = "priority priority-" + ticket.priority.toLowerCase();
    peopleText.textContent = preople.join(" · ");
    descriptionText.textContent = ticket.description;
    stepsText.textContent = ticket.reproduction_steps;
}

async function start() {
    app = await initPage("bugs");

    ticket = await apiRequest("GET", "/tickets/" + ticketId);
    ticketProject = app.projects.find((item) => item.id === ticket.project_id);
    renderInfo();
    ticketBlock.hidden = false;
}

start();