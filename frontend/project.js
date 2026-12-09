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
const passwordTitle = document.getElementById("password-title");
const tempPassword = document.getElementById("temp-password");
const copyBtn = document.getElementById("copy-btn");

const projectId = getParam("id");
let selectedMember = null;

function renderMember(member, isLead, userId) {
    const card = memberCard.content.cloneNode(true);
    const section = card.querySelector(".member-card");
    const resetButton = card.querySelector(".member-reset");
    section.dataset.search = (member.full_name + " " + member.email).toLowerCase();
    card.querySelector(".avatar").textContent = getInitials(member.full_name);
    card.querySelector(".member-name").textContent = member.full_name;
    card.querySelector(".member-email").textContent = member.email;
    card.querySelector(".member-role").textContent = roleNames[member.role];

    if (member.role !== "LEAD" && isLead && member.user_id !== userId) {
        resetButton.hidden = false;
        resetButton.addEventListener("click", () => {
            if (resetConfirm.disabled) return;
            selectedMember = member;
            resetText.textContent = member.full_name + "получит новый временный пароль. Старый перестанет работать."
            resetDialog.showModal();
        });
    }
    memberList.append(card);
}

function renderModule(module) {
    const item = moduleItem.content.cloneNode(true);
    item.querySelector(".module-name").textContent = module.name;
    item.querySelector(".module-description").textContent = module.description || "";
    moduleList.append(item);
}

searchInput.addEventListener("input", () => {
    const query = searchInput.value.trim().toLowerCase();
    memberList.querySelectorAll(".member-card").forEach((card) => {
        card.hidden = !card.dataset.search.includes(query);
    })
})

function showPassword(name, password) {
    passwordTitle.textContent = "Временный пароль: " + name;
    tempPassword.textContent = password;
    copyBtn.textContent = "Скопировать";
    passwordDialog.showModal();
}

async function copyPassword() {
    try {
        await navigator.clipboard.writeText(tempPassword.textContent);
        copyBtn.textContent = "Скопировано";
    } catch (error) {
        showToast("Не удалось скопировать. скопируйте вручную", "error");
    }
}

copyBtn.addEventListener("click", copyPassword);
passwordDialog.addEventListener("close", () => {
    tempPassword.textContent = "";
    passwordTitle.textContent = "";
})

resetConfirm.addEventListener("click", async () => {
    if (!selectedMember || resetConfirm.disabled) return;
    const member = selectedMember;
    resetConfirm.disabled = true;

    try {
        const path = "/projects/" + projectId + "/members/" + member.id + "/reset-password";
        const result = await apiRequest("POST", path);
        resetDialog.close();
        showPassword(member.full_name, result.temporary_password);
    } catch (error) {
        resetDialog.close();
        handleError(error);
    } finally {
        resetConfirm.disabled = false;
        selectedMember = null
    }
})

function showSavedPassword(isLead) {
    const key = "newMemberPassword" + projectId;
    const raw = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    if (!raw || !isLead) return;

    const saved = JSON.parse(raw);
    showPassword(saved.name, saved.password);
}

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

    const isLead = project.current_user_role === "LEAD";
    crumbs.textContent = "Рабочая область / ПО и модули / " + project.name;
    title.textContent = "ПО '" + project.name + "'";
    subtitle.textContent = "Репозиторий " + project.repository_url + " / Ваша роль " + roleNames[project.current_user_role];

    addModule.hidden = !isLead;
    addMember.hidden = !isLead;
    addMember.href = "member-form.html?project=" + encodeURIComponent(projectId);
    addModule.href = "module-form.html?project=" + encodeURIComponent(projectId);

    try {
        const path = "/projects/" + projectId;
        const members = await apiRequest("GET", path + "/members");
        const modules = await apiRequest("GET", path + "/modules");
        membersCount.textContent = "Участников: " + members.length;
        members.forEach((member) => renderMember(member, isLead, app.user.id));
        moduleEmpty.hidden = modules.length !== 0;
        modules.forEach(renderModule);
        content.hidden = false;
        showSavedPassword(isLead);``
    }
    catch (error) {
        message.textContent = "Не удалось загрузить данные ПО";
        message.hidden = false;
        handleError(error);
    }
    content.hidden = false
}

start()