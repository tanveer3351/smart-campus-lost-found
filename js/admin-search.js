const adminSearchInput = document.querySelector("[data-admin-search]");

if (adminSearchInput) {
    const adminSearchRecords = Array.from(document.querySelectorAll("[data-admin-search-item]"));
    const adminSearchFilters = Array.from(document.querySelectorAll("[data-admin-filter]"));
    const adminSearchStatus = document.querySelector("[data-admin-search-status]");
    const adminSearchEmptyState = document.querySelector("[data-admin-no-results]");
    const defaultSearchStatus = adminSearchStatus ? adminSearchStatus.textContent : "";

    const updateAdminSearchResults = () => {
        const query = adminSearchInput.value.trim().toLocaleLowerCase();
        let visibleCount = 0;

        adminSearchRecords.forEach((record) => {
            const matchesQuery = record.textContent.toLocaleLowerCase().includes(query);
            const matchesFilters = adminSearchFilters.every((filter) => {
                const value = filter.value;
                const field = filter.dataset.adminFilter;

                return !value || record.dataset[field] === value;
            });
            const isVisible = matchesQuery && matchesFilters;

            record.hidden = !isVisible;

            if (isVisible) {
                visibleCount += 1;
            }
        });

        if (adminSearchEmptyState) {
            adminSearchEmptyState.hidden = visibleCount > 0;
        }

        if (adminSearchStatus) {
            const hasActiveFilters = query || adminSearchFilters.some((filter) => filter.value);

            adminSearchStatus.textContent = hasActiveFilters
                ? `${visibleCount} of ${adminSearchRecords.length} results shown.`
                : defaultSearchStatus;
        }
    };

    adminSearchInput.addEventListener("input", updateAdminSearchResults);
    adminSearchFilters.forEach((filter) => {
        filter.addEventListener("change", updateAdminSearchResults);
    });
}
