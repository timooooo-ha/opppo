const memberForm = document.getElementById("member-form");
const formContent = document.getElementById("form-content");
const backLink = document.getElementById("back-link");
const crumbs = document.getElementById("crumbs");
const emailField = document.getElementById("email-field");
const emailInput = document.getElementById("email");
const emailHint = document.getElementById("email-hint");
const roleSelect = document.getElementById("role");
const nameField = document.getElementById("name-field");
const nameInput = document.getElementById("full-name");
const nameHint = document.getElementById("name-hint");
const plateText = document.getElementById("plate-text");
const addBtn = document.getElementById("add-btn");
const cancelBtn = document.getElementById("cancel-btn");
const cancelDialog = document.getElementById("cancel-dialog");
const sideTitle = document.getElementById("side-title");
const countAll = document.getElementById("count-all");
const countDev = document.getElementById("count-dev");
const countTest = document.getElementById("count-testers");
const cancelConfirm = document.getElementById("cancel-confirm");

const projectId = getParam("project")
const projectPage = "project.html?id=" + encodeURIComponent(projectId || "");
const nameHintText = nameHint.textContent.trim();

let project = null;
let members = [];
let nameRequired = false;
let isSaving = false;

function setEmailHint(text, isError) {
    emailHint.textContent = text;
    emailField.classList.toggle("field-error", isError);
}

function emailIsMember() {
    const email = emailInput.value.trim().toLowerCase();
    return members.some((member) => member.email.toLowerCase() === email);
}

function updateForm() {
    if (!project) return;
    const email = emailInput.value.trim();
    const validEmail = email !== "" && emailInput.checkValidity();
    const alreadyMember = validEmail && emailIsMember();
    const fullName = nameInput.value.trim();
    const nameOk = fullName.length <= 150 && (!nameRequired || fullName !== "");

    addBtn.disabled = isSaving || !validEmail || alreadyMember || !nameOk;
    nameField.hidden = !validEmail || alreadyMember;
    const role = roleNames[roleSelect.value];
    plateText.textContent = "Роль '" + role + "' в ПО '" + project.name +
    "'. Для нового пользователя покажем временный пароль";
}

function checkEmail() {
    const email = emailInput.value.trim();
    if (email === "") {
        setEmailHint("Введите email", false);
    }
    else if (!emailInput.checkValidity()) {
        setEmailHint("Введите корректный email", true);
    }
    else if (emailIsMember()) {
        setEmailHint("Этот пользователь уже в ПО", true);
    }
    else {
        setEmailHint("Если пользователя еще нет в системе, укажиет ФИО", false);
    }

    updateForm();
}

emailInput.addEventListener("input", () => {
    nameRequired = false;
    nameField.classList.remove("field-error");
    nameHint.textContent = nameHintText;
    checkEmail()
})

roleSelect.addEventListener("change", updateForm);
nameInput.addEventListener("input", () => {
    nameField.classList.remove("field-error");
    nameHint.textContent = nameHintText;
    updateForm()
})

function leave() {
    if (isSaving) return;
    const changed = emailInput.value !== "" || nameInput.value !== "" ||
    roleSelect.value !== "DEVELOPER";

    if (changed) {
        cancelDialog.showModal();
    } else {
        window.location.href = projectPage;
    }
}

cancelBtn.addEventListener("click", leave);

backLink.addEventListener("click", (event) => {
    event.preventDefault();
    leave()
})

memberForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    updateForm();
    if (addBtn.disabled || !project || isSaving) {
        return;
    }

    isSaving = true;
    cancelBtn.disabled = true;
    updateForm();
    const body = {
        email: emailInput.value.trim(),
        role: roleSelect.value
    };

    if (nameInput.value.trim() !== "") {
        body.full_name = nameInput.value.trim();
    }

    try {
        const path = "/projects/" + projectId + "/members";
        const member = await apiRequest("POST", path, body);
        if (member.temporary_password) {
            sessionStorage.setItem("newMemberPassword:" + projectId,
                JSON.stringify({
                    name: member.full_name, password: member.temporary_password
                })
            );
        }
        sessionStorage.setItem("toast", "Участник добавлен");
        window.location.href = projectPage;
    } catch (error) {
        handleMemberError(error);
    } finally {
        isSaving = false;
        cancelBtn.disabled = false;
        updateForm();
    }
})

function handleMemberError(error) {
    const errors = error.data || {};
    if (error.status === 409 && errors.email) {
        setEmailHint("Этот пользователь уже в ПО", true);
        emailInput.focus();
    }
    else if (error.status === 400 && errors.full_name) {
        nameRequired = true;
        nameField.hidden = false;
        nameField.classList.add("field-error");
        nameHint.textContent = "Укажите ФИО нового пользователя (до 150 символов)";
        nameInput.focus();
    }
    else if (error.status === 400 && errors.email) {
        setEmailHint("Введите корректный email", true);
        emailInput.focus();
    }
    else if (error.status === 400 && errors.role) {
        showToast("Выберите разработчика или тестировщика", "error");
    }
    else {
        handleError(error);
    }
}

async function start() {
    const app = await initPage("projects");
    if (!app) {
        return;
    }

    project = app.projects.find((item) => item.id === projectId);
    if (!project || project.current_user_role !== "LEAD") {
        window.location.href = project ? projectPage : "projects.html";
        return;
    }

    backLink.href = projectPage;
    cancelConfirm.href = projectPage;
    crumbs.textContent = "ПО и модули / " + project.name + " / Новый участник";
    sideTitle.textContent = "ПО '" + project.name + "'";
    try {
        members = await apiRequest("GET", "/projects/" + projectId + "/members");
        countAll.textContent = members.length;
        countDev.textContent = members.filter((m) => m.role === "DEVELOPER").length;
        countTest.textContent = members.filter((m) => m.role === "TESTER").length; 
    } catch (error) {
        handleError(error)
    }
    formContent.hidden = false;
    checkEmail();
}

start()