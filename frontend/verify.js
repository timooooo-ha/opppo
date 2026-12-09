const backButton = document.getElementById("back-btn");
const backText = document.getElementById("back-text");
const breadcrumbs = document.getElementById("breadcrumbs");
const pageTitle = document.getElementById("page-title");
const content = document.getElementById("content");
const titleText = document.getElementById("ticket-title");
const chooseBlock = document.getElementById("choose");
const versionText = document.getElementById("version");
const fixLink = document.getElementById("fix-link");
const assigneeText = document.getElementById("assignee");
const checkText = document.getElementById("check-text");
const closeButton = document.getElementById("close-btn");
const returnOpenButton = document.getElementById("return-open-btn");
const returnForm = document.getElementById("return-form");
const reasonField = document.getElementById("reason-field");
const reasonInput = document.getElementById("reason");
const reasonCount = document.getElementById("reason-count");
const reasonError = document.getElementById("reason-error");
const returnButton = document.getElementById("return-btn");
const cancelButton = document.getElementById("cancel-btn");
const statusText = document.getElementById("current-status");
const deadlineText = document.getElementById("deadline");
const sideNote = document.getElementById("side-note");
const messageBlock = document.getElementById("message");
const messageTitle = document.getElementById("message-title");
const messageText = document.getElementById("message-text");
const messageLink = document.getElementById("message-link");

const MAX_REASON = 2000;

const ticketId = getParam("id");

let app = null;
let ticket = null;
let isReturnMode = false;

function showMessage(title, text) {
    messageTitle.textContent = title;
    messageText.textContent = text;
    content.hidden = true;
    messageBlock.hidden = false;
}

function showMode(isReturn) {
    const page = isReturn ? "Возврат на доработку" : "Результат проверки";

    isReturnMode = isReturn;
    chooseBlock.hidden = isReturn;
    returnForm.hidden = !isReturn;
    pageTitle.textContent = page;
    document.title = page + " BUG-" + ticket.number + " - Трекер багов";
    breadcrumbs.textContent = "Список багов / BUG-" + ticket.number + " / " + page;
    backText.textContent = isReturn ? "Назад к результату проверки" : "Назад к карточке";
    sideNote.textContent = isReturn ? "Причину увидит ответственный, она сохранится в комментариях" : "Шаги воспроизведения - в карточке бага";

    if (isReturn) {
        reasonInput.focus();
    }
}

function renderTicket() {
    titleText.textContent = "BUG-" + ticket.number + " · " + ticket.title;
    versionText.textContent = ticket.fixed_in_version;
    fixLink.href = ticket.fix_link;
    fixLink.textContent = ticket.fix_link.replace("https://", "");
    assigneeText.textContent = ticket.assignee_full_name;
    checkText.textContent = "Проверьте исправление по шагам воспроизведения на версии " + ticket.fixed_in_version + ", затем выберите результат";
    statusText.textContent = statusNames[ticket.status];
    deadlineText.textContent = ticket.deadline ? formatDate(ticket.deadline) : "-";
}

function updateReason() {
    reasonCount.textContent = reasonInput.value.length + " / " + MAX_REASON;
    returnButton.disabled = reasonInput.value.trim() === "" || reasonInput.value.length > MAX_REASON;
}

function validateReason() {
    let error = "";

    if (reasonInput.value.trim() === "") {
        error = "Укажите причину возврата";
    } else if (reasonInput.value.length > MAX_REASON) {
        error = "Не больше " + MAX_REASON + " символов";
    }

    reasonField.classList.toggle("field-error", error !== "");
    reasonError.textContent = error;
    reasonError.hidden = error === "";

    return error === "";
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

    const project = app.projects.find((item) => item.id === ticket.project_id);
    const canVerify = project.current_user_role === "TESTER"  && ticket.status === "IN_REVIEW";

    if (!canVerify) {
        showMessage("Действие недоступно", "Статус тикета: «" + statusNames[ticket.status] + "» Результат проверки фиксирует тестировщик ПО, пока тикет «На проверке»");
        return;
    }


    renderTicket();
    showMode(false);
    content.hidden = false;
}

async function sendResult(body, toast) {
    closeButton.disabled = true;
    returnButton.disabled = true;

    try {
        await apiRequest("POST", "/tickets/" + ticketId + "/verify", body);
        sessionStorage.setItem("toast", toast);
        window.location.href = "ticket.html?id=" + ticketId;
    } catch (error) {
        closeButton.disabled = false;
        updateReason();

        if (error.status === 409) {
            showToast("Тикет уже изменён другим пользователем","error");
            loadTicket();
        } else {
            handleError(error);
        }
    }
}

returnOpenButton.addEventListener("click", () => showMode(true));
backButton.addEventListener("click", (event) => {
    if (isReturnMode) {
        event.preventDefault();
        showMode(false);
    }
});
cancelButton.addEventListener("click", () => showMode(false));

reasonInput.addEventListener("input", () => {
    updateReason();
    validateReason();
});

closeButton.addEventListener("click", () => {
    sendResult({ is_approved: true}, "Тикет закрыт");
});

returnForm.addEventListener("submit", (event) => {
    event.preventDefault();

    if (validateReason()) {
        sendResult({ is_approved: false, return_reason: reasonInput.value.trim() }, "Тикет возвращён разработчику");
    }
});

async function start() {
    app = await initPage("bugs");

    if (!app) {
        return;
    }

    backButton.href = "ticket.html?id=" + ticketId;
    messageLink.href = "ticket.html?id=" + ticketId;

    if (!ticketId) {
        showMessage("Тикет не найден или нет доступа", "Проверьте ссылку или откройте тикет из списка");
        return;
    }

    loadTicket();
}

start();