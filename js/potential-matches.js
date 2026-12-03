const potentialMatchesPage = document.querySelector(".potential-matches-page");

if (potentialMatchesPage) {
    const matches = [];
    const searchForm = potentialMatchesPage.querySelector("#potential-filter-form");
    const searchInput = potentialMatchesPage.querySelector("#potential-search");
    const categorySelect = potentialMatchesPage.querySelector("#potential-category");
    const totalCount = potentialMatchesPage.querySelector("#potential-total-count");
    const showingCount = potentialMatchesPage.querySelector("#potential-showing-count");
    const categoryCount = potentialMatchesPage.querySelector("#potential-category-count");
    const emptyTitle = potentialMatchesPage.querySelector("#potential-empty-title");
    const emptyDescription = potentialMatchesPage.querySelector("#potential-empty-description");

    const updateMatches = () => {
        const query = searchInput.value.trim().toLocaleLowerCase();
        const category = categorySelect.value;
        const filteredMatches = matches.filter((match) => {
            const matchesQuery = !query || `${match.title} ${match.location}`.toLocaleLowerCase().includes(query);
            const matchesCategory = !category || match.category === category;
            return matchesQuery && matchesCategory;
        });
        const categories = new Set(matches.map((match) => match.category));

        totalCount.textContent = String(matches.length);
        showingCount.textContent = String(filteredMatches.length);
        categoryCount.textContent = String(categories.size);

        if (matches.length === 0 && !query && !category) {
            emptyTitle.textContent = "No matches yet";
            emptyDescription.textContent = "Potential matches will appear here when matching data is available.";
            return;
        }

        if (filteredMatches.length === 0) {
            emptyTitle.textContent = "No matching results";
            emptyDescription.textContent = "No potential matches match your current search or category.";
        }
    };

    searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        updateMatches();
    });

    searchInput.addEventListener("input", updateMatches);
    categorySelect.addEventListener("change", updateMatches);
    updateMatches();
}
