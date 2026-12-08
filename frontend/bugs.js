const content = document.getElementById("bugs");
const searchInput = document.getElementById("search");
const statusSelect = document.getElementById("status");
const prioritySelect = document.getElementById("priority");
const moduleSelect = document.getElementById("module");
const chipMine = document.getElementById("chip-mine");
const chipNew = document.getElementById("chip-new");
const resetButton = document.getElementById("reset-btn");
const countText = document.getElementById("count");
const createButton = document.getElementById("create-btn");
const list = document.getElementById("list");
const emptyBlock = document.getElementById("empty");
const emptyReset = document.getElementById("empty-reset");
const errorBlock = document.getElementById("error");
const retryButton = document.getElementById("retry-btn");
const pager = document.getElementById("pager");
const prevButton = document.getElementById("prev-btn");
const nextButton = document.getElementById("next-btn");
const pageInfo = document.getElementById("page-info");
const noProjects = document.getElementById("no-projects");
const cardTemplate = document.getElementById("ticket-card");


const PAGE_SIZE = 20;
const FINISHED_STATUSES = ["IN_REVIEW","CLOSED","REJECTED"];

let app = null;
let filters = {};
let page = 1;
let searchTimer = null;
let lastRequest = 0;





async function start() {
    app = await initPage("bugs");
    content.hidden = false;
}

start();