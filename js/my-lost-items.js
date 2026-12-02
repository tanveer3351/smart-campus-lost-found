const myItemsForm = document.querySelector(".my-lost-items-filters");

if (myItemsForm) {
    const emptyDescription = document.querySelector(".my-lost-items-empty-description");
    const defaultDescription = emptyDescription.textContent;

    myItemsForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const hasSearchCriteria = Array.from(new FormData(myItemsForm).values())
            .some((value) => String(value).trim() !== "");

        emptyDescription.textContent = hasSearchCriteria
            ? myItemsForm.dataset.searchEmptyMessage
            : defaultDescription;
    });

    myItemsForm.addEventListener("input", () => {
        emptyDescription.textContent = defaultDescription;
    });

    myItemsForm.addEventListener("change", () => {
        emptyDescription.textContent = defaultDescription;
    });
}
