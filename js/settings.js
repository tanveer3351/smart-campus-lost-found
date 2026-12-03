const settingsPage = document.querySelector(".settings-page");

if (settingsPage) {
    const profileForm = settingsPage.querySelector("#settings-profile-form");
    const fullNameInput = settingsPage.querySelector("#settings-full-name");
    const emailInput = settingsPage.querySelector("#settings-email");
    const phoneInput = settingsPage.querySelector("#settings-phone");
    const profileName = settingsPage.querySelector("#settings-profile-name");
    const profileAvatar = settingsPage.querySelector("#settings-profile-avatar");
    const phonePreview = settingsPage.querySelector("#settings-phone-preview span");
    const profileStatus = settingsPage.querySelector("#settings-form-status");
    const deleteForm = settingsPage.querySelector("#settings-delete-form");
    const deletePassword = settingsPage.querySelector("#settings-delete-password");
    const deleteReason = settingsPage.querySelector("#settings-delete-reason");
    const deleteStatus = settingsPage.querySelector("#settings-delete-status");
    const saveButton = profileForm.querySelector('button[type="submit"]');
    const storageKey = "smartCampusProfile:IT65858595";
    let storageAvailable = true;

    const announce = (element, message) => {
        element.textContent = message;
        element.hidden = false;
    };

    const updateProfileIdentity = () => {
        const name = fullNameInput.value.trim();
        profileName.textContent = name || "Tanveer";
        profileAvatar.textContent = (name || "T").charAt(0).toUpperCase();
    };

    let savedProfile = null;
    try {
        savedProfile = localStorage.getItem(storageKey);
    } catch (error) {
        storageAvailable = false;
        announce(profileStatus, "Browser storage is unavailable. Profile changes cannot be saved on this device.");
        saveButton.disabled = true;
    }

    if (savedProfile && storageAvailable) {
        try {
            const profile = JSON.parse(savedProfile);
            if (!profile || typeof profile.name !== "string" ||
                typeof profile.email !== "string" ||
                typeof profile.phone !== "string"
            ) {
                throw new TypeError("Saved profile details have an invalid format.");
            }

            fullNameInput.value = profile.name;
            emailInput.value = profile.email;
            phoneInput.value = profile.phone;
        } catch (error) {
            storageAvailable = false;
            announce(profileStatus, "Saved profile details could not be read. Changes cannot be saved until the browser data is repaired.");
            saveButton.disabled = true;
        }
    }

    updateProfileIdentity();
    phonePreview.textContent = phoneInput.value.trim();

    fullNameInput.addEventListener("input", updateProfileIdentity);
    phoneInput.addEventListener("input", () => {
        phonePreview.textContent = phoneInput.value.trim();
        phonePreview.parentElement.hidden = !phoneInput.value.trim();
    });

    profileForm.addEventListener("submit", (event) => {
        event.preventDefault();
        profileStatus.hidden = true;

        if (!storageAvailable) {
            announce(profileStatus, "This browser cannot save profile changes.");
            return;
        }

        const profile = {
            name: fullNameInput.value.trim(),
            email: emailInput.value.trim(),
            phone: phoneInput.value.trim()
        };

        try {
            localStorage.setItem(storageKey, JSON.stringify(profile));
        } catch (error) {
            announce(profileStatus, "Profile changes could not be saved in this browser.");
            return;
        }

        updateProfileIdentity();
        announce(profileStatus, "Changes saved in this browser only. Your campus account was not updated.");
    });

    deleteForm.querySelector(".settings-delete-button").addEventListener("click", () => {
        deleteStatus.hidden = true;
        deletePassword.value = "";
        deleteReason.value = "";
        announce(deleteStatus, "Account deletion is not connected. No account was deleted, and the password was not stored.");
    });
}
