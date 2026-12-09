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

