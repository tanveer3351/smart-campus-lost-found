const myLostItemsForm = document.querySelector(".my-lost-items-filters");

if (myLostItemsForm) {
    const emptyDescription = document.querySelector(".my-lost-items-empty-description");
    const defaultDescription = emptyDescription.textContent;

    myLostItemsForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const hasSearchCriteria = Array.from(new FormData(myLostItemsForm).values())
            .some((value) => String(value).trim() !== "");

        emptyDescription.textContent = hasSearchCriteria
            ? "No lost item reports match your search."
            : defaultDescription;
    });

    myLostItemsForm.addEventListener("input", () => {
        emptyDescription.textContent = defaultDescription;
    });

    myLostItemsForm.addEventListener("change", () => {
        emptyDescription.textContent = defaultDescription;
    });
}
