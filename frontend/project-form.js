const projectForm = document.getElementById("project-form");
const nameInput = document.getElementById("name");
const descriptionInput = document.getElementById("description");
const repoInput = document.getElementById("repo");
const nameField = document.getElementById("name-field");
const nameHint = document.getElementById("name-hint");
const repoField = document.getElementById("repo-field");
const repoHint = document.getElementById("repo-hint");

const saveButton = document.getElementById("save-btn");
const cancelButton = document.getElementById("cancel-btn");
const formError = document.getElementById("form-error");
const cancelDialog = document.getElementById("cancel-dialog");
const formBackLink = document.querySelector(".back-link");

const origNameHint = nameHint.textContent.trim();
const origRepoHint = repoHint.textContent.trim();

function showFieldError(field, hint, message) {
    field.classList.add('field-error');
    hint.textContent = message;
};

function hideFieldError(field, hint, originalText) {
    field.classList.remove("field-error");
    hint.textContent = originalText;
}

function validateProject() {
    hideFieldError(nameField, nameHint, origNameHint);
    hideFieldError(repoField, repoHint, origRepoHint);

    const name = nameInput.value.trim();
    let isValid = true;

    if (name === "") {
        showFieldError(nameField, nameHint, "Нужно заполнить поле");
        isValid = false;
    } 
    else if (name.length > 100) {
        showFieldError(nameField, nameHint, "Не более 100 символов");
        isValid = false;
    }

    const repo = repoInput.value.trim();

    if (repo === "") {
        showFieldError(repoField, repoHint, "Нужно заполнить поле");
        isValid = false;
    } 
    else if (repo.length > 500) {
        showFieldError(repoField, repoHint, "Не более 500 символов");
        isValid = false;
    }
    else if (!repoInput.checkValidity()) {
        showFieldError(repoField, repoHint, "Введите корректную ссылку");
        isValid = false;
    }

    return isValid;
}

function focusInvalidField() {
    const field = projectForm.querySelector(".field-error .field-input");

    if (field) {
        field.focus();
    }
}

function hasProjectData() {
    return nameInput.value !== "" || descriptionInput.value !== "" ||
    repoInput.value !== "";
}

let isSavingProject = false;

function leaveProjectForm() {
    if (isSavingProject) {
        return;
    }

    if (hasProjectData()) {
        cancelDialog.showModal();
    }
    else {
        window.location.href = "project.html?id" + encodeURIComponent(project.id);
    }
}

function setSavingProject(saving) {
    isSavingProject = saving;
    saveButton.disabled = saving;
    cancelButton.disabled = saving;
    saveButton.textContent = saving ? "Сохранение" : "Сохранить";
}

function getProjectPayload() {
    return {
        name: nameInput.value.trim(),
        description: descriptionInput.value.trim() || null,
        repository_url: repoInput.value.trim()
    };
}

function handleProjectError(error) {
    if (error.status === 409) {
        showFieldError(nameField, nameHint, "ПО с таким названием уже зарегистрированно");
        focusInvalidField();
    }
    else if (error.status === 400) {
        const errors = error.data || {};
        if (errors.name) {
            showFieldError(nameField, nameHint, "Проверьте название ПО");
        }
        if (errors.repository_url) {
            showFieldError(repoField, repoHint, "Введите корректную ссылку");
        }
        if (!errors.repository_url && !errors.name) {
            formError.textContent = "Проверьте введенные данные";
            formError.hidden = false;
        }
        focusInvalidField();
    } else {
        handleError(error);
    }
}

nameInput.addEventListener("input", () => {
    hideFieldError(nameField, nameHint, origNameHint);
})

repoInput.addEventListener("input", () => {
    hideFieldError(repoField, repoHint, origRepoHint);
})

cancelButton.addEventListener("click", leaveProjectForm);

formBackLink.addEventListener("click", (event) => {
    event.preventDefault();
    leaveProjectForm();
})

projectForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSavingProject || saveButton.disabled) {
        return;
    }

    formError.hidden = true;
    if (!validateProject()) {
        focusInvalidField();
        return;
    }

    setSavingProject(true);
    try {
        const project = await apiRequest("POST", "/projects", getProjectPayload());
        localStorage.setItem("projectId", project.id);
        sessionStorage.setItem("toast", "ПО '" + project.name + "' зарегистрировано");
        window.location.href = "projects.html";
    } catch (error) {
        handleProjectError(error);
    } finally {
        setSavingProject(false);
    }
});

async function start() {
    saveButton.disabled = true;

    try {
        const app = await initPage("projects");
        if (!app) {
            return;
        }
        saveButton.disabled = false;
    }
    catch (error) {
        console.log(error);
        formError.textContent = "Не удалось открыть форму";
        formError.hidden = false;
    }
}

start()