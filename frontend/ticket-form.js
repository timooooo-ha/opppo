const content = document.getElementById("content");
const messageBlock = document.getElementById("message");
const messageTitle = document.getElementById("message-title");
const messageText = document.getElementById("message-text");
const messageLink = document.getElementById("message-link");
const backButton = document.getElementById("btn-back");
const backText = document.getElementById("back-text");
const breadcrumbs = document.getElementById("breadcrumbs");
const pageTitle = document.getElementById("page-title");
const ticketForm = document.getElementById("ticket-form");
const formTitle = document.getElementById("form-title");
const titleField = document.getElementById("title-field");
const titleInput = document.getElementById("title");
const titleHint = document.getElementById("title-hint");
const descriptionField = document.getElementById("description-field");
const descriptionInput = document.getElementById("description");
const descriptionHint = document.getElementById("description-hint");
const moduleField = document.getElementById("module-field");
const moduleSelect = document.getElementById("module");
const moduleHint = document.getElementById("module-hint");
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("file-input");
const filesError = document.getElementById("files-error");
const fileList = document.getElementById("file-list");
const stepsField = document.getElementById("steps-field");
const stepsInput = document.getElementById("steps");
const stepsHint = document.getElementById("steps-hint");
const priorityField = document.getElementById("priority-field");
const prioritySelect = document.getElementById("priority");
const priorityHint = document.getElementById("priority-hint");
const statusAfter = document.getElementById("status-after");
const saveButton = document.getElementById("save-btn");
const cancelButton = document.getElementById("cancel-btn");
const infoStatusLabel = document.getElementById("info-sataus-label");
const infoStatus = document.getElementById("info-sataus");
const infoProject = document.getElementById("info-project");
const infoRole = document.getElementById("info-role");
const cancelDialog = document.getElementById("cancel-dialog");
const stayButton = document.getElementById("stay-btn");
const leaveButton = document.getElementById("leave-btn");
const fileTemplate = document.getElementById("file-template");

const MAX_TITLE = 2000;
const MAX_DESCRIPTION = 2000;
const MAX_STEPS = 2000;
const MAX_FILES = 10;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [
    "png",
    "jpg",
    "gif",
    "txt",
    "log",
    "zip"
];

const ticketId = getParam("id");

let app = null;
let project = null;
let ticket = null;
let files = [];

function getBackUrl() {
    return ticketId ? "ticket.html?id=" + ticketId : "bugs.html";
}


function formatSize(bytes) {
    if (bytes < 1024 * 1024) {
        return Math.max(1, Math.round(bytes / 1024)) + " КБ";
    }

    return (bytes / 1024 / 1024).toFixed(1).replace(".",",") + " МБ";
}

async function loadCreate() {

}

async function loadEdit() {

}

async function start() {
    app = await initPage("bugs");

    if (!app) {
        return;
    }

    backButton.href = getBackUrl();

    if (ticketId) {
        await loadEdit();
    } else {
        await loadCreate();        
    }
}




start();