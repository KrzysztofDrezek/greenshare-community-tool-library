
# GreenShare Community Tool Library

**QH0640 — Contemporary Web Applications**  
**Individual University Coursework Project**  
**Southampton Solent University**

GreenShare is a responsive web application that allows users to discover, reserve and borrow equipment from community collection points.

The application was developed using Next.js, React, TypeScript, Tailwind CSS and Firebase. It supports two main user roles: **Worker** and **Administrator**.

Workers can search equipment, check availability, create reservations and manage their borrowing history. Administrators can manage collection points, equipment inventory, reservations and community equipment approvals.

The project implements the assessment requirements A–I, including an interactive Leaflet map and transactional inventory management.

**Assessment scope:** GreenShare uses fictional collection points, equipment brands and demonstration inventory. Rental prices are informational. No real payments are processed.

Borrowing reservations are restricted to **1, 2 and 3 February 2027**, as specified in the coursework brief.

---

## 1. Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 App Router | Application framework and server-side functionality |
| React 19 | Interactive user interfaces |
| TypeScript | Type safety and application structure |
| Tailwind CSS 4 | Responsive styling |
| Firebase Authentication | User authentication |
| Cloud Firestore | Equipment, reservations and application data |
| Firebase Admin SDK | Protected server-side database operations |
| Leaflet | Interactive collection-point maps |
| OpenRouteService | Optional walking and driving directions |
| Git and GitHub | Version control and development history |

The application uses React Client Components for interactive functionality and Next.js Server Actions for protected operations.

Firestore transactions protect reservation availability and inventory modifications.

---

## 2. Application Features

### 2.1 Public Equipment Catalogue

Visitors can browse the equipment catalogue without logging in.

Available features include:

- Search by equipment name, brand or model.
- Filter by Tool or Sustainability Equipment.
- Filter by detailed equipment category.
- Filter by collection point and location.
- Select an assessment date and pickup slot.
- View available quantities and daily borrowing prices.
- Open equipment details and begin a reservation.

Only active and approved equipment is publicly available for borrowing.

### 2.2 Worker Features

Authenticated Workers can:

- Create borrowing reservations.
- Select equipment, date, duration and quantity.
- Choose Morning (09:00) or Afternoon (17:00) pickup.
- View their own reservation history.
- Edit eligible reservations.
- Cancel eligible reservations.
- Receive notifications about administrative booking changes.
- Submit community-owned equipment for approval.
- Review inspection results and proposed borrowing prices.
- Accept or decline equipment valuations.

Worker accounts cannot access other Workers' private reservations or administrative operations.

### 2.3 Administrator Features

Administrators have a dedicated dashboard with direct access to:

- All Reservations.
- Equipment & Inventory.
- Collection Points.
- Equipment Approvals.

Administrative functionality includes:

- Viewing reservations across all Workers.
- Editing and cancelling eligible reservations.
- Creating and editing equipment.
- Managing inventory quantities and prices.
- Creating and editing collection points.
- Archiving equipment and collection points.
- Transferring equipment between locations.
- Reviewing community equipment submissions.
- Recording equipment inspection results.
- Approving or rejecting equipment listings.

Administrative operations are protected by server-side authentication and authorisation checks.

### 2.4 Inventory Transfers

GreenShare supports partial and complete transfers of company-owned equipment between collection points.

For example, if a location holds four drills and one is committed to a reservation, the Administrator may transfer up to three units.

Transfer validation considers the maximum simultaneous reservation commitment.

Compatible equipment at the destination is merged into the existing inventory record. Otherwise, a separate record is created.

Transfer history is stored in Firestore.

Community-owned equipment is excluded from ordinary company-stock transfers.

### 2.5 Collection Point Management

Administrators can create and edit collection points using:

- Collection point name.
- Address and city.
- UK postcode.
- Interactive Leaflet location picker.
- Address or postcode search.
- Draggable map marker.
- Manually adjustable latitude and longitude.

Collection-point coordinates are stored using Firestore GeoPoint values.

A collection point with active equipment or outstanding reservation obligations cannot be archived.

Historical, transferred or withdrawn equipment records do not independently prevent archival.

### 2.6 Interactive Leaflet Map

GreenShare uses Leaflet directly with React, without React-Leaflet or Google Maps.

The map provides:

- Collection-point markers.
- Compact and expanded map views.
- Equipment listings for each location.
- Click-based equipment selection.
- Morning/Afternoon availability for 1–3 February 2027.
- Direct Borrow actions.
- Automatic popup positioning.
- Scrollable equipment lists.
- Mouse-wheel zoom.
- Optional browser geolocation.
- Walking and driving route planning.

The optional routing feature uses OpenRouteService through a server-side API route.

Location permission is requested only when the user explicitly chooses to use their location.

---

## 3. Reservation and Availability Rules

GreenShare uses slot-based inventory calculations.

| Event | Time |
|---|---|
| Morning pickup | 09:00 |
| Afternoon pickup | 17:00 |
| Equipment return deadline | 15:00 on the day after the final paid rental day |
| Afternoon stock reavailability | From 17:00, subject to inventory validation |

Availability is calculated across the complete reservation period, including occupied return-day slots.

For example, equipment borrowed on 1 February cannot be reserved for collection on 2 February Morning if the first booking permits its return at 15:00.

The same equipment may become available for an Afternoon pickup at 17:00.

Reservation creation, editing and cancellation use Firestore transactions to prevent inconsistent stock allocations.

Client-side availability displays are informational. The server performs authoritative validation before accepting changes.

---

## 4. System Requirements

To run GreenShare locally, the following are required:

- Windows, macOS or Linux.
- Node.js 24 or a compatible supported version.
- npm (included with Node.js).
- An internet connection.
- A modern web browser.
- Access to the configured Firebase demonstration environment.

The project was developed and tested using:

- Node.js v24.23.0.
- Next.js 16.4.6.
- Visual Studio Code.
- Windows PowerShell.

Git is **not required** to run the application from the submitted ZIP.

---

## 5. Installation from the Submitted ZIP

The application can be installed locally from the supplied source archive.

### Step 1 — Install Node.js

Download and install Node.js from:

https://nodejs.org/

npm is installed automatically with Node.js.

Open a terminal and verify the installation:

```powershell
node --version
npm --version
```

Both commands should display their installed version numbers.

### Step 2 — Extract the ZIP

Extract the submitted GreenShare archive into a local directory.

For example:

```text
C:\GreenShare
```

Open the extracted folder in Visual Studio Code or another terminal.

The terminal must be opened in the project root containing:

```text
package.json
package-lock.json
src/
```

### Step 3 — Install Dependencies

Run:

```powershell
npm install
```

This installs the project's dependencies, including Next.js, React, Firebase and Leaflet.

An internet connection is required during installation.

The submitted archive does not include `node_modules` or `.next`.

These directories are generated during installation and application execution.

### Step 4 — Configure Firebase

Complete the Firebase configuration described in Section 6.

The Firebase client configuration and Firebase Admin credentials must refer to the same project.

### Step 5 — Start the Application

Run:

```powershell
npm run dev
```

Open:

http://localhost:3000

The GreenShare homepage should appear.

Sign in using the supplied demonstration account credentials.

To stop the server, press `Ctrl+C` in the terminal.

### Optional Production Build

The following commands can be used to verify and start a production build:

```powershell
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

Stop the development server before running `npm run start` if port 3000 is already occupied.

---

## 6. Firebase Configuration

GreenShare uses the Firebase project:

`greenshare-community-library`

The demonstration environment includes existing equipment, collection points, user profiles and reservations.

A fresh installation connects to the configured Firestore database. It does not automatically create an empty database.

### 6.1 Firebase Client Configuration

The application reads its Firebase web configuration from `.env.local`, located in the project root.

The required variable names are:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=<firebase-web-api-key>
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=<firebase-auth-domain>
NEXT_PUBLIC_FIREBASE_PROJECT_ID=greenshare-community-library
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=<firebase-storage-bucket>
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=<firebase-messaging-sender-id>
NEXT_PUBLIC_FIREBASE_APP_ID=<firebase-web-app-id>
```

Replace placeholder values with the authorised Firebase configuration supplied for the assessment.

These variable names correspond to `src/lib/firebase.ts`.

### 6.2 Firebase Admin SDK

Protected server operations use the Firebase Admin SDK.

The application expects a service-account JSON file at:

```text
<project-root>/firebase-service-account.json
```

The Admin SDK initialisation is implemented in:

```text
src/lib/firebase-admin.ts
```

The service account must belong to the same Firebase project identified by `NEXT_PUBLIC_FIREBASE_PROJECT_ID`.

This credential provides privileged database access and must be handled securely.

It must not be published in the public GitHub repository.

For assessment, valid server credentials must be supplied through an authorised and appropriately protected method.

### 6.3 Optional Routing Configuration

Walking and driving directions use OpenRouteService.

If routing is required, configure:

```env
OPENROUTESERVICE_API_KEY=<openrouteservice-api-key>
```

This variable is server-side only and must not use the `NEXT_PUBLIC_` prefix.

If the routing API is unavailable, the main equipment and reservation functions can still operate.

### 6.4 Important Configuration Notes

- Firebase Authentication must be enabled.
- Cloud Firestore must be accessible.
- Demonstration account profiles must exist in Firestore.
- Firebase client and Admin credentials must refer to the same project.
- The application requires internet access for Firebase and external mapping services.
- Do not publish Firebase Admin private keys or routing secrets.

---

## 7. Demonstration Accounts

GreenShare uses three demonstration accounts.

| Account | Role | Purpose |
|---|---|---|
| Administrator | admin | Administrative and inventory testing |
| Worker 1 | worker | Reservation and account testing |
| Worker 2 | worker | Independent Worker and availability testing |

Authentication is managed by Firebase Authentication.

Application roles are stored in the corresponding Firestore user profiles.

### Login Credentials

Valid account credentials are provided privately with the authorised assessment materials.

The public GitHub repository does not contain demonstration passwords.

To sign in:

1. Open http://localhost:3000.
2. Select Login.
3. Enter the supplied username/email and password.
4. Select Sign In.

The application also includes demonstration account selection controls in the login interface.

Administrator privileges cannot be assigned through public registration.

---

## 8. Suggested Assessment Walkthrough

The following sequence demonstrates the main requirements.

### 8.1 Public Visitor

1. Open the homepage without logging in.
2. Search for equipment.
3. Filter by Tool or Sustainability Equipment.
4. Select a collection point.
5. Choose a permitted date and pickup slot.
6. Inspect equipment availability.
7. Open the collection-point map.

### 8.2 Worker

1. Sign in as Worker 1.
2. Select an available equipment item.
3. Open the borrowing form.
4. Choose the reservation date, duration, slot and quantity.
5. Accept the borrowing terms.
6. Confirm an eligible reservation.
7. Open My Reservations.
8. Review the reservation details.
9. Edit or cancel an eligible reservation.

The application enforces stock and reservation validation before confirming changes.

### 8.3 Administrator

1. Sign in using the Administrator account.
2. Open the Administrator Dashboard.
3. Select All Reservations.
4. Review reservations belonging to different Workers.
5. Open Equipment & Inventory.
6. Inspect equipment quantities and transfer restrictions.
7. Open Collection Points.
8. Review the interactive location picker.
9. Open Equipment Approvals.
10. Inspect the community equipment approval workflow.

Administrative stock transfers and archival operations modify the connected demonstration database.

Only perform live changes when appropriate for the assessment.

### 8.4 Leaflet Map

1. Open the collection-point map.
2. Select a location marker.
3. Review the equipment list.
4. Click a product.
5. Inspect Morning/Afternoon availability.
6. Use the Borrow link.
7. Optionally expand the map.
8. Optionally enable location access and route planning.

---

## 9. Testing and Validation

GreenShare was validated using static checks, automated tests, Firestore integration tests and manual role-based testing.

### 9.1 TypeScript

```powershell
npx tsc --noEmit
```

### 9.2 ESLint

```powershell
npm run lint
```

### 9.3 Production Build

```powershell
npm run build
```

The recorded final validation completed successfully using Next.js 16.4.6.

### 9.4 Automated Slot Availability Tests

```powershell
node --test .\tests\availability-slots.test.mjs
```

Recorded result:

- Tests: 5.
- Passed: 5.
- Failed: 0.

The tests cover slot occupancy, return-day availability, Morning/Afternoon conflicts and permitted assessment dates.

### 9.5 Collection Point Integration Preflight

```powershell
node .\tests\test-h004-collection-points.cjs
```

This performs a read-only preflight check.

Recorded result:

`PREFLIGHT PASS: NO WRITES.`

### 9.6 Firestore Integration Testing

Additional integration tests were used to verify:

- Concurrent booking attempts for the last available unit.
- Morning/Afternoon reservation conflicts.
- Partial inventory transfers.
- Complete inventory transfers.
- Protection of reserved equipment.
- Collection-point archival rules.
- Historical record preservation.
- Test fixture cleanup.

The CON-002 booking tests and H-004 inventory tests passed in their recorded executions.

**Warning:** Integration tests with write or confirmation flags modify Firestore and should not be run against a shared assessment environment without permission.

### 9.7 Manual Verification

Manual checks included:

- Worker and Administrator authentication.
- Role-specific navigation.
- Equipment searching and filtering.
- Reservation creation, editing and cancellation.
- Administrator inventory management.
- Stock merging following transfers.
- Collection-point administration.
- Leaflet maps and availability popups.
- Clean local installation using `npm install`.

A successful test does not establish that every possible failure or concurrency scenario has been tested.

Further details are recorded in:

`docs/AE2_Development_Log.md`

---

## 10. Project Structure

```text
greenshare/
|
|-- docs/
|   |-- AE2_Development_Log.md
|
|-- src/
|   |-- actions/
|   |   |-- reservations.ts
|   |   |-- cancel-reservation.ts
|   |   |-- transfer-stock.ts
|   |   |-- other protected Server Actions
|   |
|   |-- app/
|   |   |-- admin/
|   |   |-- api/
|   |   |   |-- availability/
|   |   |   |-- map-availability/
|   |   |   |-- route/
|   |   |-- borrow/
|   |   |-- login/
|   |   |-- my-account/
|   |   |-- my-equipment/
|   |   |-- my-reservations/
|   |   |-- register/
|   |
|   |-- components/
|   |   |-- AuthNavigation.tsx
|   |   |-- LibraryMap.tsx
|   |   |-- other UI components
|   |
|   |-- lib/
|       |-- firebase.ts
|       |-- firebase-admin.ts
|       |-- availability-slots.ts
|       |-- slot-inventory-server.ts
|
|-- tests/
|   |-- availability-slots.test.mjs
|   |-- concurrent-reservations-slots.cjs
|   |-- test-h004-collection-points.cjs
|
|-- package.json
|-- package-lock.json
|-- next.config.ts
|-- README.md
```

Some configuration files and credentials are intentionally excluded from public version control.

---

## 11. Security and Data Handling

GreenShare uses role-based access control and server-side validation.

Important security decisions include:

- Firebase Authentication manages user identity.
- Firestore profiles identify Worker and Administrator roles.
- Protected Server Actions verify permissions.
- Workers can access only their own private reservations.
- Inventory changes use Firestore transactions.
- Public catalogue queries expose approved equipment.
- Firebase Admin credentials remain server-side.
- Optional browser location access requires user permission.

The demonstration environment uses fictional equipment and location data.

No real payment-card information is collected or processed.

External map, geocoding and routing services may have availability or request limits.

---

## 12. Known Limitations

GreenShare is an academic demonstration application rather than a production equipment-rental service.

The following limitations apply:

- Collection point details and equipment brands are fictional.
- Physical collection and returns are not verified through real-world hardware.
- The borrowing calendar is restricted to the assessment dates.
- Routing and geocoding depend on external services.
- A comprehensive accessibility audit has not been completed.
- Automated concurrency tests cover specific scenarios rather than every possible race condition.
- The application does not process real payments.

These limitations are discussed in the AE2 technical report.

---

## 13. Version Control and Documentation

Public GitHub repository:

https://github.com/KrzysztofDrezek/greenshare-community-tool-library

The repository contains incremental implementation commits covering authentication, reservations, inventory management, maps, testing and documentation.

The development history and verification evidence are recorded in:

`docs/AE2_Development_Log.md`

The AE1 Analysis & Design Report and AE2 Technical Report are separate assessment documents.

The AE2 Technical Report must be submitted separately from the source-code ZIP, in accordance with the assessment brief.

---

## 14. Assessment Submission Notes

The source archive should contain the application code, required project configuration instructions and this README.

The submitted ZIP should not contain:

- `node_modules`
- `.next`
- Local database backups
- Temporary test output
- Publicly exposed private keys

The assessor must receive valid demonstration login details and authorised access to the configured Firebase environment.

The application was successfully installed and run from a separate clean project copy.

**Project:** GreenShare Community Tool Library  
**Module:** QH0640 — Contemporary Web Applications  
**Assessment:** AE2 — Implementation and Technical Report
