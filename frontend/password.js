const passwordForm = document.getElementById("password-form");
const passwordField = document.getElementById("password-field");
const passwordInput = document.getElementById("password");
const repeatField = document.getElementById("repeat-field");
const repeatInput = document.getElementById("repeat");
const repeatHint = document.getElementById("repeat-hint");
const saveButton = document.getElementById("save-btn");
const passwordError = document.getElementById("password-error");
const accountEmail = document.getElementById("account-email");
const roleRow = document.getElementById("role-row");
const roleLabel = document.getElementById("role-label");
const roleValue = document.getElementById("role-value");

const roleNames = {
    LEAD: "Тимлид",
    DEVELOPER: "Разработчик",
    TESTER: "Тестировщик"
};

const user = JSON.parse(localStorage.getItem("user"));

function updateButton() {
    saveButton.disabled = passwordInput.value === "" || repeatInput.value === "";
}

function validatePassword() {
    const isValid = passwordInput.value.length >= 8;
    passwordField.classList.toggle("field-error", !isValid);
    return isValid;
}

function validateRepeat() {
    const isValid = repeatInput.value === passwordInput.value;
    repeatField.classList.toggle("field-error", !isValid);
    repeatHint.hidden = isValid;
    return isValid;
}

async function loadAccount() {
    accountEmail.textContent = user.email;

    try {
        const projects = await apiRequest("GET", "/projects/my");

        if (projects.length > 0) {
            roleLabel.textContent = "Роль в ПО «" + projects[0].name + "»:";
            roleValue.textContent = roleNames[projects[0].current_user_role];
            roleRow.hidden = false;
        }
    } catch (error){
        if (error.status === 401) {
            window.location.href = "login.html";
        }
    }
}

passwordInput.addEventListener("input", () => {
    passwordField.classList.remove("field-error");
    updateButton();
});

repeatInput.addEventListener("input", () => {
    repeatField.classList.remove("field-error");
    repeatHint.hidden = true;
    updateButton();
});

passwordInput.addEventListener("blur", validatePassword);
repeatInput.addEventListener("blur", validateRepeat);

passwordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    passwordError.hidden = true;

    const isPasswordValid = validatePassword();
    const isRepeatValid = validateRepeat();

    if (!isPasswordValid || !isRepeatValid){
        return;
    }

    saveButton.disabled = true;

    try {
        await apiRequest("POST", "/auth/change-password", {
            new_password: passwordInput.value
        });

        user.must_change_password = false;
        localStorage.setItem("user", JSON.stringify(user));
        sessionStorage.setItem("toast", "Пароль изменен");
        window.location.href = "bugs.html";

    } catch (error) {
        if (error.status === 401) {
            window.location.href = "login.html";
            return;
        }

        if (error.status === 400) {
            passwordError.textContent = "Пароль должен отличаться от временного";
        } else {
            passwordError.textContent = "Сервер недоступен, попробуйте позже"
        }

        passwordError.hidden = false;
        saveButton.disabled = false;

    }

});

if (user) {
    loadAccount();
} else {
    window.location.href = "login.html";
}

