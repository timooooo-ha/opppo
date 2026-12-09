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
    const people = [
        "Автор: " + ticket.author_full_name,
        "Ответственный: " + (ticket.assignee_full_name || "не назначен"),
        "Создан: " + formatDate(ticket.created_at),
    ];

    if (ticket.modUle_name) {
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
    peopleText.textContent = people.join(" · ");
    descriptionText.textContent = ticket.description;
    stepsText.textContent = ticket.reproduction_steps;
}

function formatSize(bytes) {
    if (bytes < 1024 * 1024) {
        return Math.max(1, Math.round(bytes / 1024)) + " КБ";
    }

    return (bytes / 1024 / 1024).toFixed(1).replace(".",",") + " МБ";
}

function renderReturnNote() {
    const reasons = ticket.comments.filter((comment) => comment.kind === "RETURN_REASON");

    returnNote.hidden = ticket.status !== "RETURNED" || reasons.length === 0;

    if (!returnNote.hidden) {
        returnText.textContent = reasons[reasons.length - 1].text;
    }
}

async function openFile(file) {
    const tab = window.open("", "_blank");

    try {
        const response = await fetch(API_URL + "/attachments/" + file.id, {
            headers: {Authorization: "Bearer " + localStorage.getItem("token")}
        });

        if (!response.ok) {
            throw new Error("Ошибка запроса " + response.status);
        }

        const blob = await response.blob();

        tab.location.href = URL.createObjectURL(blob);
    } catch (error) {
        tab.close();
        showToast("Не удалось открыть вложение", "error");
    }
}

function renderFiles() {
    fileList.replaceChildren();
    noFiles.hidden = ticket.attachments.length > 0;

    ticket.attachments.forEach((file) => {
        const button = document.createElement("button");
        const icon = document.createElement("span");

        button.type = "button";
        button.className = "ticket-file";
        icon.className = "icon icon-paperclip";
        button.append(icon, file.file_name + " · " + formatSize(file.size_bytes));
        button.addEventListener("click", () => openFile(file));
        fileList.append(button);

    });
}

function renderComment(comment) {
    const item = commentTemplate.content.cloneNode(true);
    const tag = item.querySelector(".badge");

    item.querySelector(".avatar").textContent = getInitials(comment.author_full_name);
    item.querySelector(".comment-author").textContent = comment.author_full_name;
    item.querySelector(".comment-time").textContent = formatDate(comment.created_at);
    item.querySelector(".comment-text").textContent = comment.text;

    if (comment.kind !== "USER") {
        tag.textContent = commentKindNames[comment.kind];
        tag.classList.add(commentKindClasses[comment.kind]);
        tag.hidden = false;
    }

    commentList.append(item);
    noComments.hidden = true;
}

function renderComments() {
    commentList.replaceChildren();
    noComments.hidden = ticket.comments.length > 0;
    ticket.comments.forEach(renderComment);
}

function updateCommentForm() {
    const length = commentInput.value.length;
    const tooLong = length > MAX_COMMENT;

    commentCount.textContent = length + " / " + MAX_COMMENT;
    commentField.classList.toggle("field-error", tooLong);
    commentError.hidden = !tooLong;
    sendButton.disabled = commentInput.value.trim() === "" || tooLong;
}

async function sendComment() {
    sendButton.disabled = true;

    try {
        const comment = await apiRequest("POST", "/tickets/" + ticketId + "/comments", {
            text: commentInput.value.trim()
        });

        renderComment(comment);
        commentInput.value = "";
    } catch (error) {
        if (error.status) {
            handleError(error);
    } else {
        showToast("Не удалось отправить комментарий", "error");
    }
    }
    updateCommentForm();
}

function formatHistoryItem(field, value) {
    if (!value) {
        return "-";
    }

    if (field === "status") {
        return statusNames[value];
    }

    if (field === "priority") {
        return priorityNames[value];
    }

    if (field === "reject_reason") {
        return rejectReasonNames[value];
    }

    if (field === "deadline") {
        return formatDate(value);
    }

    if (field === "assignee_id") {
        return value === ticket.assignee_id ? ticket.assignee_full_name : "прежний ответственный";
    }

    return value;
}

function getHistoryText(entry) {
    const who = entry.changed_by_full_name;
    const field = historyFieldNames[entry.field] || entry.field;

    if (entry.field === "status" && !entry.old_value) {
        return who + ": тикет создан";
    }

    if (!HISTORY_VALUES.includes(entry.field)) {
        return who + ": изменено поле «" + field + "»";
    }

    return who + ": " + field + "«" + formatHistoryItem(entry.field, entry.old_value) + "» → «" + formatHistoryItem(entry.field, entry.new_value) + "»";
}

function renderHistory() {
    historyList.replaceChildren();

    ticket.history.slice().reverse().forEach((entry) => {
        const item = historyTemplate.content.cloneNode(true);

        item.querySelector(".history-time").textContent = formatDate(entry.changed_at);
        item.querySelector(".history-text").textContent = getHistoryText(entry);
        historyList.append(item);
    });
}

function isOverdue(item) {
    return new Date(item.deadline) < new Date() && !FINISHED_STATUSES.includes(item.status);
}

function addPlanRow(label, value, href) {
    const row = planTemplate.content.firstElementChild.cloneNode(true);
    const valueBox = row.querySelector(".ticket-plan-value");

    row.querySelector(".ticket-plan-label").textContent = label;

    if (href) {
        const link = document.createElement("a");

        link.href = href;
        link.textContent = value;

        if (href.startsWith("http")) {
            link.target = "_blank";
        }

        valueBox.append(link);
    } else {
        valueBox.textContent = value;
    }

    planList.append(row);

    return row;
}

function renderPlan() {
    planList.replaceChildren();

    if (ticket.deadline && isOverdue(ticket)) {
        addPlanRow("Просрочен:", formatDate(ticket.deadline)).classList.add("ticket-overdue");
    } else if (ticket.deadline) {
        addPlanRow("Дедлайн:", formatDate(ticket.deadline));
    }

    if (ticket.plan_justification) {
        addPlanRow("Обоснование:", ticket.plan_justification);
    }

    if (ticket.fixed_in_version) {
        addPlanRow("Версия с исправлением:", ticket.fixed_in_version);
    }

    if (ticket.fix_link) {
        addPlanRow("Коммит/MR:", ticket.fix_link.replace("https://",""), ticket.fix_link);
    }

    if (ticket.reject_reason) {
        addPlanRow("Отклонён:", rejectReasonNames[ticket.reject_reason]);
    }

    if (ticket.duplicate_of_id) {
        addPlanRow("Исходный тикет:", "открыть", "ticket.html?id=" + ticket.duplicate_of_id);
    }

    noPlan.hidden = planList.children.length > 0;
}

function renderActions() {
    const role = ticketProject.current_user_role;
    const current = ticket.status;
    const isAuthor = ticket.author_id === app.user.id;
    const isAssignee = ticket.assignee_id === app.user.id;
    const buttons = [editButton, verifyButton, startButton, fixButton, planButton, rejectButton];

    editButton.href = "ticket-form.html?id=" + ticket.id;
    verifyButton.href = "verify.html?id=" + ticket.id;
    fixButton.href = "fix.html?id=" + ticket.id;
    planButton.href = "plan.html?id=" + ticket.id;
    rejectButton.href = "reject.html?id=" + ticket.id;

    editButton.hidden = !(role === "TESTER" && isAuthor && current === "NEW");
    verifyButton.hidden = !(role === "TESTER" && current === "IN_REVIEW");
    startButton.hidden = !(role === "DEVELOPER" && isAssignee && ["ASSIGNED", "RETURNED"].includes(current));
    fixButton.hidden = !(role === "DEVELOPER" && isAssignee && current === "IN_PROGRESS");
    planButton.hidden = !(role === "LEAD" && ["NEW","ASSIGNED","RETURNED"].includes(current));
    rejectButton.hidden = !(role === "LEAD" && ["NEW","ASSIGNED"].includes(current));
    planButtonText.textContent = current === "NEW" ? "Запланировать исправление" : "Изменить план";
    noActions.hidden = buttons.some((button) => !button.hidden);
}

async function startWork() {
    startButton.disabled = true;

    try {
        await apiRequest("POST", "/tickets/" + ticketId + "/start");
        showToast("Тикет взят в работу", "success");
    } catch (error) {
        if (error.status === 409) {
            showToast("Тикет уже изменён другим пользователем", "error");
    } else {
        handleError(error);
    }
}

    startButton.disabled = false;
    loadTicket();
}

function showState(block){
    ticketBlock.hidden = block !== ticketBlock;
    notFound.hidden = block !== notFound;
    loadError.hidden = block !== loadError;
}

async function loadTicket() {
    try {
        ticket = await apiRequest("GET", "/tickets/" + ticketId);
    } catch (error) {
        if (error.status === 401) {
            logout();
        } else if (error.status === 403 || error.status === 404) {
            showState(notFound);
        } else {
            showState(loadError);
        }
        return;
    }

    ticketProject = app.projects.find((item) => item.id === ticket.project_id);
    renderInfo();
    renderReturnNote();
    renderFiles();
    renderComments();
    renderHistory();
    renderPlan();
    renderActions();
    showState(ticketBlock);
}

commentInput.addEventListener("input", updateCommentForm);
sendButton.addEventListener("click", sendComment);
startButton.addEventListener("click", startWork);
retryButton.addEventListener("click", loadTicket);

async function start() {
app = await initPage("ticket");

if (!app) {
    return;
}

if (!ticketId) {
    showState(notFound);
    return;
}

loadTicket();
}




start();