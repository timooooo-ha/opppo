const moduleForm = document.getElementById("module-form");
const formContent = document.getElementById("form-content");
const backLink = document.getElementById("back-link");
const crumbs = document.getElementById("crumbs");
const nameField = document.getElementById("name-field");
const nameInput = document.getElementById("name");
const nameHint = document.getElementById("name-hint");
const descriptionInput = document.getElementById("description");
const saveBtn = document.getElementById("save-btn");
const cancelBtn = document.getElementById("cancel-btn");
const cancelConfirm = document.getElementById("cancel-confirm");
const sideTitle = document.getElementById("side-title");
const moduleNow = document.getElementById("modules-now");
const cancelDialog = document.getElementById("cancel-dialog")

const nameHintText = nameHint.textContent.trim();
const projectId = getParam("project");
const projectPage = "project.html?id=" + encodeURIComponent(projectId || "")
let isSaving = false; 

function showNameError(text) {
    nameField.classList.add("field-error");
    nameHint.textContent = text;
    nameInput.focus();
}

nameInput.addEventListener("input", () => {
    nameField.classList.remove("field-error");
    nameHint.textContent = nameHintText;
})

function leave() {
    if (isSaving) return;
    if (nameInput.value !== "" || descriptionInput.value !== "") {
        cancelDialog.showModal();
    }
    else {
        window.location.href = projectPage;
    }
}

cancelButton.addEventListener("click", leave);
backLink.addEventListener("click", (event) => {
    event.preventDefault();
    leave();
})

moduleForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSaving || saveButton.disabled) return;
    const name = nameInput.value.trim();
    if (name === "" || name.length > 100) {
        showNameError(name === "" ? "Заполните поле" : "Не более 100 символов");
        return;
    }

    isSaving = true;
    saveBtn.disabled = true;
    cancelBtn.disabled = true;
    try {
        const module = await apiRequest("POST", "/projects/" + projectId + "/modules", {
            name: name,
            description: descriptionInput.value.trim() || null
        });
        sessionStorage.setItem("toast", "Модуль '" + module.name + "' добавлен");
        window.location.href = projectPage;
    } catch (error) {
        if (error.status === 409) {
            showNameError("Модуль с таким названием уже есть");
        }
        else if (error.status === 400 && error.data && error.data.name) {
            showNameError("Проверьте название модуля");
        }
        else {
            handleError(error);
        }
    } finally {
        isSaving = false;
        saveBtn.disabled = false;
        cancelBtn.disabled = false;
    }
})

async function start() {
    const app = await initPage("projects");

    if (!app) {
        return;
    }

    const project = app.projects.find((item) => item.id === projectId);
    if (!project || project.current_user_role !== "LEAD") {
        window.location.href = project ? projectPage : "projects.html";
        return;
    }

    backLink.href = projectPage;
    cancelConfirm.href = projectPage;
    crumbs.textContent = "ПО и модули / " + project.name + " / Новый участник";
    sideTitle.textContent = "ПО '" + project.name + "'";
    formContent.hidden = false;
    saveButton.disabled = false;
    try {
        const modules = await apiRequest("GET", "/projects/" + projectId + "/modules");
        moduleNow.textContent = modules.map((item) => item.name).join(", ") || "пока нет";
    }
    catch (error) {
        handleError(error);
    }
}

start()