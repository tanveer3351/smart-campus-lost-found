const foundItems = {
    "wireless-gaming-mouse": {
        title: "Wireless Gaming Mouse",
        image: "images/mouse.png",
        status: "Claimed",
        views: 3,
        location: "AB-V R-106",
        date: "09 Nov 2026",
        category: "Electronics"
    },
    "hp-usb-drive": {
        title: "HP USB Drive",
        image: "images/usb.png",
        status: "Unclaimed",
        views: 5,
        location: "Central Cafeteria",
        date: "15 Oct 2026",
        category: "Electronics"
    },
    "pink-steel-water-bottle": {
        title: "Pink Steel Water Bottle",
        image: "images/water-bottle.png",
        status: "Claimed",
        views: 2,
        location: "Library Discussion Room 03",
        date: "04 Nov 2026",
        category: "Electronics"
    }
};

const foundItemId = new URLSearchParams(window.location.search).get("item");
const foundItem = Object.prototype.hasOwnProperty.call(foundItems, foundItemId)
    ? foundItems[foundItemId]
    : null;
const itemHero = document.querySelector("#found-item-hero");
const detailContent = document.querySelector("#found-item-detail-content");
const notFoundState = document.querySelector("#found-item-not-found");

if (!foundItem) {
    itemHero.hidden = true;
    detailContent.hidden = true;
    notFoundState.hidden = false;
} else {
    document.title = `${foundItem.title} | Found Item | Smart Campus Lost & Found System`;
    document.querySelector("#found-item-title").textContent = foundItem.title;
    document.querySelector("#found-item-status").textContent = foundItem.status;
    document.querySelector("#found-item-status").classList.add(
        foundItem.status === "Claimed" ? "is-claimed" : "is-unclaimed"
    );
    document.querySelector("#found-item-view-count").textContent = String(foundItem.views);
    document.querySelector("#found-item-image").src = foundItem.image;
    document.querySelector("#found-item-image").alt = foundItem.title;
    document.querySelector("#found-item-description").textContent =
        "Details are hidden for security. Please provide specific details in your claim request.";
    document.querySelector("#found-item-location").textContent = foundItem.location;
    document.querySelector("#found-item-date").textContent = foundItem.date;
    document.querySelector("#found-item-category").textContent = foundItem.category;
    document.querySelector("#found-item-condition").textContent = "[Hidden]";
    document.querySelector("#found-item-reported-date").textContent = `Turned in on ${foundItem.date}`;
}
