const lostItems = {
    "hp-laptop-charger": {
        title: "Hp Laptop Charger",
        image: "images/laptop-charger.png",
        status: "Resolved",
        statusClass: "is-resolved",
        views: 3,
        description: "This is a black HP laptop power adapter with a power cord and plug. The adapter has HP branding along with various labels, specifications, and electrical markings on it.",
        keywords: ["HP", "laptop", "charger", "power adapter", "black", "electronics"],
        location: "AB-V R-106",
        date: "09 Nov 2026",
        category: "Electronics",
        timeRange: "Not provided",
        color: "Black",
        brand: "HP"
    },
    "google-pixel-7-pro": {
        title: "Google Pixel 7 Pro",
        image: "images/mobile.png",
        status: "Matched",
        statusClass: "is-matched",
        views: 5,
        description: "This is a Google Pixel 7 Pro smartphone featuring a large touchscreen display, advanced camera system, and a distinctive Google design.",
        keywords: ["Google", "Pixel 7 Pro", "smartphone", "touchscreen", "camera", "electronics"],
        location: "Central Cafeteria",
        date: "15 Oct 2026",
        category: "Electronics",
        timeRange: "Not provided",
        color: "Not specified",
        brand: "Google"
    },
    "white-airpods": {
        title: "White AirPods",
        image: "images/air.png",
        status: "Pending",
        statusClass: "is-pending",
        views: 2,
        description: "These are white wireless AirPods featuring a sleek, compact design, comfortable fit, and convenient wireless audio connectivity for listening to music and making calls.",
        keywords: ["white", "AirPods", "wireless", "audio", "earbuds", "electronics"],
        location: "Library Discussion Room 03",
        date: "04 Nov 2026",
        category: "Electronics",
        timeRange: "Not provided",
        color: "White",
        brand: "Apple"
    }
};

const lostItemId = new URLSearchParams(window.location.search).get("item");
const lostItem = Object.prototype.hasOwnProperty.call(lostItems, lostItemId)
    ? lostItems[lostItemId]
    : null;
const itemHero = document.querySelector("#lost-item-hero");
const detailContent = document.querySelector("#lost-item-detail-content");
const notFoundState = document.querySelector("#lost-item-not-found");

if (!lostItem) {
    itemHero.hidden = true;
    detailContent.hidden = true;
    notFoundState.hidden = false;
} else {
    document.title = `${lostItem.title} | Lost Item | Smart Campus Lost & Found System`;
    document.querySelector("#lost-item-title").textContent = lostItem.title;
    const status = document.querySelector("#lost-item-status");
    status.textContent = lostItem.status;
    status.classList.add(lostItem.statusClass);
    document.querySelector("#lost-item-view-count").textContent = String(lostItem.views);

    const image = document.querySelector("#lost-item-image");
    image.src = lostItem.image;
    image.alt = lostItem.title;

    document.querySelector("#lost-item-description").textContent = lostItem.description;
    const keywordList = document.querySelector("#lost-item-keywords");
    lostItem.keywords.forEach((keyword) => {
        const chip = document.createElement("li");
        chip.textContent = keyword;
        keywordList.append(chip);
    });

    document.querySelector("#lost-item-location").textContent = lostItem.location;
    document.querySelector("#lost-item-date").textContent = lostItem.date;
    document.querySelector("#lost-item-category").textContent = lostItem.category;
    document.querySelector("#lost-item-time").textContent = lostItem.timeRange;
    document.querySelector("#lost-item-color").textContent = lostItem.color;
    document.querySelector("#lost-item-brand").textContent = lostItem.brand;
}
