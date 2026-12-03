const loginForm = document.getElementById("login-form");
const emailField = document.getElementById("email-field");
const emailInput = document.getElementById("email");
const emailHint = document.getElementById("email-hint");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("login-btn");
const loginError = document.getElementById("login-error");

function updateButton() {
    loginButton.disabled = emailInput.value === "" && passwordInput.value === "";
}

function showEmailError(message) {
    emailField.classList.add("field-error");
    emailHint.textContent = message;
    emailHint.hidden = false;
}

function hideEmailError() {
    emailField.classList.remove("field-error");

    emailHint.hidden = true;
}

function validateEmail() {
    if (emailInput.value.trim() === "") {
        showEmailError("Введите email");
        return false;
    }

    if (!emailInput.checkValidity()) {
        showEmailError("Неверный формат email");
        return false;
    }

    hideEmailError();
    return true;
}

emailInput.addEventListener("input", () => {
    hideEmailError();
    updateButton();
});

passwordInput.addEventListener("input", updateButton);

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.hidden = true;

    if (!validateEmail()){
        return;
    }

    loginButton.disabled = true;

    try {
        const data = await apiRequest("POST", "/auth/login", {
            email: emailInput.value.trim(),
            password: passwordInput.value
        });

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));

        if (data.user.must_change_password) {
            window.location.href = "password.html";
        } else {
            window.location.href = "bugs.html";
        }
    } catch (error) {
        if (error.status === 400 || error.status === 401){
            loginError.textContent = "Неверный email или пароль";
        } else {
            loginError.textContent = "Сервер недоступен, попробуйте позже";
        }

        loginError.hidden = false;
        passwordInput.value = "";
        updateButton();
    }
});