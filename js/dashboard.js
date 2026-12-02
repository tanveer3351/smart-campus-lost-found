const dashboardMenuToggle = document.querySelector(".dashboard-menu-toggle");
const dashboardSidebar = document.querySelector(".dashboard-sidebar");

const closeDashboardMenu = () => {
    dashboardSidebar.classList.remove("is-open");
    dashboardMenuToggle.setAttribute("aria-expanded", "false");
    dashboardMenuToggle.setAttribute("aria-label", "Open dashboard navigation");
};

dashboardMenuToggle.addEventListener("click", () => {
    const isOpen = dashboardSidebar.classList.toggle("is-open");

    dashboardMenuToggle.setAttribute("aria-expanded", String(isOpen));
    dashboardMenuToggle.setAttribute("aria-label", isOpen ? "Close dashboard navigation" : "Open dashboard navigation");
});

dashboardSidebar.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeDashboardMenu);
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeDashboardMenu();
    }
});
