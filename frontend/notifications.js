const content = document.getElementById("content");
const unreadCount = document.getElementById("unread-count");
const readAllButton = document.getElementById("read-all-btn");
const list = document.getElementById("list");
const emptyBlock = document.getElementById("empty");
const pager = document.getElementById("pager");
const prevButton = document.getElementById("prev-btn");
const nextButton = document.getElementById("next-btn");
const pageInfo = document.getElementById("page-info");
const loadError = document.getElementById("load-error");
const retryButton = document.getElementById("retry-btn");
const notificationTemplate = document.getElementById("notification-template");

const PAGE_SIZE = 20;


let notifications = [];
let page = 1;

function getUnreadIds() {
    return notifications.filter((item) => !item.is_read).map((item) => item.id);
}

async function openNotification(item) {
    if (!item.is_read) {
        try {
            await apiRequest("POST", "/notifications/mark-read", {ids: [item.id]});
        } catch (error) {
            console.warn("Не удалось отметить прочитанным", error);
        }

        if (item.ticket_id) {
            window.location.href = "ticket.html?id=" + item.ticket_id;
        } else if (item.project_id) {
            localStorage.setItem("projectId", item.project_id);
            window.location.href = "bugs.html";
        }
    }
}

function renderNotification(item) {
    const node = notificationTemplate.content.cloneNode(true);
    const button = node.querySelector(".notification");

    button.classList.toggle("notification-unread", !item.is_read);
    node.querySelector(".notification-text").textContent = item.text;
    node.querySelector(".notification-meta").textContent = formatDate(item.created_at);
    button.addEventListener("click", () => openNotification(item));
    list.append(node);
}

function render() {
    const pages = Math.max(1, Math.ceil(notifications.length  / PAGE_SIZE));
    const unread = getUnreadIds().length;

    if (page > pages) {
        page = pages;
    }

    const first = (page - 1) * PAGE_SIZE;

    list.replaceChildren();
    notifications.slice(first, first + PAGE_SIZE).forEach(renderNotification);

    unreadCount.textContent = "Непрочитанных: " + unread;
    readAllButton.disabled = unread === 0;
    list.hidden = notifications.length === 0;
    emptyBlock.hidden = notifications.length > 0;
    pager.hidden = notifications.length === 0;
    pageInfo.textContent = page + " из " + pages;
    prevButton.disabled = page <= 1;
    nextButton.disabled = page >= pages;

}

async function loadNotifications() {
    loadError.hidden = true;

    try {
        notifications = await apiRequest("GET", "/notifications")
    } catch (error) {
        if (error.status === 401) {
            logout();
            return;
        }

        content.hidden = true;
        loadError.hidden = false;
        return;
    }

    render();
    content.hidden = false;
}

readAllButton.addEventListener("click", async () => {
    readAllButton.disabled = true;

    try {
        await apiRequest("POST", "/notifications/mark-read", { ids: getUnreadIds() });

        notifications.forEach((item) => {
            item.is_read = true;
        });

        render();
        updateNotifications();

    } catch (error) {
        handleError(error);
        readAllButton.disabled = false;
    }
});

prevButton.addEventListener("click", () => {
    page--;
    render();
});

nextButton.addEventListener("click", () => {
    page++;
    render();
});

retryButton.addEventListener("click", loadNotifications);

async function start() {
    const app = await initPage("notifications");

    if (!app) {
        return;
    }

    loadNotifications();
}

start();