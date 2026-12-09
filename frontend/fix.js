const content = document.getElementById('content');
const backButton = document.getElementById('back-btn');
const breadcrumbs = document.getElementById('breadcrumbs');
const fixForm = document.getElementById('fix-form');
const titleText = document.getElementById('ticket-title');
const linkHint = document.getElementById('link-hint');
const versionField = document.getElementById('version-field');
const linkInput = document.getElementById('link');
const linkField = document.getElementById('link-field');
const versionInput = document.getElementById('version');
const versionHint = document.getElementById('version-hint');
const noteField = document.getElementById('note-field');
const noteInput = document.getElementById('note');
const noteHint = document.getElementById('note-hint');
const sendButton = document.getElementById('send-btn');
const cancelButton = document.getElementById('cancel-btn');
const statusText = document.getElementById('current-status');
const authorText = document.getElementById('author');
const deadlineText = document.getElementById('deadline');
const messageBlock = document.getElementById('message');
const messageTitle = document.getElementById('message-title');
const messageText = document.getElementById('message-text');
const messageLink = document.getElementById('message-link');

const MAX_NOTE = 2000;
const VERSION_HINT = "Например 1.4.2";

const ticketId = getParam("id");

let app = null;
let ticket = null;
let repository = "";

function showMessage(title, text) {
    messageTitle.textContent = title;
    messageText.textContent = text;
    content.hidden = true;
    messageBlock.hidden = false;
}

function getRepositoryHint() {
    return "Репозиторий ПО: " + repository;
}

function renderTicket() {
    document.title = "Отметка исправления BUG-" + ticket.number + " - Трекер багов";
    breadcrumbs.textContent = "Список багов / BUG-" + ticket.number + " / Отметка исправления";
    titleText.textContent = "BUG-" + ticket.number + " · " + ticket.title;
    statusText.textContent = statusNames[ticket.status];
    authorText.textContent = ticket.author_full_name;
    deadlineText.textContent = ticket.deadline ? formatDate(ticket.deadline) : "-";
    linkHint.textContent = getRepositoryHint();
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
    const canFix = project.current_user_role === "DEVELOPER" && ticket.assignee_id === app.user.id && ticket.status === "IN_PROGRESS";

    if (!canFix) {
        showMessage("Действие недоступно", "Статус тикета: «" + statusNames[ticket.status] + "» Отметить исправленным может только ответственный разработчик, пока тикет «В работе»");
        return;
    }

    repository = project.repository_url.endsWith("/") ? project.repository_url.slice(0, -1) : project.repository_url;
    renderTicket();
    content.hidden = false;
}

function showFieldError(field, hint, error, normalText) {
    field.classList.toggle("field-error", error !== "");
    hint.textContent = error || normalText;
}

function validateLink() {
    const link = linkInput.value.trim();
    let error = "";

    if (link === "") {
        error = "Заполните поле";
    } else if (!link.toLowerCase().startsWith(repository.toLowerCase() + "/")) {
        error = "Ссылка должна вести в репозиторий " + repository;
    }

    showFieldError(linkField, linkHint, error, getRepositoryHint());

    return error === "";
}

function validateVersion() {
    const error = versionInput.value.trim() === "" ? "Заполните поле" : "";

    showFieldError(versionField, versionHint, error, VERSION_HINT);
    return error === "";
}

function validateNote() {
    const counter = noteInput.value.length + " / " + MAX_NOTE;
    const error = noteInput.value.length > MAX_NOTE ? counter + " · Не больше 2000 символов" : "";

    showFieldError(noteField, noteHint, error, counter);

    return error === "";
}

linkInput.addEventListener("input", () => {
    showFieldError(linkField, linkHint, "", getRepositoryHint());
});

versionInput.addEventListener("input", () => {
    showFieldError(versionField, versionHint, "", VERSION_HINT);
});

linkInput.addEventListener("blur", validateLink);
versionInput.addEventListener("blur", validateVersion);
noteInput.addEventListener("input", validateNote);

fixForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const isLinkValid = validateLink();
    const isVersionValid = validateVersion();
    const isNoteValid = validateNote();

    if (!isLinkValid || !isVersionValid || !isNoteValid) {
        return;
    }

    sendButton.disabled = true;

    try {
        await apiRequest("POST", "/tickets/" + ticketId + "/fix", {
            fixed_in_version: versionInput.value.trim(),
            fix_link: linkInput.value.trim(),
            note: noteInput.value.trim() || null
        });

        sessionStorage.setItem("toast", "Отправлено на проверку. Автор тикета получил уведомление");
        window.location.href = "ticket.html?id=" + ticketId;
    } catch (error) {
        if (error.status === 400 && error.data && error.data.fix_link) {
            showFieldError(linkField, linkHint, "Ссылка должна вести в репозиторий " + repository, "");
        } else if (error.status === 409) {
            showToast("Тикет уже изменён другим пользователем", "error");
        } else {
            handleError(error);
        }

        sendButton.disabled = false;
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

    if (!ticketId) {
        showMessage("Тикет не найден или нет доступа", "Проверьте ссылку или откройте тикет из списка");
        return;
    }

    loadTicket();
}

start();

