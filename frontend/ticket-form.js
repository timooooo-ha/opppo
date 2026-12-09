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
let isDirty = false;
let uploading = 0;

function getBackUrl() {
    return ticketId ? "ticket.html?id=" + ticketId : "bugs.html";
}

function showMessage(title, text) {
    messageTitle.textContent = title;
    messageText.textContent = text;
    messageLink.href = getBackUrl();
    messageLink.textContent = ticketId ? "Назад к карточке" : "Перейти к списку багов";
    content.hidden = true;
    messageBlock.hidden = false;
}

function formatSize(bytes) {
    if (bytes < 1024 * 1024) {
        return Math.max(1, Math.round(bytes / 1024)) + " КБ";
    }

    return (bytes / 1024 / 1024).toFixed(1).replace(".",",") + " МБ";
}

function showFieldError(field, hint, error, normalText) {
    field.classList.toggle("field-error", error !== "");
    hint.textContent = error || normalText;
    hint.hidden = hint.textContent === "";
}

function getTitleCounter() {
    return titleInput.value.length + " / " + MAX_TITLE;
}

function validateForm() {
    const titleError = titleInput.value.trim() === "" ? "Заполните поле" : "";
    const descriptionError = descriptionInput.value.trim() === "" ? "Заполните поле" : "";
    const stepsError = stepsInput.value.trim() === "" ? "Заполните поле" : ""; 

    showFieldError(titleField, titleHint, titleError, getTitleCounter());
    showFieldError(descriptionField, descriptionHint, descriptionError, "");
    showFieldError(stepsField, stepsHint, stepsError, "");
    
    const firstError = ticketForm.querySelector(".field-error .field-input");

    if (firstError) {
        firstError.focus();
    }

    return !firstError;
}

function showServerErrors(data) {
    const errors = data || {};

    if (errors.title) {
        showFieldError(titleField, titleHint, "Заполните поле", getTitleCounter());
    }

    if (errors.description) {
        showFieldError(descriptionField, descriptionHint, "Заполните поле", "");
    }

    if (errors.reproduction_steps) {
        showFieldError(stepsField, steps0Hint, "Заполните поле", "");
    }

    if (errors.module_id) {
        showToast("Модуль не найден, обновите страницу", "error");
    }

    if (errors.attachment_ids) {
        showFilesError("Файлы устарели: уберите их и прикрепите заново");
    }

    const firstError = ticketForm.querySelector(".field-error .field-input");

    if (firstError) {
        firstError.focus();
    }
}

function fillSelects(modules, moduleId, priority) {
    moduleSelect.replaceChildren(new Option(project.name, ""));

    modules.forEach((item) => {
        moduleSelect.append(new Option(project.name + " / " + item.name, item.id));
    });

    moduleSelect.value = moduleId || "";

    Object.keys(priorityNames).forEach((code) => {
        prioritySelect.append(new Option(priorityNames[code], code));
    });

    prioritySelect.value = priority;
}

function showFilesError(text) {
    filesError.textContent = text;
    filesError.hidden = text === "";
}

function renderFiles() {
    const isFull = files.length >= MAX_FILES;

    fileList.replaceChildren();

    files.forEach((file) => {
        const chip = fileTemplate.content.cloneNode(true);

        chip.querySelector(".file-name").textContent = 
            file.file_name + " . " + formatSize(file.size_bytes);

        chip.querySelector(".file-remove").addEventListener("click", () => removeFile(file));
        fileList.append(chip);
    });

    fileInput.disabled = isFull;
    dropzone.classList.toggle("dropzone-disabled", isFull);

    if (isFull) {
        showFilesError("Не больше 10 файлов")
    }
}

function checkFile(file) {
    const extension = file.name.split(".").pop().toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
        return "Тип файла не поддерживается";
    }

    if (file.size > MAX_FILE_SIZE) {
        return "Файл больше 20 МБ";
    }

    return "";
}

async function uploadAttachment(file) {
    const form = new FormData();
    
    form.append("file", file);

    const response = await fetch(API_URL + "/attachments", {
        method: "POST",
        headers: { Authorization: "Bearer " + localStorage.getItem("token") },
        body: form
    });

    if (!response.ok) {
        const error = new Error("Ошибка запроса" + response.status);

        error.status = response.status;
        throw error;
    }

    return response.json();
}

function updateSaveButton() {
    saveButton.disabled = uploading > 0;
}

async function addFiles(chosen) {
    showFilesError("");
    
    for (const file of chosen) {
        if (files.length >= MAX_FILES) {
            showFilesError("Не больше 10 файлов");
            break;
        }

        const problem = checkFile(file);

        if (problem) {
            showFilesError(file.name + ": " + problem);
            continue;
        }

        uploading++;

        try {
            const saved = await uploadAttachment(file);

            files.push({...saved, isNew: true});
            isDirty = true;
            renderFiles();
        } catch (error) {
            if (error.status === 401) {
                logout();
                return;
            }

            showFieldError(file.name + ": не удалось загрузить")
        }

        uploading--;
        updateSaveButton();
    }
}

async function deleteAttachment(file) {
    try {
        await apiRequest("DELETE", "/attachments/" + file.id);
    } catch (error) {
        console.error("удаление прикрепленного файла");
    }
}

async function removeFile(file) {
    files = files.filter((item) => item.id !== file.id);
    isDirty = true;

    showFilesError("");

    renderFiles();
    if (file.isNew) {
        await deleteAttachment(file);
    }
}

async function loadModules() {
    try {
        return await apiRequest("GET", "/projects/" + project.id + "/modules");
    } catch (error) {
        showToast("Не удалось загрузить модули", "error");
        return [];
    }
}

async function deleteNewFiles() {
    for (const file of files) {
        if (file.isNew) {
            await deleteAttachment(file);
        }
    }
}

function leave() {
    if (isDirty) {
        cancelDialog.showModal();
    } else {
        window.location.href = getBackUrl();
    }
}

function getPayload() {
    return {
        title: titleInput.value.trim(),
        description: descriptionInput.value.trim(),
        reproduction_steps: stepsInput.value.trim(),
        module_id: moduleSelect.value || null,
        priority: prioritySelect.value,
        attachment_ids: files.map((file) => file.id)
    }
}

async function loadCreate() {
    project = app.project;

    if (!project || project.current_user_role !== "TESTER") {
        showMessage("Создание недоступно", 
            "Создавать тикеты может только тестировщик ПО. Выберите в шапке ПО, где вы тестировщик.");
        return;
    }

    fillSelects(await loadModules(), "", "MEDIUM");
    infoProject.textContent = project.name;
    content.hidden = false;
    titleInput.focus();
}

async function loadEdit() {
    try {
        ticket = await apiRequest("GET", "/tickets/" + ticketId);
    } catch (error) {
        if (error.status === 401) {
            logout();
        } else if (error.status === 404) {
            showMessage("Тикет не найден", "Проверьте ссылку или откройте тикет из списка");
        } else if (error.status === 403) {
            showMessage("Нет доступа", "Проверьте ссылку или откройте тикет из списка");
        } else {
            showMessage("Не удалось хагрузить тикет", "Проверьте связь и обновите страницу");
        }

        return;
    }

    project = app.projects.find((item) => item.id === ticket.project_id);

    const canEdit = project.current_user_role === "TESTER" 
        && ticket.author_id === app.user.id 
        && ticket.status === "NEW";
    
    if (!canEdit) {
        showMessage("Изменение недоступно", 
            "Изменить тикет может только его автор, пока тикет «Новый». Уточнение можно написать комментарием на карточке.");
        return;
    }

    const name = "BUG-" + ticket.number;

    document.title = "Изменение" + name + " - Трекер багов";
    pageTitle.textContent = "Изменение тикета";
    breadcrumbs.textContent = "Список багов / " + name + " / изменение";
    backText.textContent = "Назад к карточке";
    formTitle.textContent = name + " . " + ticket.title;
    titleInput.value = ticket.title;
    titleHint.textContent = getTitleCounter();
    descriptionInput.value = ticket.description;
    stepsInput.value = ticket.reproduction_steps;
    moduleHint.hidden = false;
    statusAfter.textContent = "Новый (не меняется)";
    saveButton.textContent = "Сохранить изменения";
    infoStatusLabel.textContent = "Cтатус:";
    infoProject.textContent = project.name;
    infoRole.textContent = "Тестировщик, автор"

    files = ticket.attachments.map((file) => ({...file, isNew: false}));

    renderFiles();

    fillSelects(await loadModules(), ticket.module_id, ticket.priority);
    content.hidden = false;

}

titleInput.addEventListener("input", () => {
    showFieldError(titleField, titleHint, "", getTitleCounter());
});

descriptionInput.addEventListener("input", () => {
    showFieldError(descriptionField, descriptionHint, "", "");
});

stepsInput.addEventListener("input", () => {
    showFieldError(stepsField, stepsHint, "", "");
});

fileInput.addEventListener("change", () => {
    const chosen = Array.from(fileInput.files);

    fileInput.value = "";
    addFiles(chosen);
});

dropzone.addEventListener("dragover", (ev) => {
    ev.preventDefault();
    dropzone.classList.add("dropzone-zctive");
});

dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("dropzone-zctive");
});

dropzone.addEventListener("drop", (ev) => {
    ev.preventDefault();
    dropzone.classList.remove("dropzone-zctive");

    if (fileInput.disabled) {
        showFilesError("Не больше 10 файлов");
        return;
    }

    addFiles(Array.from(ev.dataTransfer.files));
});

backButton.addEventListener("click", (ev) => {
    ev.preventDefault();
    leave();
});

cancelButton.addEventListener("click", (ev) => {
    ev.preventDefault();
    leave();
});

stayButton.addEventListener("click", (ev) => {
    ev.preventDefault();
    cancelButton.close();
});

leaveButton.addEventListener("click", async () => {
    leaveButton.disabled = true;
    await deleteNewFiles();
    window.location.href = getBackUrl();
});

ticketForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    
    if (uploading > 0 || !validateForm()) {
        return;
    }

    saveButton.disabled = true;

    try {
        if (ticket) {
            await apiRequest("PUT", "/tickets/" + ticket.id, getPayload());

            sessionStorage.setItem("toast", "Изменения сохранены");
            window.location.href = "ticket.html?id=" + ticket.id;
        } else {
            const created = await apiRequest("POST", "/tickets/", 
                { project_id: project.id, ...getPayload()}
            );

            sessionStorage.setItem("toast", "Тикет BUG-" + created.number + " создан");
            window.location.href = "ticket.html?id=" + created.id;
        }
    } catch(error) {
        saveButton.disabled = false;

        if(error.status === 400) {
            showServerErrors(error.data);
        } else if (error.status === 409 && ticket) {
            await deleteNewFiles();
            sessionStorage.setItem("commentDraft", descriptionInput.value.trim());
            window.location.href = "ticket.html?id=" + ticket.id;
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

    backButton.href = getBackUrl();

    if (ticketId) {
        await loadEdit();
    } else {
        await loadCreate();        
    }
}

start();