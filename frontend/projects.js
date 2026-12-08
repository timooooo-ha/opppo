const projectCount = document.getElementById("project-count");
const projectMessage = document.getElementById("project-message");
const projectEmpty = document.getElementById("project-empty");
const projectGrid = document.getElementById("project-grid");
const projectCard = document.getElementById("project-card");

async function start() {
    try {
        const app = await initPage("projects");
        if (!app) {
            return;
        }
        renderProjects(app.projects);
    }
    catch (error) {
        console.error(error);
        projectMessage.textContent = "Не удалось открыть список ПО";
        projectEmpty.hidden = true;
        projectMessage.hidden = false;
    }
}

start()

function renderProject(project) {
    const card = projectCard.content.cloneNode(true);
    const role = roleNames[project.current_user_role];

    card.querySelector(".project-card-name").textContent = project.name;
    card.querySelector(".project-card-role").textContent = 
    "Ваша роль: " + (role || project.current_user_role);
    card.querySelector(".project-card-repo").textContent = 
    "Репозиторий: " + project.repository_url;
    card.querySelector(".project-card-description").textContent = 
    project.description || "пока нет описания";
    card.querySelector(".project-card-open").href =
    "project.html?id=" + encodeURIComponent(project.id);

    projectGrid.append(card);
}

function renderProjects(items) {
    if (!Array.isArray(items)) {
        throw new Error("Ожидался массив по");
    }

    projectGrid.replaceChildren();
    projectMessage.hidden = true;
    projectCount.textContent = "ПО: " + items.length;
    projectEmpty.hidden = items.length !== 0;

    items.forEach(renderProject);
}

async function start() {
    const app = await initPage("projects");

    if (!app) {
        return;
    }

    renderProjects(app.projects);
}

start();
