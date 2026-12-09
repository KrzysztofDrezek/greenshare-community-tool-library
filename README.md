GreenShare Community Tool Library
QHO640 — Contemporary Web Applications | Individual coursework application

GreenShare is a responsive community equipment-sharing application built with Next.js (App Router), React, TypeScript, Tailwind CSS 4 and Firebase. Visitors can browse equipment at collection points; authenticated Workers can reserve and manage borrowing; Administrators manage the equipment catalogue, collection points, reservations and inventory transfers.
Assessment/demo scope: Collection point names, product brands and inventory are fictional. Prices are informational; no payments are processed. Borrowing dates in the assessment are restricted to 1–3 February 2027.

Technology
- Next.js 16 App Router and React, with TypeScript
- Tailwind CSS 4
- Firebase Authentication, Cloud Firestore and Firebase Admin SDK
- Leaflet directly (without React-Leaflet or Google Maps)
- OpenRouteService for optional walking/driving directions
- Git and GitHub for version control
What the application does
Feature	Worker / visitor	Administrator
Public equipment catalogue	Search by equipment type, detailed category, collection point and assessment date	Browse available catalogue
Borrowing	Reserve a quantity with a date and pickup slot (Morning 09:00 / Afternoon 17:00)	View and manage all reservations
Reservations	View history and details; edit/cancel eligible own reservations	Edit/cancel eligible reservations across Workers
Equipment	Submit community-owned items for inspection and valuation	Inspect, approve, price, create, edit and archive inventory
Stock management	See availability for permitted dates and slots	Transfer all or part of GreenShare-owned stock between locations, respecting reservations
Collection points	Explore locations and borrowing options	Create, edit, locate on a map and archive eligible points
Map	Explore equipment by location and slot availability; optional GPS and directions	Locate collection points by address/postcode or a draggable Leaflet marker


The booking and stock operations use Firestore transactions and server-side authorisation. A collection point with active inventory cannot be archived; historical or retired equipment records do not by themselves block archival. Unfulfilled reservations must also be respected.
Prerequisites
- Node.js 24 (development environment verified with Node.js v24.23.0); npm included
- A tool to extract .zip archives (Windows built-in extraction is sufficient)
- Access to the configured Firebase project greenshare-community-library and its enabled Authentication/Firestore services
- A Firebase client configuration for that project
- Server-side Firebase Admin credentials provided securely by the project owner for an authorised test environment
- An OpenRouteService API key to test optional route planning
The application has been validated locally using npx tsc --noEmit, npm run lint and npm run build.
Installation from the submitted ZIP (assessor instructions)
1. Install Node.js 24 LTS or a compatible Node.js 24 release from https://nodejs.org/. npm is included with Node.js; it does not need to be installed separately.
2. Extract the submitted GreenShare ZIP into a local folder, for example C:\GreenShare.
3. Open PowerShell (or the VS Code terminal) in the extracted project folder — the folder containing package.json.
4. Verify that Node.js and npm are installed:
node --version
npm --version
5. Install project dependencies:
npm install
This reads package.json and installs the dependencies into a new node_modules folder. The ZIP deliberately does not contain node_modules or .next; npm creates the former during installation and Next.js creates the latter when building/running the application. An internet connection is required to download dependencies.

Important: npm install installs the project's packages, not Node.js/npm itself. Install Node.js first. If PowerShell does not recognise node or npm, reopen the terminal after installing Node.js.

Then complete the Firebase configuration below before starting the application.
Firebase configuration (required)
Create .env.local in the project root. The public Firebase web app settings must refer to the same Firebase project as the Admin credentials. The following are the conventional Firebase client variables; confirm their exact names in the project's Firebase client initialisation before use:
NEXT_PUBLIC_FIREBASE_API_KEY=<firebase-web-api-key>
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=<firebase-auth-domain>
NEXT_PUBLIC_FIREBASE_PROJECT_ID=greenshare-community-library
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=<firebase-storage-bucket-if-used>
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=<firebase-messaging-sender-id>
NEXT_PUBLIC_FIREBASE_APP_ID=<firebase-web-app-id>
OPENROUTESERVICE_API_KEY=<openrouteservice-api-key-for-optional-routing>
Required server credential: the Firebase Admin module expects a valid, matching service-account JSON file at:
<project-root>/firebase-service-account.json
The service account's project_id must match NEXT_PUBLIC_FIREBASE_PROJECT_ID. Place it there only in the authorised local test environment. Never commit it, paste its contents into a report, upload it to a public repository, or include a live service-account key in a distributable ZIP. The project owner must provide authorised assessor access by a secure route.

OPENROUTESERVICE_API_KEY is server-only; do not prefix it with NEXT_PUBLIC_. Directions are optional, while Firebase connectivity is essential for authentication and data-backed functionality.

Check that local secrets are excluded by .gitignore:
git check-ignore .env.local firebase-service-account.json
If either path is not ignored, do not commit or push until .gitignore is corrected.
Demo accounts and access
The demonstration environment has one Administrator account and two Worker accounts. Authentication uses Firebase Authentication; roles are stored in the matching Firestore users/{uid} profiles.
Account	Username / email	Password	Role
Administrator	Provide securely to assessor	Provide securely to assessor	admin
Worker 1	Provide securely to assessor	Provide securely to assessor	worker
Worker 2	Provide securely to assessor	Provide securely to assessor	worker


Before submission: Replace these access instructions with an approved way for the assessor to obtain valid demo credentials. Do not publish passwords in a public GitHub README. Existing demo accounts and Firestore records are needed to exercise the full workflow; an empty Firebase project will not contain the example catalogue or users.
Start the application locally
In the extracted project folder, after installing dependencies and configuring Firebase:
npm run dev
Open http://localhost:3000 in a browser. Leave the terminal running while using GreenShare; press Ctrl+C to stop the server.

The minimum assessor workflow is: extract ZIP → install Node.js (if necessary) → npm install → configure Firebase → npm run dev → open localhost:3000.

To perform an optional production build check:
npx tsc --noEmit
npm run lint
npm run build
npm run start
Stop the development server before npm run start if port 3000 is already occupied. npm run start serves the production build generated by npm run build.
Suggested assessor walkthrough
1. Anonymous browsing: open the homepage, filter by Tool or Sustainability Equipment, a collection point and a date; inspect the available stock.
2. Leaflet: select a collection point marker, click a product, review Morning/Afternoon availability for 1–3 February 2027 and follow its Borrow link. Expand the map if desired.
3. Worker: sign in as Worker 1; inspect My Reservations, create an eligible test booking, then check its history or edit/cancel options. Avoid changing records required for other test cases.
4. Administrator: sign in as Administrator and open the Dashboard; inspect All Reservations, Equipment & Inventory, Collection Points and Equipment Approvals.
5. Inventory management: inspect the Transfer Stock interface; it limits transferable stock to protect existing reservations. Do not run a live transfer unless the test dataset is intended to be modified.
6. Location administration: the Add/Edit Collection Point form supports address/postcode lookup, a clickable/draggable Leaflet pin and manually editable coordinates.
7. Optional navigation: explicitly allow browser location access and request walking or driving directions to a collection point; this depends on the external routing service.
Testing and validation
Core checks:
npx tsc --noEmit
npm run lint
npm run build
The development log (docs/AE2_Development_Log.md) records functional tests and the observed Firestore integration results, including:
- Slot-based availability calculation and competing reservations (CON-002A / CON-002B)
- Administrator inventory transfers (partial, full and reservation-protected)
- Collection-point archival and transfer integration test (H-004), including fixture cleanup
- Manual verification of stock merging after a return transfer
- Worker/Admin interface and Leaflet interactions
Caution: Integration tests with an explicit --apply mode write to Firestore. Do not execute them against shared assessment data without reviewing their fixtures, authentication, permissions and cleanup behaviour. Some require working demo credentials and the local Admin SDK key.
Project structure
src/
  actions/             # Protected server actions, reservations and inventory
  app/                 # Next.js App Router pages and API routes
    admin/             # Administrator screens
    api/availability/  # Availability query
    api/map-availability/ # Read-only map availability
    api/route/         # Routing API integration
  components/          # UI components including LibraryMap
  lib/                 # Firebase, auth and stock availability utilities
tests/                 # Automated tests and Firestore integration scenarios
docs/
  AE2_Development_Log.md
Security and data notes
- Access to administrative functions is enforced by server-side authorisation, not merely hidden UI links.
- Workers can manage their own reservations; Administrators can manage wider library records.
- Firestore transactions protect stock allocations in the tested concurrent reservation scenarios.
- No credit card processing or real payments are implemented.
- Coordinates and fictional addresses are demonstration data, not verified physical pickup facilities.
- External geocoding, map tiles and routing providers may be subject to internet access, terms of use and rate limits.
Version control
Public source repository: https://github.com/KrzysztofDrezek/greenshare-community-tool-library

The development log documents implementation milestones, defects, fixes and test evidence. The technical AE2 report is submitted separately from the application source archive.
Maintainer note: Before submission, test an extracted ZIP in a separate folder, supply authorised local Firebase configuration and credentials, run npm install and npm run dev, then perform the assessor walkthrough. Do not package node_modules, .next, local backups or private service-account keys. Keep the existing GitHub repository as version-control evidence, not as an installation prerequisite.