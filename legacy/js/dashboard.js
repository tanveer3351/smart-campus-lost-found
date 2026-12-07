const dashboardMenuToggle = document.querySelector(".dashboard-menu-toggle");
const dashboardSidebar = document.querySelector(".dashboard-sidebar");
const dashboardNavActions = dashboardSidebar.querySelectorAll(".dashboard-nav-action");
const claimsDropdowns = Array.from(document.querySelectorAll(".claims-dropdown"));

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

const dashboardSectionLinks = Array.from(dashboardSidebar.querySelectorAll('a[href^="#"]'));

if (dashboardSectionLinks.length > 0) {
    const updateDashboardSectionNavigation = () => {
        const activeLink = dashboardSectionLinks.find((link) => link.hash === window.location.hash) || dashboardSectionLinks[0];

        dashboardSectionLinks.forEach((link) => {
            const isCurrent = link === activeLink;

            link.classList.toggle("is-current", isCurrent);

            if (isCurrent) {
                link.setAttribute("aria-current", "page");
            } else {
                link.removeAttribute("aria-current");
            }
        });
    };

    updateDashboardSectionNavigation();
    window.addEventListener("hashchange", updateDashboardSectionNavigation);
}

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

claimsDropdowns.forEach((dropdown) => {
    const control = dropdown.querySelector(".claims-control");
    const controlLabel = dropdown.querySelector(".claims-control-label");
    const options = Array.from(dropdown.querySelectorAll(".claims-menu-option"));

    dropdown.addEventListener("toggle", () => {
        control.setAttribute("aria-expanded", String(dropdown.open));

        if (dropdown.open) {
            claimsDropdowns.forEach((otherDropdown) => {
                if (otherDropdown !== dropdown) {
                    otherDropdown.open = false;
                }
            });
        }
    });

    options.forEach((option) => {
        option.addEventListener("click", () => {
            options.forEach((otherOption) => {
                const isSelected = otherOption === option;

                otherOption.classList.toggle("is-selected", isSelected);
                otherOption.setAttribute("aria-checked", String(isSelected));
            });

            controlLabel.textContent = option.textContent.trim();
            dropdown.open = false;
            control.focus();
        });
    });
});

document.addEventListener("click", (event) => {
    claimsDropdowns.forEach((dropdown) => {
        if (dropdown.open && !dropdown.contains(event.target)) {
            dropdown.open = false;
        }
    });
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeDashboardMenu();

        claimsDropdowns.forEach((dropdown) => {
            if (dropdown.open) {
                dropdown.open = false;
                dropdown.querySelector(".claims-control").focus();
            }
        });
    }
});
