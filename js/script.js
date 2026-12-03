const linkItems = document.querySelectorAll(".navlinks ul li");
const menuToggle = document.getElementById("menu-toggle");
const navbar = document.querySelector(".navbar");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const setupScrollReveals = (targets) => {
    if (prefersReducedMotion || typeof IntersectionObserver !== "function") {
        return;
    }

    const observer = new IntersectionObserver((entries, currentObserver) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("is-visible");
                currentObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });

    Array.from(targets).filter(Boolean).forEach((target) => {
        target.classList.add("scroll-reveal");
        observer.observe(target);
    });
};

const setupHomepageBoxReveals = () => {
    if (prefersReducedMotion || typeof IntersectionObserver !== "function") {
        return;
    }

    const groups = [
        {
            selector: ".feature-boxes-container .feature-boxes",
            getStyle: (index) => ({
                x: index % 2 === 0 ? "-1.5rem" : "1.5rem",
                y: "0px",
                scale: "0.96",
                delay: `${index * 80}ms`
            })
        },
        {
            selector: ".recent-lost-boxes .lost-boxes",
            getStyle: (index, count) => ({
                x: "0px",
                y: "1.1rem",
                scale: "0.86",
                delay: `${Math.abs(index - (count - 1) / 2) * 120}ms`
            })
        },
        {
            selector: ".recent-found-boxes .found-boxes",
            getStyle: (index) => ({
                x: index === 0 ? "-1.5rem" : index === 2 ? "1.5rem" : "0px",
                y: index === 1 ? "1.25rem" : "0px",
                scale: "0.95",
                delay: `${index * 90}ms`
            })
        },
        {
            selector: ".FAQ-box-container .FAQ-boxes",
            getStyle: (index) => ({
                x: index % 3 === 0 ? "-0.75rem" : index % 3 === 2 ? "0.75rem" : "0px",
                y: "1.1rem",
                scale: "0.94",
                delay: `${(index % 3) * 60 + Math.floor(index / 3) * 40}ms`
            })
        }
    ];
    const targets = [];

    groups.forEach(({ selector, getStyle }) => {
        const elements = Array.from(document.querySelectorAll(selector));

        elements.forEach((element, index) => {
            const style = getStyle(index, elements.length);
            element.classList.add("home-card-reveal");
            element.style.setProperty("--home-reveal-x", style.x);
            element.style.setProperty("--home-reveal-y", style.y);
            element.style.setProperty("--home-reveal-scale", style.scale);
            element.style.setProperty("--home-reveal-delay", style.delay);
            targets.push(element);
        });
    });

    if (targets.length === 0) {
        return;
    }

    const observer = new IntersectionObserver((entries, currentObserver) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("is-visible");
                currentObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15, rootMargin: "0px 0px -32px 0px" });

    targets.forEach((target) => observer.observe(target));
};

linkItems.forEach((item) => {
    item.addEventListener("click", function() {
        const activeItem = document.querySelector(".navlinks ul li.active");

        if (activeItem) {
            activeItem.classList.remove("active");
        }

        this.classList.add("active");
    });
});

menuToggle.addEventListener("click", function() {
    navbar.classList.toggle("menu-open");

    const isOpen = navbar.classList.contains("menu-open");

    menuToggle.setAttribute("aria-expanded", isOpen);
    menuToggle.textContent = isOpen ? "✕" : "☰";
});

document.querySelectorAll("#report-btn, #report-bottom-btn").forEach((button) => {
    button.addEventListener("click", () => {
        window.location.href = "report-item.html";
    });
});

/* ============================ PAGE ANIMATIONS & INTERACTIONS ============================ */

const statisticsSection = document.querySelector(".quick-summary");

if (statisticsSection) {
    const statisticNumbers = statisticsSection.querySelectorAll(".boxes h1");

    const animateStatistic = (numberElement) => {
        const originalText = numberElement.textContent.trim();
        const match = originalText.match(/^([^0-9]*)([\d,]+)(.*)$/);

        if (!match) {
            return;
        }

        const prefix = match[1];
        const target = Number(match[2].replace(/,/g, ""));
        const suffix = match[3];
        const startValue = prefix.indexOf("<") !== -1 ? 1 : 0;
        const duration = 1400;
        let startTime = null;

        if (!Number.isFinite(target)) {
            return;
        }

        const updateCount = (timestamp) => {
            if (startTime === null) {
                startTime = timestamp;
            }

            const progress = Math.min((timestamp - startTime) / duration, 1);
            const easedProgress = 1 - Math.pow(1 - progress, 3);
            const currentValue = Math.round(startValue + (target - startValue) * easedProgress);

            numberElement.textContent = `${prefix}${currentValue.toLocaleString("en-US")}${suffix}`;

            if (progress < 1) {
                window.requestAnimationFrame(updateCount);
            } else {
                numberElement.textContent = originalText;
            }
        };

        window.requestAnimationFrame(updateCount);
    };

    const revealStatistics = () => {
        statisticsSection.classList.add("is-visible");

        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            statisticNumbers.forEach(animateStatistic);
        }
    };

    if (typeof IntersectionObserver === "function") {
        const statisticsObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    revealStatistics();
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.25 });

        statisticsObserver.observe(statisticsSection);
    } else {
        revealStatistics();
    }
}

const workingBoxesContainer = document.querySelector(".working-boxes-container");

if (
    workingBoxesContainer &&
    window.gsap &&
    window.ScrollTrigger &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
) {
    const cards = Array.from(workingBoxesContainer.querySelectorAll(".working-boxes"));
    const stackScales = [1, 0.98, 0.96, 1];
    const stackRotations = [-4, 2, -2, 4];

    window.gsap.registerPlugin(window.ScrollTrigger);

    const getStackOffsets = () => {
        const centers = cards.map((card) => ({
            x: card.offsetLeft + card.offsetWidth / 2,
            y: card.offsetTop + card.offsetHeight / 2
        }));
        const center = centers.reduce((total, point) => ({
            x: total.x + point.x / centers.length,
            y: total.y + point.y / centers.length
        }), { x: 0, y: 0 });

        return centers.map((point, index) => ({
            x: center.x - point.x + (index - 1.5) * 4,
            y: center.y - point.y + (index - 1.5) * 6
        }));
    };

    const initialStackOffsets = getStackOffsets();

    window.gsap.set(cards, {
        "--stack-x": (index) => `${initialStackOffsets[index].x}px`,
        "--stack-y": (index) => `${initialStackOffsets[index].y}px`,
        "--stack-rotation": (index) => `${stackRotations[index]}deg`,
        "--stack-scale": (index) => stackScales[index]
    });

    const timeline = window.gsap.timeline({
        scrollTrigger: {
            trigger: workingBoxesContainer,
            start: () => `top ${Math.max(0, window.innerHeight - workingBoxesContainer.offsetHeight * 0.15)}px`,
            end: "top 50%",
            scrub: 0.35,
            invalidateOnRefresh: true,
            onUpdate: (trigger) => {
                cards.forEach((card, index) => {
                    card.style.zIndex = trigger.progress < 1 ? String(cards.length - index) : "";
                });
            }
        }
    });

    timeline.fromTo(cards, {
        "--stack-x": (index) => `${getStackOffsets()[index].x}px`,
        "--stack-y": (index) => `${getStackOffsets()[index].y}px`,
        "--stack-rotation": (index) => `${stackRotations[index]}deg`,
        "--stack-scale": (index) => stackScales[index]
    }, {
        "--stack-x": "0px",
        "--stack-y": "0px",
        "--stack-rotation": "0deg",
        "--stack-scale": 1,
        duration: 1,
        stagger: 0.06,
        ease: "none"
    });
}

const lostItemsGrid = document.querySelector(".lost-items-grid");

if (lostItemsGrid) {
    const sourceCards = Array.from(lostItemsGrid.children);

    if (sourceCards.length === 0) {
        throw new Error("The Lost Items grid requires at least one source card.");
    }

    const itemsPerPage = 12;
    const pageCount = 3;
    const filterForm = document.querySelector(".lost-items-filters");
    const keywordField = filterForm.querySelector('[name="keyword"]');
    const categoryField = filterForm.querySelector('[name="category"]');
    const locationField = filterForm.querySelector('[name="location"]');
    const emptyState = document.querySelector(".lost-items-empty-state");
    const pageIndicator = document.querySelector(".lost-items-page-indicator");
    const previousPageButton = document.querySelector(".lost-items-previous-page");
    const nextPageButton = document.querySelector(".lost-items-next-page");
    const cards = [];
    const searchAliases = new Map([["electric", "electronics"]]);
    let currentPage = 1;

    const normalizeSearchText = (value) => value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");

    lostItemsGrid.replaceChildren();

    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        for (let itemIndex = 0; itemIndex < itemsPerPage; itemIndex += 1) {
            const sourceIndex = (itemIndex + pageIndex) % sourceCards.length;
            const card = sourceCards[sourceIndex].cloneNode(true);

            card.dataset.page = String(pageIndex + 1);
            cards.push(card);
            lostItemsGrid.append(card);
        }
    }

    const renderCurrentPage = () => {
        const keywordTerms = normalizeSearchText(keywordField.value).split(" ").filter(Boolean);
        const category = normalizeSearchText(categoryField.value);
        const locationTerms = normalizeSearchText(locationField.value).split(" ").filter(Boolean);
        let visibleCount = 0;

        cards.forEach((card) => {
            const cardCategory = normalizeSearchText(card.querySelector(".icon-catagory p").textContent);
            const cardLocation = normalizeSearchText(card.querySelector(".item-location p").textContent);
            const searchableText = normalizeSearchText([
                card.querySelector(".item-detail h3").textContent,
                card.querySelector(".item-detail > p").textContent,
                cardLocation,
                card.querySelector(".item-time p").textContent,
                cardCategory,
                card.querySelector(".status-flag").textContent
            ].join(" "));
            const matchesKeyword = keywordTerms.every((term) => {
                const alias = searchAliases.get(term);
                return searchableText.includes(term) || Boolean(alias && searchableText.includes(alias));
            });
            const matchesLocation = locationTerms.every((term) => cardLocation.includes(term));
            const matches = matchesKeyword &&
                (!category || cardCategory === category) &&
                matchesLocation;
            const isCurrentPage = card.dataset.page === String(currentPage);

            card.hidden = !matches || !isCurrentPage;

            if (matches && isCurrentPage) {
                visibleCount += 1;
            }
        });

        emptyState.hidden = visibleCount > 0;
        pageIndicator.textContent = `Page ${currentPage} of ${pageCount}`;
        previousPageButton.disabled = currentPage === 1;
        nextPageButton.disabled = currentPage === pageCount;
    };

    const resetToFirstPage = () => {
        currentPage = 1;
        renderCurrentPage();
    };

    const revealCurrentPage = () => {
        if (!prefersReducedMotion) {
            cards.forEach((card, index) => {
                if (!card.hidden) {
                    card.getAnimations().forEach((animation) => animation.cancel());
                    card.animate([
                        { opacity: 0, transform: "translateY(36px) scale(0.94)", filter: "blur(3px)" },
                        { opacity: 1, transform: "translateY(0) scale(1)", filter: "blur(0)" }
                    ], {
                        duration: 600,
                        delay: (index % itemsPerPage) * 40,
                        easing: "ease-out"
                    });
                }
            });
        }

        const navbar = document.querySelector(".navbar");
        const navbarBottom = navbar ? navbar.getBoundingClientRect().bottom : 0;
        const filtersTop = window.scrollY + filterForm.getBoundingClientRect().top;

        window.scrollTo({
            top: Math.max(0, filtersTop - navbarBottom - 12),
            behavior: prefersReducedMotion ? "auto" : "smooth"
        });
    };

    filterForm.addEventListener("input", resetToFirstPage);
    filterForm.addEventListener("change", resetToFirstPage);
    filterForm.addEventListener("submit", (event) => {
        event.preventDefault();
        resetToFirstPage();
    });

    previousPageButton.addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage -= 1;
            renderCurrentPage();
            revealCurrentPage();
        }
    });

    nextPageButton.addEventListener("click", () => {
        if (currentPage < pageCount) {
            currentPage += 1;
            renderCurrentPage();
            revealCurrentPage();
        }
    });

    renderCurrentPage();

    setupScrollReveals([
        filterForm,
        ...cards,
        emptyState,
        document.querySelector(".lost-items-pagination"),
        document.querySelector(".lost-items-help")
    ]);
}

if (document.body.classList.contains("home-page")) {
    setupScrollReveals([
        document.querySelector(".working-section .working-text"),
        document.querySelector(".features-section .features-heading"),
        document.querySelector(".recent-lost-text"),
        document.querySelector(".recent-found-text"),
        document.querySelector(".FAQ-heading"),
        document.querySelector(".dont-see-container")
    ]);
    setupHomepageBoxReveals();
}

if (document.body.classList.contains("about-page")) {
    setupScrollReveals([
        document.querySelector(".about-hero-content"),
        document.querySelector(".about-origin-copy"),
        document.querySelector(".about-vision-card"),
        document.querySelector(".about-values-heading"),
        ...document.querySelectorAll(".about-value-card"),
        document.querySelector(".about-cta-content")
    ]);
}

const reportFormPage = document.querySelector(".report-form-page");

if (reportFormPage) {
    const reportForm = reportFormPage.querySelector(".report-form-card");
    const smartModeButton = reportFormPage.querySelector(".smart-mode-toggle");
    const smartModeNote = reportFormPage.querySelector(".smart-mode-note");
    const photoInput = reportFormPage.querySelector("#report-photo-input");
    const photoUploadButton = reportFormPage.querySelector(".report-upload-area");
    const photoPreview = reportFormPage.querySelector(".report-photo-preview");
    const photoPreviewImage = reportFormPage.querySelector(".report-photo-image");
    const photoName = reportFormPage.querySelector(".report-photo-name");
    const photoError = reportFormPage.querySelector("#report-photo-error");
    const submitStatus = reportFormPage.querySelector(".report-submit-status");
    const photoChangeButton = reportFormPage.querySelector(".report-photo-change");
    const photoRemoveButton = reportFormPage.querySelector(".report-photo-remove");
    const validationFields = [
        {
            input: reportFormPage.querySelector("#item-title"),
            error: reportFormPage.querySelector("#item-title-error")
        },
        {
            input: reportFormPage.querySelector("#item-category"),
            error: reportFormPage.querySelector("#item-category-error")
        },
        {
            input: reportFormPage.querySelector("#item-description"),
            error: reportFormPage.querySelector("#item-description-error")
        },
        {
            input: reportFormPage.querySelector('[name="dateLost"], [name="dateFound"]'),
            error: reportFormPage.querySelector("#date-lost-error, #date-found-error")
        },
        {
            input: reportFormPage.querySelector("#item-location"),
            error: reportFormPage.querySelector("#item-location-error")
        }
    ];
    let photoPreviewUrl = null;

    const clearPhotoError = () => {
        photoError.hidden = true;
        photoError.textContent = "";
        photoInput.removeAttribute("aria-invalid");
    };

    const clearPhotoPreview = () => {
        if (photoPreviewUrl) {
            URL.revokeObjectURL(photoPreviewUrl);
            photoPreviewUrl = null;
        }

        photoPreview.hidden = true;
        photoPreviewImage.removeAttribute("src");
        photoName.textContent = "";
    };

    const clearSubmitStatus = () => {
        submitStatus.hidden = true;
        submitStatus.textContent = "";
    };

    smartModeButton.addEventListener("click", () => {
        const isEnabled = smartModeButton.getAttribute("aria-pressed") !== "true";

        smartModeButton.setAttribute("aria-pressed", String(isEnabled));
        smartModeButton.classList.toggle("is-on", isEnabled);
        smartModeButton.querySelector("span").textContent = `Smart Mode ${isEnabled ? "ON" : "OFF"}`;
        smartModeNote.hidden = !isEnabled;
    });

    photoUploadButton.addEventListener("click", () => photoInput.click());
    photoChangeButton.addEventListener("click", () => photoInput.click());

    photoInput.addEventListener("change", () => {
        clearPhotoError();
        clearSubmitStatus();

        const [file] = photoInput.files;

        if (!file) {
            clearPhotoPreview();
            return;
        }

        const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];
        const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];
        const fileName = file.name.toLowerCase();
        const hasAllowedType = file.type
            ? allowedMimeTypes.includes(file.type)
            : allowedExtensions.some((extension) => fileName.endsWith(extension));

        if (!hasAllowedType) {
            photoInput.value = "";
            clearPhotoPreview();
            photoError.textContent = "Choose a JPG, PNG, or WebP image.";
            photoError.hidden = false;
            photoInput.setAttribute("aria-invalid", "true");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            photoInput.value = "";
            clearPhotoPreview();
            photoError.textContent = "The selected image must be 5MB or smaller.";
            photoError.hidden = false;
            photoInput.setAttribute("aria-invalid", "true");
            return;
        }

        clearPhotoPreview();
        photoPreviewUrl = URL.createObjectURL(file);
        photoPreviewImage.src = photoPreviewUrl;
        photoName.textContent = file.name;
        photoPreview.hidden = false;
    });

    photoRemoveButton.addEventListener("click", () => {
        photoInput.value = "";
        clearPhotoPreview();
        clearPhotoError();
        clearSubmitStatus();
        photoUploadButton.focus();
    });

    validationFields.forEach(({ input, error }) => {
        const clearFieldError = () => {
            input.classList.remove("is-invalid");
            input.removeAttribute("aria-invalid");
            error.hidden = true;
            clearSubmitStatus();
        };

        input.addEventListener("input", clearFieldError);
        input.addEventListener("change", clearFieldError);
    });

    reportForm.addEventListener("submit", (event) => {
        event.preventDefault();
        clearSubmitStatus();

        let firstInvalidField = null;
        validationFields.forEach(({ input, error }) => {
            const isEmpty = input.value.trim() === "";

            input.classList.toggle("is-invalid", isEmpty);
            input.setAttribute("aria-invalid", String(isEmpty));
            error.hidden = !isEmpty;

            if (isEmpty && !firstInvalidField) {
                firstInvalidField = input;
            }
        });

        if (firstInvalidField) {
            firstInvalidField.focus();
            return;
        }

        const itemType = reportFormPage.dataset.reportType === "found" ? "found item" : "lost item";
        submitStatus.textContent = `This page is not connected to a report submission service. Your ${itemType} report has not been sent.`;
        submitStatus.hidden = false;
    });

    window.addEventListener("pagehide", clearPhotoPreview, { once: true });
}
