const projectCount = document.getElementById("project-count");
const projectMessage = document.getElementById("project-message");
const projectEmpty = document.getElementById("project-empty");
const projectGrid = document.getElementById("project-grid");
const projectCard = document.getElementById("project-card");

const demo = [
    {
        id: "1",
        name: "Портал",
        description: "что нить",
        repository_url: "https://gitlab.com/team/portal",
        current_user_role: "LEAD"
    },
    {
        id: "2",
        name: "Мобильное приложение",
        description: "ещеченить",
        repository_url: "https://gitlab.com/team3/mobile",
        current_user_role: "DEVELOPER"
    }
];

const projectRoleNames = {
    LEAD: "Тимлид",
    DEVELOPER: "Разработчик",
    TESTER: "Тестировщик"
}

function renderProject(project) {
    const card = projectCard.content.cloneNode(true);
    const role = projectRoleNames[project.current_user_role];

    card.querySelector(".project-card-name").textContent = project.name;
    card.querySelector(".project-card-role").textContent = 
    "Ваша роль: " + (role || project.current_user_role);
    card.querySelector(".project-card-repo").textContent = 
    "Репозиторий: " + project.repository_url;
    card.querySelector(".project-card-description").textContent = 
    project.description || "пока нет описания";
    card.querySelector(".project-card-open").href =
    "project.html?id=" + encodeURIComponent(project.id);

    projectGrid.append(card)
}

function renderProject(items) {
    if (!Array.isArray(items)) {
        throw new Error("Ожидался массив по");
    }

    projectGrid.replaceChildren();
    projectMessage.hidden = false;
    projectCount.textContent = "ПО: " + demo.length;
    projectEmpty.hidden = items.length !== 0;

    items.forEach(renderProject);
}

renderProjects(demo);
