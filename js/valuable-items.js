const valuableItemsPage = document.querySelector(".valuable-items-page");

if (valuableItemsPage) {
    const form = valuableItemsPage.querySelector("#valuable-item-form");
    const nameInput = valuableItemsPage.querySelector("#valuable-item-name");
    const categoryInput = valuableItemsPage.querySelector("#valuable-item-category");
    const identifierInput = valuableItemsPage.querySelector("#valuable-item-identifier");
    const descriptionInput = valuableItemsPage.querySelector("#valuable-item-description");
    const photoInput = valuableItemsPage.querySelector("#valuable-item-photo");
    const photoTrigger = valuableItemsPage.querySelector("#valuable-photo-trigger");
    const photoPreview = valuableItemsPage.querySelector("#valuable-photo-preview");
    const photoImage = valuableItemsPage.querySelector("#valuable-photo-image");
    const photoName = valuableItemsPage.querySelector("#valuable-photo-name");
    const photoRemove = valuableItemsPage.querySelector("#valuable-photo-remove");
    const formStatus = valuableItemsPage.querySelector("#valuable-form-status");
    const qrPlaceholder = valuableItemsPage.querySelector("#valuable-qr-placeholder");
    const qrImage = valuableItemsPage.querySelector("#valuable-qr-image");
    const qrDetails = valuableItemsPage.querySelector("#valuable-qr-details");
    const qrItemName = valuableItemsPage.querySelector("#valuable-qr-item-name");
    const qrItemReference = valuableItemsPage.querySelector("#valuable-qr-item-reference");
    const qrDownload = valuableItemsPage.querySelector("#valuable-qr-download");
    const emptyState = valuableItemsPage.querySelector("#valuable-empty-state");
    const itemList = valuableItemsPage.querySelector("#valuable-item-list");
    const submitButton = form.querySelector('button[type="submit"]');
    const storageKey = "smartCampusValuableItems:IT65858595";
    let items = [];
    let photoPreviewUrl = null;
    let isSubmitting = false;

    const announce = (message) => {
        formStatus.textContent = message;
        formStatus.hidden = false;
    };

    const clearPhotoPreview = () => {
        if (photoPreviewUrl) {
            URL.revokeObjectURL(photoPreviewUrl);
            photoPreviewUrl = null;
        }

        photoInput.value = "";
        photoPreview.hidden = true;
        photoImage.removeAttribute("src");
        photoName.textContent = "";
        photoTrigger.hidden = false;
    };

    const makeItemCard = (item) => {
        const card = document.createElement("article");
        card.className = "valuable-item-card";

        if (item.photoDataUrl) {
            const thumbnail = document.createElement("img");
            thumbnail.className = "valuable-item-thumbnail";
            thumbnail.src = item.photoDataUrl;
            thumbnail.alt = `Photo of ${item.name}`;
            card.append(thumbnail);
        }

        const details = document.createElement("div");
        details.className = "valuable-item-copy";

        const title = document.createElement("h3");
        title.textContent = item.name;
        details.append(title);

        const metadata = [item.category, item.identifier ? `ID: ${item.identifier}` : ""].filter(Boolean).join(" · ");
        const meta = document.createElement("p");
        meta.textContent = metadata || "No category or unique ID provided";
        details.append(meta);

        const reference = document.createElement("small");
        reference.textContent = item.reference;
        details.append(reference);
        card.append(details);

        const showQrButton = document.createElement("button");
        showQrButton.className = "valuable-item-open-qr";
        showQrButton.type = "button";
        showQrButton.textContent = "View QR";
        showQrButton.addEventListener("click", () => {
            try {
                renderQr(item);
                announce(`QR code for ${item.name} is ready to download.`);
                valuableItemsPage.querySelector("#valuable-qr-title").scrollIntoView({
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                    block: "center"
                });
            } catch (error) {
                announce(`Could not create a QR code: ${error.message}`);
            }
        });
        card.append(showQrButton);
        return card;
    };

    const renderItems = () => {
        itemList.replaceChildren(...items.map(makeItemCard));
        emptyState.hidden = items.length > 0;
    };

    const renderQr = (item) => {
        if (typeof qrcode !== "function") {
            throw new Error("The QR generator script did not load.");
        }

        const qr = qrcode(0, "M");
        qr.addData(item.qrPayload);
        qr.make();
        const imageUrl = qr.createDataURL(7, 3);

        qrImage.src = imageUrl;
        qrImage.alt = `QR code for ${item.name}`;
        qrImage.hidden = false;
        qrPlaceholder.hidden = true;
        qrItemName.textContent = item.name;
        qrItemReference.textContent = `Reference: ${item.reference}`;
        qrDetails.hidden = false;
        qrDownload.href = imageUrl;
        qrDownload.download = `${item.reference.toLowerCase()}-qr.gif`;
    };

    const createPhotoThumbnail = async () => {
        if (!photoPreviewUrl) {
            return "";
        }

        await photoImage.decode();
        const maxDimension = 640;
        const scale = Math.min(1, maxDimension / Math.max(photoImage.naturalWidth, photoImage.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(photoImage.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(photoImage.naturalHeight * scale));
        canvas.getContext("2d").drawImage(photoImage, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", 0.72);
    };

    const restoreItems = () => {
        let storedItems;

        try {
            storedItems = localStorage.getItem(storageKey);
        } catch (error) {
            announce("Your browser blocked local storage. Items cannot be saved on this device.");
            return;
        }

        if (storedItems) {
            try {
                const parsedItems = JSON.parse(storedItems);
                if (!Array.isArray(parsedItems) || !parsedItems.every((item) =>
                    item && typeof item.name === "string" &&
                    typeof item.reference === "string" &&
                    typeof item.qrPayload === "string" &&
                    (!item.photoDataUrl || item.photoDataUrl.startsWith("data:image/jpeg;base64,"))
                )) {
                    throw new TypeError("Saved valuable items have an invalid format.");
                }
                items = parsedItems;
            } catch (error) {
                announce("Saved valuable items could not be read. Clear this browser's saved data before registering more items.");
                form.querySelector('button[type="submit"]').disabled = true;
                return;
            }
        }

        renderItems();
    };

    photoTrigger.addEventListener("click", () => photoInput.click());

    photoInput.addEventListener("change", () => {
        const [file] = photoInput.files;
        formStatus.hidden = true;

        if (!file) {
            clearPhotoPreview();
            return;
        }

        const validTypes = ["image/jpeg", "image/png", "image/webp"];
        const validExtensions = [".jpg", ".jpeg", ".png", ".webp"];
        const fileName = file.name.toLowerCase();
        const hasValidType = validTypes.includes(file.type) || validExtensions.some((extension) => fileName.endsWith(extension));
        if (!hasValidType || file.size > 5 * 1024 * 1024) {
            clearPhotoPreview();
            announce("Choose a JPG, PNG, or WebP photo smaller than 5MB.");
            return;
        }

        clearPhotoPreview();
        photoPreviewUrl = URL.createObjectURL(file);
        photoImage.src = photoPreviewUrl;
        photoName.textContent = file.name;
        photoPreview.hidden = false;
        photoTrigger.hidden = true;
    });

    photoRemove.addEventListener("click", clearPhotoPreview);

    photoTrigger.addEventListener("dragover", (event) => {
        event.preventDefault();
        photoTrigger.classList.add("is-dragging");
    });

    photoTrigger.addEventListener("dragleave", () => {
        photoTrigger.classList.remove("is-dragging");
    });

    photoTrigger.addEventListener("drop", (event) => {
        event.preventDefault();
        photoTrigger.classList.remove("is-dragging");
        const [file] = event.dataTransfer.files;

        if (file) {
            const transfer = new DataTransfer();
            transfer.items.add(file);
            photoInput.files = transfer.files;
            photoInput.dispatchEvent(new Event("change", { bubbles: true }));
        }
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (isSubmitting) {
            return;
        }

        isSubmitting = true;
        submitButton.disabled = true;
        formStatus.hidden = true;

        try {
            let photoDataUrl;

            try {
                photoDataUrl = await createPhotoThumbnail();
            } catch (error) {
                announce("The selected photo could not be processed. Choose another image or remove the photo and try again.");
                return;
            }

            const reference = `SCV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
            const item = {
                name: nameInput.value.trim(),
                category: categoryInput.value,
                identifier: identifierInput.value.trim(),
                description: descriptionInput.value.trim(),
                photoDataUrl,
                reference,
                createdAt: new Date().toISOString(),
                qrPayload: `mailto:info@iba-suk.edu.pk?subject=${encodeURIComponent(`Found ${nameInput.value.trim()} (${reference})`)}&body=${encodeURIComponent(`I found this valuable item: ${nameInput.value.trim()}\nCategory: ${categoryInput.value || "Not specified"}\nUnique ID: ${identifierInput.value.trim() || "Not specified"}\nReference: ${reference}\nPlease contact the campus Lost & Found office.`)}`
            };
            const nextItems = [item, ...items];

            try {
                renderQr(item);
            } catch (error) {
                announce(`Could not create a QR code: ${error.message}`);
                return;
            }

            let isSaved = true;
            try {
                localStorage.setItem(storageKey, JSON.stringify(nextItems));
            } catch (error) {
                isSaved = false;
            }

            items = nextItems;
            renderItems();
            announce(isSaved
                ? "Item registered in this browser and QR code generated. Scanning the QR opens an email to the Lost & Found office."
                : "QR code generated, but this browser could not save the item. Download the QR now; it will not remain on this device.");

            form.reset();
            clearPhotoPreview();
        } finally {
            isSubmitting = false;
            submitButton.disabled = false;
        }
    });

    restoreItems();
}
