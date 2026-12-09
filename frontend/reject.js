const content = document.getElementById("content");
const backBtn = document.getElementById("back-btn");
const breadcrumbs = document.getElementById("breadcrumbs");
const rejectForm = document.getElementById("reject-form");
const ticketTitle = document.getElementById("ticket-title");
const reasonField = document.getElementById("reason-field");
const reasonSelect = document.getElementById("reason");
const reasonHint = document.getElementById("reason-hint");
const duplicateField = document.getElementById("duplicate-field");
const duplicateInput = document.getElementById("duplicate");
const commentInput = document.getElementById("comment");
const commentField = document.getElementById("comment-field");
const commentHint = document.getElementById("comment-hint");
const rejectBtn = document.getElementById("reject-btn");
const cancelBtn = document.getElementById("cancel-btn");
const currentStatus = document.getElementById("current-status");
const authorText = document.getElementById("author");
const messageBlock = document.getElementById("message");
const messageTitle = document.getElementById("message-title");
const messageText = document.getElementById("message-text");
const messageLink = document.getElementById("message-link");
const duplicateHint = document.getElementById("duplicate-hint");

const MAX_COMMENT = 2000;
const DUPLICATE_HINT = "номер тикета этого ПО, например BUG-12";
const REJECT_STATUSES = ["NEW", "ASSIGNED"];

const ticketId = getParam("id");

let app = null;
let ticket = null;
let project = null;
let duplicate = null;
let duplicateTimer = null;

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

function renderTicket() {
    document.title = "Отклонение BUG-" + ticket.number + " - Трекер багов";
    breadcrumbs.textContent = "Список багов / BUG-" + ticket.number + " / Отклонение тикета";
    ticketTitle.textContent = "BUG-" + ticket.number + " . " + ticket.title;
    currentStatus.textContent = statusNames[ticket.status];
    authorText.textContent = ticket.author_full_name;

    reasonSelect.replaceChildren(new Option("Выберите причину", ""));

    Object.keys(rejectReasonNames).forEach((code) => {
        reasonSelect.append(new Option(rejectReasonNames[code], code));
    });
}

async function findDuplicate() {
    const text = duplicateInput.value.trim();
    const number = Number(text.toUpperCase().replace("BUG-", ""));

    duplicate = null;

    if (text === "") {
        showFieldError(duplicateField, duplicateHint, "Заполните поле", DUPLICATE_HINT);
        return;
    }
    if (!Number.isInteger(number) || number <= 0) {
        showFieldError(duplicateField, duplicateHint, "Введите номер вида BUG-12", DUPLICATE_HINT);
        return;
    }
    if (number === ticket.number) {
        showFieldError(duplicateField, duplicateHint, "Нельзя сослаться на сам отклоняется тикет", DUPLICATE_HINT);
        return;
    }

    try {
        const result = await apiRequest("GET", "/tickets?project_id=" + project.id + "&search=" + number);
        const found = result.items.find((item) => item.number === number);

        if (found) {
            duplicate = found;
            showFieldError(duplicateField, duplicateHint, "", "Найден: BUG-" + found.number + "'" +
                found.title + "'");
        }
        else {
            showFieldError(duplicateField, duplicateHint, "Тикет не найден в этом ПО", DUPLICATE_HINT);
        }
    }
    catch (error) {
        showFieldError(duplicateField, duplicateHint, "Не удалось проверить номер", DUPLICATE_HINT);
    }
}

function updateComment() {
    const isEmpty = commentInput.value.trim() === "";
    const counter = commentInput.value.length + " / " + MAX_COMMENT;

    showFieldError(commentField, commentHint, isEmpty ? "Напишите комментарий для автора" : "", counter);
    rejectBtn.disabled = isEmpty;
}

async function loadTicket() {
    try {
        ticket = await apiRequest("GET", "/tickets/" + ticketId);
    } catch (error) {
        if (error.status === 401) {
            logout()
        } 
        else if (error.status === 403 || error.status === 404) {
            showMessage("Тикет не найден или нет доступа", "Проверьте ссылку или откройте тикет из списка");
        } else {
            showMessage("Не удалось загрузить тикет", "Проверьте связь и обновите страницу");
        }
        return;
    }

    project = app.projects.find((item) => item.id === ticket.project_id);

    const canReject = project.current_user_role === "LEAD" && REJECT_STATUSES.includes(ticket.status);

    if (!canReject) {
        showMessage("Действие недоступно", "Статус тикета: '" + statusNames[ticket.status] + "'. Отклонить может тимлид ПО, пока тикет новый или назначен.")
        return;
    }

    renderTicket();
    content.hidden = false;
}

reasonSelect.addEventListener("change", () => {
    showFieldError(reasonField, reasonHint, "", "");
    duplicateField.hidden = reasonSelect.value !== "DUPLICATE";
})

duplicateInput.addEventListener("input", () => {
    duplicate = null;
    clearTimeout(duplicateTimer);
    showFieldError(duplicateField, duplicateHint, "", DUPLICATE_HINT);
    duplicateTimer = setTimeout(findDuplicate, 500);
})

commentInput.addEventListener("input", updateComment);

rejectForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const isDuplicateReason = reasonSelect.value === "DUPLICATE";
    const reasonError = reasonSelect.value === "" ? "Выберите причину" : "";

    showFieldError(reasonField, reasonHint, reasonError, "");

    if (isDuplicateReason && !duplicate) {
        clearTimeout(duplicateTimer);
        await findDuplicate();
    }

    if (reasonError || (isDuplicateReason && !duplicate)) {
        rejectForm.querySelector(".field-error .field-input").focus();
        return;
    }

    rejectBtn.disabled = true;

    try {
        await apiRequest("POST", "/tickets/" + ticket.id + "/reject", {
            reason: reasonSelect.value,
            duplicate_of_id: isDuplicateReason ? duplicate.id : null,
            comment: commentInput.value.trim()
        });

        sessionStorage.setItem("toast", "Тикет отклонен");
        window.location.href = "ticket.html?id=" + ticket.id;
    } catch (error) {
        const data = error.data || {};
        rejectBtn.disabled = false;

        if (error.status === 400 && data.duplicate_of_id) {
            showFieldError(duplicateField, duplicateHint, "Тикет не найден в этом ПО", DUPLICATE_HINT);
        } else if (error.status === 409) {
            showToast("Тикет уже в работе, отклонить его нельзя", "error");
            loadTicket();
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

    backBtn.href = "ticket.html?id=" + ticketId;
    cancelBtn.href = "ticket.html?id=" + ticketId;
    messageLink.href = "ticket.html?id=" + ticketId;

    if (!ticketId) {
        showMessage("Тикет не найден или нет доступа", "Проверьте ссылку или откройте тикет из списка");
        return;
    }

    loadTicket();
}

start();