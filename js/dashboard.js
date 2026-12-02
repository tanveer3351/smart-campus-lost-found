const dashboardMenuToggle = document.querySelector(".dashboard-menu-toggle");
const dashboardSidebar = document.querySelector(".dashboard-sidebar");
const dashboardNavActions = dashboardSidebar.querySelectorAll(".dashboard-nav-action");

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

dashboardNavActions.forEach((action) => {
    action.addEventListener("click", () => {
        dashboardNavActions.forEach((navAction) => {
            navAction.classList.remove("is-selected");
            navAction.setAttribute("aria-pressed", "false");
        });

        dashboardSidebar.querySelector(".dashboard-nav-item.is-current")?.classList.remove("is-current");
        action.classList.add("is-selected");
        action.setAttribute("aria-pressed", "true");
        closeDashboardMenu();
    });
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeDashboardMenu();
    }
});
