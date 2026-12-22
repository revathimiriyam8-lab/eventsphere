# EventSphere — Event Management Studio

EventSphere is a comprehensive event management platform designed to simplify event planning, coordination, and execution. It provides a centralized workspace for managing events, guests, seating arrangements, vendors, budgets, schedules, tasks, and performance reports.

Built with Python, Flask, HTML, CSS, JavaScript, and JSON-based local storage, EventSphere offers an integrated event management experience without requiring a database or external API services.

## Overview

EventSphere helps event organizers manage the entire event lifecycle through an organized and intuitive interface. From creating events and managing invitations to tracking expenses and generating reports, all essential event operations are available in one platform.

The application supports different event categories, including weddings, birthdays, corporate events, conferences, workshops, exhibitions, and celebrations.

## Features

### 1. Event Dashboard
- Overview of all events.
- Upcoming and completed event summaries.
- Guest registration statistics.
- Budget and payment summaries.
- Upcoming deadlines.
- Recent activity tracking.
- Quick access to important operations.

### 2. Event Planner
- Create, edit, view, and delete events.
- Duplicate and archive events.
- Manage event descriptions and locations.
- Configure event dates and schedules.
- Set expected guest counts and capacity.
- Track event status.
- Search and filter events.
- Calendar and list views.

### 3. Guest Management
- Add, edit, and manage guest records.
- Organize guests into categories.
- Track invitation and RSVP statuses.
- Record dietary preferences and special requirements.
- Manage plus-one information.
- Track guest attendance.
- Record event check-ins.
- Import and export guest lists using CSV.

### 4. Seating Planner
- Create seating areas and tables.
- Configure table shapes and capacities.
- Assign guests to tables.
- Move guests between tables.
- View available seating capacity.
- Identify unassigned guests.
- Prevent duplicate assignments and overcapacity.
- Visualize seating arrangements.

### 5. Vendor Management
- Maintain vendor records.
- Organize vendors by service category.
- Store contact information.
- Associate vendors with events.
- Track contracts and service costs.
- Record vendor payments.
- Monitor outstanding balances.
- Maintain vendor ratings and notes.

### 6. Budget Management
- Create event budgets.
- Organize budget categories.
- Record expenses and payments.
- Track estimated and actual costs.
- Calculate remaining balances.
- Monitor budget utilization.
- Compare planned and actual expenses.
- Generate expense summaries.

### 7. Schedule and Agenda
- Create event schedules.
- Add sessions and activities.
- Assign speakers and locations.
- Configure start and end times.
- Organize agenda items chronologically.
- Detect overlapping sessions.
- Edit and reorder activities.
- Generate printable agendas.

### 8. Task Management
- Create and manage event tasks.
- Assign tasks to team members.
- Set priorities and deadlines.
- Organize tasks using a Kanban board.
- Track task progress.
- Manage checklists.
- Identify overdue tasks.
- Monitor task completion.

### 9. Reports and Analytics
- Event performance reports.
- Guest registration reports.
- RSVP and attendance analysis.
- Vendor expense reports.
- Budget utilization reports.
- Planned versus actual spending.
- Task completion analytics.
- Event comparison.
- CSV and PDF report exports.

## Additional Features

- Public landing page.
- User registration and login.
- Session-based authentication.
- Protected application routes.
- User profile and settings.
- Notification center.
- Activity history.
- Responsive navigation.
- Search, filtering, and sorting.
- Form validation.
- Local file uploads.
- Reusable application components.

## Technology Stack

| Technology | Purpose |
|---|---|
| Python | Backend programming |
| Flask | Web application framework |
| Flask Blueprints | Modular application architecture |
| HTML5 | Application structure |
| CSS3 | Styling and responsive layouts |
| JavaScript | Interactive functionality |
| Bootstrap 5 | Responsive UI components |
| JSON | Local data persistence |
| LocalStorage | Browser-side preferences |
| ReportLab | PDF report generation, if included |

## Design System

EventSphere follows a premium editorial design direction.

**Color Palette**

| Color | Hex Code | Usage |
|---|---|---|
| Deep Burgundy | `#572B35` | Primary brand color |
| Muted Rose | `#A94D58` | Accent color |
| Warm Ivory | `#F4EBDD` | Background |
| White | `#FFFFFF` | Surface |
| Charcoal | `#252322` | Primary text |

**Typography:** Manrope

The interface emphasizes clear visual hierarchy, consistent spacing, refined components, responsive layouts, and accessible interactions.

## Project Structure

```text
EventSphere/
│
├── app.py
├── config.py
├── requirements.txt
│
├── routes/
│   ├── auth.py
│   ├── dashboard.py
│   ├── events.py
│   ├── guests.py
│   ├── seating.py
│   ├── vendors.py
│   ├── budgets.py
│   ├── schedules.py
│   ├── tasks.py
│   ├── reports.py
│   └── settings.py
│
├── services/
│   ├── storage.py
│   ├── event_service.py
│   ├── guest_service.py
│   ├── budget_service.py
│   └── report_service.py
│
├── data/
├── uploads/
│
├── templates/
│   ├── layouts/
│   ├── auth/
│   ├── dashboard/
│   ├── events/
│   ├── guests/
│   ├── seating/
│   ├── vendors/
│   ├── budgets/
│   ├── schedules/
│   ├── tasks/
│   ├── reports/
│   ├── settings/
│   └── landing.html
│
└── static/
    ├── css/
    ├── js/
    └── assets/
```

*The structure represents the intended application architecture. Individual files may vary depending on implementation.*

## Installation and Setup

### Prerequisites

- Python 3.10 or later
- pip
- Git
- A modern web browser

### 1. Clone the Repository

```bash
git clone <repository-url>
```

### 2. Navigate to the Project

```bash
cd EventSphere
```

### 3. Create a Virtual Environment

```bash
python -m venv venv
```

### 4. Activate the Virtual Environment

Windows Command Prompt:

```cmd
venv\Scripts\activate
```

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

### 5. Install Dependencies

```bash
pip install -r requirements.txt
```

### 6. Run the Application

```bash
python app.py
```

### 7. Open in Browser

```text
http://127.0.0.1:5000
```

The application runs locally on your computer.

## Data Storage

EventSphere uses local JSON files for data persistence.

Example storage files:

```text
data/
    users.json
    events.json
    guests.json
    seating.json
    vendors.json
    budgets.json
    expenses.json
    schedules.json
    tasks.json
    activities.json
    settings.json
```

The application does not require a traditional database.

Data is stored locally and remains available after restarting the application, provided the local data files are preserved.

## Security and Usage Notes

- Passwords should be stored using secure password hashing.
- Flask sessions manage authenticated access.
- Protected routes require authentication.
- Local authentication is intended for demonstration and development purposes.
- The application is not designed as a production-grade multi-user hosting system.
- Keep secret keys outside public source control.
- Back up local JSON files regularly.
- Local file storage has limitations for concurrent multi-user access.

## Application Highlights

- Nine integrated event management modules.
- Centralized event and guest records.
- Visual seating management.
- Vendor and financial tracking.
- Interactive event scheduling.
- Task and deadline management.
- Data-driven reports and analytics.
- Responsive user interface.
- Local execution without database services or external APIs.

## Project Goals

EventSphere demonstrates the development of a complete, modular event management application using Python and Flask.

The project focuses on practical full-stack development, reusable UI components, local data persistence, interactive dashboards, integrated business workflows, responsive design, and maintainable application architecture.

## Future Enhancements

- Advanced event templates.
- Enhanced seating visualization.
- Printable event documents.
- Additional analytics and reporting.
- Improved notification workflows.
- More event customization options.

## License

This project is intended for educational, portfolio, and demonstration purposes. Add an appropriate open-source license before distributing it publicly.
