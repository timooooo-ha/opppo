const statusNames = {
    NEW: "Новый",
    ASSIGNED: "Назначен",
    IN_PROGRESS: "В работе",
    IN_REVIEW: "На проверке",
    RETURNED: "Возвращен",
    CLOSED: "Закрыт",
    REJECTED: "Отклонён"
};

const priorityNames = {
    LOW: "Низкий",
    MEDIUM: "Средний",
    HIGH: "Высокий",
    CRITICAL: "Критический"
};

const roleNames = {
    LEAD: "Тимлид",
    DEVELOPER: "Разработчик",
    TESTER: "Тестировщик"
};

const rejectReasonNames = {
    DUPLICATE: "Дубликат",
    NOT_A_BUG: "Не баг",
    CANNOT_REPRODUSE: "Не воспроизводится",
    OTHER: "Другое"
};

const headerHtml = `
   <header class="topbar">
        <a href="bugs.html" class="logo">
            <span class="logo-mark"><span class="icon icon-alert">

            </span></span>Трекер багов
        </a>
        <div class="project-picker" id="project-picker">
            <button class="project-switch" type="button" id="project-switch">
                <span class="project-switch-label">ПО:</span>
                <span id="project-name"></span>
                    <span class="icon icon-chevron-down"></span>

            </button>
            <div class="project-menu" id="project-menu" hidden="hidden"></div>
        </div>
        <a href="notifications.html" class="bell" id="bell">
            <span class="icon icon-bell"></span>
                <span class="bell-count" id="bell-count" hidden="hidden"></span>
        </a>

        <div class="user">
            <span class="avatar" id="user-avatar"></span>
                <div>
                    <p class="user-name" id="user-name"></p>
                        <p class="user-role" id="user-role"></p>
                </div>
        </div>
         <button class="btn btn-secondary" type="button" id="logout-btn">Выйти</button>
    </header>

    <nav class="navbar">
        <span id="nav-role"></span>
            <span class="navbar-divider"></span>
                <a href="bugs.html" class="navbar-link" data-page="bugs">Список багов</a>
                <a href="projects.html" class="navbar-link" data-page="projects">ПО и модули</a>
                <a href="notifications.html" class="navbar-link" data-page="notifications">Уведомления</a>
            <a href="password.html" class="navbar-aside">Сменить пароль</a>
    </nav>
`;


function getParam(name) {
    return new URLSearchParams(window.location.search).get(name);
}

function pad(number) {
    return String(number).padStart(2, "0");
}

function formatDate(iso) {
    const date = new Date(iso);
    const day = pad(date.getDate()) + "." + pad(date.getMonth() + 1) + "." + date.getFullYear();

    const time = pad(date.getHours()) + ":" + pad(date.getMinutes());

    return day + " " + time;
}

function getInitials(fullName) {
    return fullName
        .split(" ")
        .filter((word) => word !== "")
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("");
}

function getToasts() {
    let toasts = document.getElementById("toasts");

    if (!toasts) {
        toasts = document.createElement("div");
        toasts.className = "toasts";
        toasts.id = "toasts";
        document.body.append(toasts);
    }

    return toasts;
}

function showToast(text, type) {
    const toast = document.createElement("div");
    const icon = document.createElement("span");

    toast.className = "toast toast-" + type;
    icon.className = type === "success" ? "icon icon-check" : "icon icon-alert";
    toast.append(icon, text);
    getToasts().append(toast);

    setTimeout(() => {
        toast.remove();
    }, 5000);
}

function showSavedToast() {
    const text = sessionStorage.getItem("toast");

    if (text) {
        showToast(text, "success");
        sessionStorage.removeItem("toast");
    }
}

function logOut() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("projectId");
    sessionStorage.clear();
    window.location.href = "login.html";
}

function handleError(error) {
    if (error.status === 401) {
        logOut();
    } else if (error.status === 403) {
        showToast("Недостаточно прав", "error");
    } else if (error.status === 404) {
        showToast("Не найдено или нет доступа", "error");
    } else if (error.status === 409) {
        showToast("Данные уже изменил другой пользователь", "error");
    } else {
        showToast("Не удалось сохранить, попробуйте ещё раз", "error");
    }
}

function renderProjectMenu (projects, project) {
    const picker = document.getElementById("project-picker");
    const switchButton = document.getElementById("project-switch");
    const menu = document.getElementById("project-menu");

    projects.forEach((item) => {
        const option = document.createElement("button");

        option.type = "button";
        option.className = "project-menu-item";
        option.textContent = item.name;

        if (project && item.id === project.id) {
            option.classList.add("project-menu-item-active");
        }

        option.addEventListener("click", () => {
            localStorage.setItem("projectId", item.id);
            window.location.reload();
        });

        menu.append(option);
    });

    switchButton.disabled = projects.length === 0;

    switchButton.addEventListener("click", () => {
        menu.hidden = !menu.hidden;
    });

    document.addEventListener("click", (event) => {
        if (!picker.contains(event.target)) {
            menu.hidden = true;
        }
    });
}

function renderHeader(user, projects, project, active) {
    const container = document.getElementById("app-header");
    const role = project ? roleNames[project.current_user_role] : "Нет ПО";
    container.innerHTML = headerHtml;
    document.getElementById("project-name").textContent = project ? project.name : "Нет";
    document.getElementById("user-avatar").textContent = getInitials(user.full_name);
    document.getElementById("user-name").textContent = user.full_name;
    document.getElementById("user-role").textContent = role;
    document.getElementById("nav-role").textContent = role;

    const activeLink = container.querySelector(`[data-page="${active}"]`);

    if (activeLink) {
        activeLink.classList.add("navbar-link-active");
    }

    if (active === "notifications") {
        document.getElementById("bell").classList.add("bell-active");
    }

    renderProjectMenu(projects, project);
    document.getElementById("logout-btn").addEventListener("click", logOut);
}

async function updateNotifications() {
    const bellCount = document.getElementById("bell-count");

    try {
        const notifications = await apiRequest("GET", "/notifications");
        const unread = notifications.filter((item) => !item.is_read).length;

        bellCount.textContent = unread;
        bellCount.hidden = unread === 0;
    } catch (error) {
        bellCount.hidden = true;
    }
}

async function initPage(active) {
    const token = localStorage.getItem("token");
    const user = JSON.parse(localStorage.getItem("user"));

    if (!token||!user) {
        window.location.href = "login.html";
        return null;
    }

    if (user.must_change_password) {
        window.location.href = "password.html";
        return null;
    }

    let projects = [];

    try {
        projects = await apiRequest("GET", "/projects/my");
    } catch (error) {
        if (error.status === 401) {
            logOut();
            return null;
        }

        showToast("Не удалось загрузить список ПО", "error");
    }

    const savedId = localStorage.getItem("projectId");
    const project = projects.find((item) => item.id === savedId) || projects[0] || null;

    if (project) {
        localStorage.setItem("projectId", project.id);
    } else {
        localStorage.removeItem("projectId");
    }

    renderHeader(user, projects, project, active);
    showSavedToast();
    updateNotifications();
    setInterval(updateNotifications, 60000);

    return {
        user: user,
        projects: projects,
        project: project,
        role: project ? project.current_user_role : null
    };

}
