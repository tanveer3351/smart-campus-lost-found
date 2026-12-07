const messagesPage = document.querySelector(".messages-page");

if (messagesPage) {
    const form = messagesPage.querySelector("#messages-request-form");
    const subjectInput = messagesPage.querySelector("#messages-subject");
    const descriptionInput = messagesPage.querySelector("#messages-description");
    const formStatus = messagesPage.querySelector("#messages-form-status");
    const listEmpty = messagesPage.querySelector("#messages-list-empty");
    const requestList = messagesPage.querySelector("#messages-request-list");
    const submitButton = form.querySelector('button[type="submit"]');
    const storageKey = "smartCampusSupportRequests:IT65858595";
    let requests = [];
    let storageAvailable = true;

    const announce = (message) => {
        formStatus.textContent = message;
        formStatus.hidden = false;
    };

    const renderRequests = () => {
        requestList.replaceChildren(...requests.map((request) => {
            const item = document.createElement("article");
            item.className = "messages-request-item";

            const subject = document.createElement("h4");
            subject.textContent = request.subject;
            item.append(subject);

            const status = document.createElement("p");
            status.textContent = "Saved locally · not sent";
            item.append(status);
            return item;
        }));
        listEmpty.hidden = requests.length > 0;
    };

    subjectInput.addEventListener("input", () => subjectInput.setCustomValidity(""));
    descriptionInput.addEventListener("input", () => descriptionInput.setCustomValidity(""));

    try {
        const savedRequests = localStorage.getItem(storageKey);
        if (savedRequests) {
            const parsedRequests = JSON.parse(savedRequests);
            if (!Array.isArray(parsedRequests) || !parsedRequests.every((request) =>
                request && typeof request.subject === "string" &&
                typeof request.description === "string" &&
                typeof request.id === "string"
            )) {
                throw new TypeError("Saved support requests have an invalid format.");
            }
            requests = parsedRequests;
        }
        renderRequests();
    } catch (error) {
        storageAvailable = false;
        announce("Saved support requests could not be read or browser storage is unavailable.");
        submitButton.disabled = true;
    }

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        formStatus.hidden = true;

        const subject = subjectInput.value.trim();
        const description = descriptionInput.value.trim();
        if (!subject || !description) {
            const invalidField = !subject ? subjectInput : descriptionInput;
            invalidField.setCustomValidity("Please enter a message before saving your request.");
            invalidField.reportValidity();
            return;
        }

        if (!storageAvailable) {
            announce("This browser cannot save the request, so it was not stored.");
            return;
        }

        const request = {
            id: `SR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
            subject,
            description,
            createdAt: new Date().toISOString()
        };
        const updatedRequests = [request, ...requests];

        try {
            localStorage.setItem(storageKey, JSON.stringify(updatedRequests));
        } catch (error) {
            announce("The request could not be saved in this browser.");
            return;
        }

        requests = updatedRequests;
        renderRequests();
        form.reset();
        announce("Request saved locally only. It has not been sent to an administrator.");
    });
}
