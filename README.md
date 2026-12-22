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
