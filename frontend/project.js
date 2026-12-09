const crumbs = document.getElementById("crumbs");
const title = document.getElementById("title");
const subtitle = document.getElementById("subtitle");
const message = document.getElementById("message");
const content = document.getElementById("content");
const searchInput = document.getElementById("search");
const membersCount = document.getElementById("members-count");
const addModule = document.getElementById("add-module");
const addMember = document.getElementById("add-member");
const memberList = document.getElementById("member-list");
const moduleList = document.getElementById("module-list");
const moduleEmpty = document.getElementById("module-empty");
const memberCard = document.getElementById("member-card");
const moduleItem = document.getElementById("module-item");

// диалог

const resetDialog = document.getElementById("reset-dialog");
const resetText = document.getElementById("reset-text");
const resetConfirm = document.getElementById("reset-confirm");
const passwordDialog = document.getElementById("password-dialog");
const tempPassword = document.getElementById("temp-password");
const copyBtn = document.getElementById("copy-btn");

const projectId = getParam("id");
let selectedMember = null;

async function start() {
    const app = await initPage("projects");
    if (!app) {
        return;
    }

    const project = app.projects.find((item) => item.id === projectId);
    if (!project) {
        title.textContent = "ПО не найдено";
        message.textContent = "ПО не найдено или вы не участник данного ПО";
        message.hidden = false;
        return;
    }

    const isLead = projectId.current_user_role === "LEAD";
    crumbs.textContent = "Рабочая область / ПО и модули / Портал" + project.name;
    title.textContent = "Репозиторий" + project.repository_url + "/ Ваша роль" + roleNames[project.current_user_role];

    addModule.hidden = !isLead;
    addMember.hidden = !isLead;
    addMember.href = "скоробудет" + encodeURIComponent(projectId);
    addModule.href = "скоробудет" + encodeURIComponent(projectId);

    content.hidden = false
}

start()