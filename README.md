# Smart Campus Lost & Found 🎓

A web-based platform designed to provide a centralized solution for reporting, searching, and recovering lost and found items within a university campus.

## 📌 Project Overview

**Smart Campus Lost & Found** aims to make it easier for students, faculty members, and university staff to report lost or found belongings.

Currently, lost and found information is often shared through class groups, emails, word of mouth, and notice boards. This project aims to bring all these activities into one centralized and user-friendly web platform.

The system will allow users to report lost items, report found items, search existing reports, view item details, and track recovery status.

## 🎯 Project Objectives

- Centralize university lost and found information.
- Make reporting and searching easier.
- Reduce dependency on scattered communication channels.
- Help users identify potentially matching lost and found items.
- Improve the overall item recovery process.

## ✨ Planned Features

### 1. User Module
- User registration and login interface.
- User profile.
- Report management.

### 2. Lost & Found Module
- Report lost items.
- Report found items.
- View lost and found listings.
- View individual item details.

### 3. Search & Filter Module
- Search for lost and found items.
- Filter by category.
- Filter by location.
- Filter by date, color, and status.

### 4. Smart Matching Module (Optional)
- Identify potentially related lost and found reports.
- AI-assisted description similarity.
- Display possible matches.

### 5. Recovery Module
- Track item recovery status.
- Mark items as recovered or returned.

### 6. Admin Module (Prototype UI)
- Admin overview, reports, flagged-review, categories, and activity-log pages.
- Review suspicious reports and moderate inappropriate content after backend integration.
- Manage shared categories after a backend data source is available.

## 🛠️ Technology Stack

### Current Development – Frontend

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Styling and responsive design |
| JavaScript | Client-side functionality and interactivity |

### Future Development – Planned

| Technology | Purpose |
|---|---|
| Node.js | Backend development |
| Express.js | REST API development |
| MongoDB | Database management |
| AI / LLM | Optional smart matching and similarity analysis |

**Development Tools:** VS Code, Git, GitHub, and browser developer tools.

## 📂 Project Structure

```text
Smart-Campus-Lost-and-Found/
│
├── index.html
├── about-us.html
├── lost-items.html
├── lost-item-details.html
├── found-items.html
├── found-item-details.html
├── report-item.html
├── report-found-item.html
├── user-dashboard.html
├── admin-dashboard.html
├── admin-reports.html
├── admin-flagged-reports.html
├── admin-categories.html
├── admin-activity-log.html
├── my-claims.html
├── my-lost-items.html
├── my-found-items.html
├── valuable-items.html
├── potential-matches.html
├── messages.html
├── settings.html
├── login.html
├── register.html
│
├── css/
│   ├── style3.css
│   ├── style.css
│   └── style-responsive.css
│
├── js/
│   ├── dashboard.js
│   ├── admin-search.js
│   ├── my-lost-items.js
│   ├── lost-item-details.js
│   ├── found-item-details.js
│   ├── script.js
│   ├── valuable-items.js
│   ├── potential-matches.js
│   ├── messages.js
│   ├── settings.js
│   └── qrcode-generator.js
│
├── images/
│
└── README.md
```

The Valuable Items dashboard page generates QR labels locally and saves item details and photo thumbnails in the current browser. It is not connected to an account backend or shared across devices.

The Potential Matches page currently displays an empty state and filter feedback; AI match data is not connected yet.

Messages support requests are kept in the current browser and are not delivered to administrators until a messaging backend is connected.

The Found Items directory reuses the Lost Items layout, search filters, and pagination. It currently uses the three found-item examples from the homepage as frontend-only sample data; those examples repeat across the three 12-card pages until a shared listings backend is connected.

Found-item cards open a responsive detail page using the matching sample item. Description, condition, and reporter identity are kept hidden because those details are not present in the sample data.

Lost-item cards open a responsive detail page using the matching directory sample. The time range and reporter contact are marked unavailable where the sample data does not provide them.

Lost and Found report forms validate required details and preview selected photos in the browser. Report submission and AI auto-fill are not connected to a backend.

### Admin Dashboard Prototype

Open `admin-dashboard.html` to view the responsive admin overview and navigate to Reports, Flagged Review, Categories, and Activity Log.

- Reports, Flagged Review, and Activity Log contain clearly labeled fictional demo rows. Their search and filter controls work only on the current page and do not save changes.
- Categories search filters the existing hard-coded category options. Adding, renaming, or archiving categories is not enabled.
- Real report storage, moderation, restoration, category management, and audit history require a shared backend. Admin authentication and authorization are also not implemented, so this frontend prototype is not suitable for production use.
- Reports should be hidden from public view rather than permanently deleted by default. A real moderation system should record the reason and allow authorized admins to restore hidden reports.

## 🚀 Getting Started

Follow these steps to run the frontend locally:

1. Clone the repository:

   ```bash
   git clone https://github.com/tanveer3351/smart-campus-lost-found
   cd smart-campus-lost-found
   ```

2. Open the project folder in VS Code.

3. Open `index.html` in your browser.

4. Alternatively, use the VS Code Live Server extension to run the website.

No package installation or build step is required. An internet connection is needed for the optional GSAP CDN scripts used on the homepage.

## 🔮 Future Scope

The project may be extended with:

- Backend and database integration.
- AI-assisted item matching.
- Mobile application.
- University email integration.
- Push notifications.
- Image-based item matching.
- University portal integration.
- Advanced analytics.

## 👥 Project Team

- **Tanveer Ali**
- **Ghulam Mustafa**

## 🎓 Academic Information

- **University:** Sukkur IBA University
- **Department:** Computer Science
- **Course:** Web Engineering
- **Semester:** Fall 2026

---

*Developed as an academic project to improve the university campus lost and found experience.*
