GreenShare — AE2 Development Log
Project Information
- Project: GreenShare Community Tool Library
- Module: Contemporary Web Applications
- Module code: QH0640
- Framework: Next.js App Router, React, TypeScript
- Styling: Tailwind CSS 4
- Authentication: Firebase Authentication
- Database: Cloud Firestore
- Administrative tooling: Firebase Admin SDK
- Version control: Git and GitHub
- Development environment: Visual Studio Code, Windows, PowerShell
- Project type: Individual academic demonstration application
- Development period: November 2026 – February 2027
- AE2 submission deadline: 5 February 2027, 16:00
- Log last updated: 3 December 2026
- Date convention: exact dates where confirmed; date ranges where the precise day requires Git verification.
Development Approach
GreenShare follows an iterative development approach.

Each development stage involves:
1. Identifying the relevant requirements.
2. Analysing the expected user interactions.
3. Selecting appropriate application components.
4. Implementing the functionality.
5. Performing TypeScript and ESLint checks.
6. Testing the feature in the browser.
7. Investigating and resolving identified defects.
8. Recording design decisions and verification results.
9. Creating logical Git commits at tested development milestones.
The implementation is developed alongside the AE1 analysis and design
report to maintain consistency between the proposed architecture
and the working application.

Completed demonstration functionality is distinguished from
production-ready functionality.

Technical limitations are documented rather than concealed.
Development History
DEV-001 — Initial Project Setup
Date: 15 November 2026

Status: Completed

The Next.js application was initialised using TypeScript,
Tailwind CSS and the App Router.

The application was tested locally using:

npm run dev

A public GitHub repository was established to support incremental
version control and document the development process.
Issue encountered
The original project directory name contained uppercase characters,
which prevented Next.js project initialisation.
Resolution
The project directory was renamed using lowercase characters.
Verification
- Application initialisation: PASS
- Local development server: PASS
- Git repository configuration: PASS
- Initial commit and push: PASS
DEV-002 — Firebase SDK Installation and Dependency Audit
Date: 15 November 2026

Status: Firebase integration completed; dependency security review open

A Firebase project named greenshare-community-library was created
using the Spark plan.

The web application was registered as GreenShare Web App.

The Firebase JavaScript SDK was installed using:

npm install firebase
Issues encountered
npm reported:
- Deprecated transitive dependencies.
- Node.js engine compatibility warnings.
- Twelve reported vulnerabilities:
  - Eight moderate.
  - Four high.
Investigation
The following commands were used:
- npm audit
- npm ls
- npm audit fix --dry-run
The investigation identified advisories involving:
- @grpc/grpc-js
- minimatch
- Related Firebase and ESLint dependency chains
The development environment used Node.js 22.22.3 during the
investigation.

Some installed dependencies indicated compatibility requirements
for a newer Node.js version.
Decision
Forced dependency upgrades were not applied because npm proposed
potentially incompatible major-version changes.
Remaining limitation
The current dependency tree requires a fresh security audit
before final deployment.

The installation of Firebase Admin SDK may have changed
the dependency tree since the initial investigation.
Verification
- Firebase SDK installation: PASS
- Dependency audit performed: PASS
- Dependency tree inspected: PASS
- Dry-run upgrade assessment: PASS
- Forced incompatible updates avoided: PASS
DEV-003 — Firebase Authentication and Login Interface
Date: 15 November 2026

Status: Completed

Three demonstration accounts were created using Firebase Authentication:
- One Administrator.
- Two Workers.
Corresponding Firestore user profiles were created using Firebase
Authentication UIDs as document identifiers.

The login interface includes:
- Username or email input.
- Password input.
- Authentication feedback.
- Demonstration account selection.
- Automatic demonstration credential population.
Authentication credentials are managed by Firebase Authentication.

Application passwords are not manually compared against Firestore data.
Verification
- Administrator authentication: PASS
- Worker 1 authentication: PASS
- Worker 2 authentication: PASS
- Demonstration account selection: PASS
Initial limitation
The initial implementation displayed authentication feedback without
integrating the session into the homepage.

This limitation was addressed in subsequent development stages.
DEV-004 — Firestore User Profiles and Role Identification
Date: 15 November 2026

Status: Completed

The authentication process was extended to retrieve user profiles
from Cloud Firestore.

The application checks:
- Authenticated Firebase UID.
- Profile document existence.
- Username.
- Assigned role.
- Active account status.
Two roles were defined:
- admin
- worker
New public accounts receive the worker role.

Administrative privileges cannot be selected through the public
registration interface.
Security decision
Authentication and authorisation are treated as separate responsibilities.

Firebase Authentication identifies the user.

Firestore profiles identify the user's application role.

Administrative operations must independently verify permissions
on the server.
Verification
- Administrator role identification: PASS
- Worker 1 role identification: PASS
- Worker 2 role identification: PASS
- Firestore profile retrieval: PASS
- Logout functionality: PASS
- TypeScript validation: PASS
Limitation
Client-side role checks improve the interface but do not provide
authoritative protection for server-side operations.

Administrative equipment operations were subsequently implemented
using server-side verification.
DEV-005 — Public Homepage and Promotional Catalogue
Date: 16 November 2026

Status: Completed

A public GreenShare homepage was implemented with:
- Responsive navigation.
- Promotional carousel.
- Automatic slide rotation.
- Manual carousel controls.
- Equipment listings.
- Daily borrowing prices.
- Equipment search.
- Category filtering.
- Service information.
- About section.
- Contact information.
- Login and registration navigation.
The homepage allows visitors to explore available equipment
without authenticating.
Design decision
The initial login-first design was replaced with public browsing.

Authentication is required when users attempt protected operations
rather than merely viewing equipment.
Issue encountered
Visual Studio Code reported Tailwind CSS warnings involving:
- bg-gradient-to-br
- bg-gradient-to-r
Resolution
The affected classes were replaced with Tailwind CSS 4 equivalents:
- bg-linear-to-br
- bg-linear-to-r
Verification
- Homepage navigation: PASS
- Promotional carousel: PASS
- Category filtering: PASS
- Search interaction: PASS
- Tailwind class corrections: PASS
DEV-006 — Collection Point Data Model
Date: 16 November 2026

Status: Completed

The initial single-library concept was expanded into a network
of physical collection points.

Seven fictional collection points were created in Firestore.

Collection:

libraries

Distribution:
- Leeds: 3 collection points.
- Manchester: 3 collection points.
- Sheffield: 1 collection point.
Document identifiers:
- LDS-001
- LDS-002
- LDS-003
- MAN-001
- MAN-002
- MAN-003
- SHF-001
Each collection point includes:
- Name.
- Address.
- City.
- Postcode.
- Geographical coordinates.
- Active status.
The geographical field is named location and uses
Firestore's native GeoPoint type.
Design decision
Collection points represent individual physical locations
rather than cities.

This enables equipment collection, return and inventory tracking
to reference specific branches.
Verification
- Seven Firestore location documents: PASS
- GeoPoint fields: PASS
- Public location retrieval: PASS
- City filtering: PASS
- Collection point selection: PASS
Note
The collection point names and addresses are fictional.

Coordinates are approximate demonstration locations.
DEV-007 — Equipment Ownership and Inspection Requirements
Date: 16 November 2026

Status: Design completed; implemented and verified in DEV-016–DEV-018

Two equipment ownership models were defined:
- greenshare
- community
GreenShare-owned equipment may be returned to another authorised
collection point.

Privately owned community equipment must be returned to its
original collection point.

A multi-stage approval workflow was designed:
1. Worker submits equipment.
2. Administrator reviews the submission.
3. Administrator requests physical equipment deposit.
4. Equipment is received at a GreenShare collection point.
5. Physical functionality and safety checks are performed.
6. Equipment receives condition grade A, B or C.
7. Administrator evaluates the proposed borrowing price.
8. Owner accepts or declines the valuation.
9. Accepted and approved equipment becomes publicly available.
Approval states include:
- submitted
- awaiting_deposit
- under_inspection
- awaiting_owner_approval
- approved
- rejected
- withdrawn
- inactive
Design rationale
Allowing privately owned equipment to become available immediately
after submission was considered insufficient.

Self-reported condition may not accurately reflect functionality,
physical damage or safety.

The staged workflow improves:
- Equipment quality control.
- Borrower safety.
- Owner accountability.
- Pricing transparency.
- Administrative oversight.
Implementation update
The complete demonstration submission, inspection, valuation
and publication workflow was subsequently implemented.

See DEV-016, DEV-017 and DEV-018.
DEV-008 — Revised Equipment Categories and Battery Model
Date: 16 November 2026

Status: Data model completed

The equipment model was extended to support six categories:
- Power Tools.
- Garden Equipment.
- Generators.
- Compressors.
- Batteries & Chargers.
- Solar & Energy.
Subcategories identify more specific equipment types.

Supported power sources include:
- Battery.
- Corded.
- Petrol.
- Diesel.
- Solar.
- Manual.
Battery-powered equipment may reference a shared battery platform.

Batteries and chargers are treated as separately rentable
equipment records.

This supports independent:
- Inventory quantities.
- Borrowing prices.
- Equipment identifiers.
- Collection locations.
- Compatibility checks.
Design decision
A Worker may borrow a cordless tool without a battery or charger
when compatible accessories are already available.
Demonstration data
Fictional manufacturer names were introduced, including:
- Makiro.
- Borsh.
- DeVolt.
- Millwork.
These names represent demonstration products rather than
real manufacturers.
Remaining limitation
Transactional multi-item reservations have not yet been implemented.
DEV-009 — Automated Firestore Equipment Seeding
Date: 16 November 2026

Status: Completed

Manual equipment creation through Firebase Console was considered
inefficient for establishing a demonstration catalogue.

A Node.js seeding script was introduced:

scripts/seed-equipment.mjs

The script uses Firebase Admin SDK.

Twelve fictional equipment documents were imported into Firestore.

The demonstration catalogue includes:
- Cordless drills.
- Impact drivers.
- Corded power tools.
- Garden equipment.
- Generator.
- Compressor.
- Battery.
- Charger.
- Solar equipment.
Equipment documents contain:
- Name and description.
- Fictional brand and model.
- Category and subcategory.
- Power source.
- Battery platform.
- Daily rental price in pence.
- Stock quantity.
- Collection point.
- Ownership.
- Condition grade.
- Approval status.
- Timestamps.
Safety measures
The script supports preview-only execution.

Writes require the explicit --apply argument.

Existing identifiers are checked to reduce accidental overwriting.

Firestore batch operations are used for the import.
Credential management
Firebase administrative credentials are stored outside the
Git repository.

The private service-account key is not included in project code.
Verification
- Preview mode: PASS
- Product import: PASS
- Twelve equipment documents created: PASS
- Firestore product fields inspected: PASS
DEV-010 — Public Firestore Catalogue Integration
Date: 16 November 2026

Status: Completed

The homepage was integrated with the Firestore equipment collection.

Public equipment queries use:
- active == true
- approvalStatus == "approved"
Firestore security rules restrict public access to approved
and active equipment.

The catalogue supports:
- Live equipment retrieval.
- Search by name.
- Search by brand and model.
- Description search.
- Category filtering.
- City filtering.
- Collection point filtering.
- Daily price display.
- Condition grading.
- Power source information.
- Battery platform details.
- Collection point information.
Verification
- Firestore catalogue retrieval: PASS
- Category filtering: PASS
- Location filtering: PASS
- Homepage integration: PASS
- TypeScript validation: PASS
Limitation
Displayed stock currently represents total inventory.

Date-specific available capacity will be calculated during
reservation implementation.
DEV-011 — Shared Reservation Calculation Utilities
Date: 16 November 2026

Status: Implemented; reservation integration pending

A reservation utility module was introduced:

src/lib/reservation-utils.ts

The module provides reusable calculations and validation
helpers for:
- Available stock.
- Requested quantities.
- Accessory compatibility.
- Daily rental prices.
- Multi-item totals.
- Equipment eligibility.
- Return location restrictions.
- Reservation selection validation.
Prices are represented as integer pence to avoid unnecessary
floating-point currency errors.
Verification
- TypeScript validation: PASS
Important limitation
These calculations do not provide authoritative booking protection.

Reservation creation and modification require trusted
server-side operations and Firestore transactions.

No operational reservation workflow has yet been completed.
DEV-012 — Persistent Authentication Context
Date: 16 November 2026

Status: Completed

A shared React authentication context was implemented:

src/lib/auth-context.tsx

The context uses Firebase Authentication's
onAuthStateChanged observer.

It provides:
- Authenticated Firebase user.
- Firestore user profile.
- Username.
- Assigned role.
- Loading state.
- Authentication errors.
- Logout function.
The provider was integrated into:

src/app/layout.tsx

Application metadata was updated to use GreenShare branding.
Issue encountered
After successful authentication, the homepage continued showing
public login controls.
Cause
The homepage was not consuming the shared authentication context.
Resolution
Homepage navigation and equipment interactions were connected
to the shared authentication state.
DEV-013 — Login Redirect and Session Management
Date: 16 November 2026

Status: Completed

The login interface was updated to recognise authenticated sessions.

Authenticated users opening /login are redirected to the homepage.

The application waits for Firebase session verification before
deciding whether to show the login form.
Issue encountered
An authenticated user could open the login page in another tab
and authenticate as a different demonstration account without
first signing out.
Resolution
The login interface was updated to:
- Wait for authentication state resolution.
- Identify existing authenticated sessions.
- Redirect authenticated users.
- Prevent display of the login form during session checks.
A visible logout control was retained.
Verification
- Login redirect: PASS
- Session persistence: PASS
- Existing session detection: PASS
- Logout: PASS
- Switching between demonstration accounts: PASS
- TypeScript validation: PASS
Observation
The Next.js development indicator was visible in the browser.

This was identified as development tooling rather than
an application defect.
DEV-014 — Authenticated Homepage Navigation
Date: 16 November 2026

Status: Completed

A reusable navigation component was introduced:

src/components/AuthNavigation.tsx

Anonymous visitors receive authentication and registration links.

Authenticated users see:
- Username.
- Assigned role.
- Avatar.
- Account dropdown.
- Logout control.
Navigation options depend on the authenticated user's role.

Worker accounts can access equipment management.

Administrator accounts can access equipment approvals.
Verification
- Administrator identification: PASS
- Worker identification: PASS
- Logout: PASS
- Account switching: PASS
- Session persistence: PASS
- Homepage integration: PASS
- TypeScript validation: PASS
DEV-015 — Public Worker Registration and Role-Based Navigation
Date: 17–18 November 2026

Status: Completed — functional verification passed

Public account registration was implemented using Firebase Authentication
and Cloud Firestore.

Newly registered users are assigned the worker role automatically.

Administrative privileges cannot be selected during registration.

The registration process creates a Firebase Authentication account
and a corresponding Firestore user profile.

The navigation component was extended with an account dropdown
containing role-specific options.

Workers can access equipment submissions.

Administrators can access the equipment approval interface.
Technical decisions
- Firebase Authentication manages credentials.
- Firestore stores usernames, roles and account status.
- Navigation reflects the authenticated user's role.
- Protected operations verify permissions on the server.
Verification
- Registration interface: PASS
- Worker role assignment: implemented
- Worker navigation: PASS
- Administrator navigation: PASS
- Account switching: PASS
- Logout: PASS
- TypeScript validation: PASS
- ESLint validation: PASS
Limitation
A complete account management interface remains to be implemented.
DEV-016 — Community Equipment Submission
Date: 18 November 2026

Status: Completed — functional verification passed

A Worker equipment submission interface was implemented:

src/app/my-equipment/page.tsx

Workers may submit privately owned equipment for consideration
by GreenShare administrators.

The form records:
- Equipment name.
- Description.
- Brand and model.
- Category and subcategory.
- Power source.
- Battery platform.
- Battery inclusion.
- Collection point.
- Quantity.
- Proposed daily borrowing price.
Prices are stored as integer pence.

Submitted equipment receives:
- ownership: "community"
- approvalStatus: "submitted"
- active: false
Workers cannot directly approve their own listings.

Firestore security rules permit restricted submission creation
while preventing unauthorised administrative changes.
Issue encountered
ESLint reported synchronous React state updates inside an Effect.

The warning concerned the react-hooks/set-state-in-effect rule.
Resolution
The effect logic was revised to remove unnecessary synchronous
state updates and avoid cascading renders.
Verification
- Equipment submission form: PASS
- Firestore document creation: PASS
- Owner-specific equipment list: PASS
- Initial submission status: PASS
- TypeScript validation: PASS
- ESLint validation: PASS
Demonstration evidence
Worker 2 submitted a fictional Makiro cordless drill
with a requested borrowing price of £12.00 per day.
DEV-017 — Administrative Review and Physical Equipment Inspection
Date: 18 November 2026

Status: Completed — demonstration workflow verified

The equipment approval interface was implemented:

src/app/admin/approvals/page.tsx

Administrative operations use Next.js Server Actions
and Firebase Admin SDK.

Server-side authorisation verifies:
- Firebase ID token.
- Firestore user profile.
- Active account status.
- Administrator role.
The workflow supports:
1. Reviewing new equipment submissions.
2. Requesting physical deposit.
3. Confirming receipt of equipment.
4. Recording functional inspection results.
5. Recording safety inspection results.
6. Assigning an A, B or C condition grade.
7. Proposing a revised daily borrowing price.
8. Recording inspection notes.
9. Rejecting equipment that fails inspection.
Inspection reports are stored in:

equipmentInspections

Firestore transactions protect related equipment and
inspection record updates.
Design rationale
Immediate approval based solely on user-provided information
was considered insufficient.

The staged approach improves:
- Safety.
- Equipment quality control.
- Pricing transparency.
- Accountability.
- Administrative oversight.
Verification
- Administrator submission retrieval: PASS
- Physical deposit request: PASS
- Equipment receipt confirmation: PASS
- Under Inspection status transition: PASS
- Functional inspection interface: PASS
- Safety inspection interface: PASS
- Condition grading: PASS
- Successful inspection submission: PASS
- Awaiting Owner Approval status transition: PASS
- TypeScript validation: PASS
- ESLint validation: PASS
Demonstration evidence
The Makiro cordless drill passed both functionality
and safety checks.

The administrator assigned condition grade B.

The original requested daily price was £12.00.

The administrator proposed £10.00 per day.
Limitations
Physical inspection was simulated for academic demonstration.

Inspection photographs and a comprehensive administrative audit
interface remain future improvements.
DEV-018 — Owner Valuation Acceptance and Equipment Publication
Date: 18 November 2026

Status: Completed — end-to-end verification passed

A Worker valuation interface was implemented in:

src/app/my-equipment/page.tsx

The interface displays:
- Original requested price.
- Administrator's proposed price.
- Functional test result.
- Safety test result.
- Condition grade.
- Inspection notes.
- Accept Valuation button.
- Decline Valuation button.
Server Actions independently verify the authenticated Worker
and equipment ownership.

The accepted valuation updates the equipment price and
publishes the listing.

A declined valuation withdraws the listing.

Firestore transactions synchronise:
- Equipment approval status.
- Owner decision.
- Agreed borrowing price.
Verification
- Owner valuation retrieval: PASS
- Original price displayed: PASS
- Revised price displayed: PASS
- Inspection results displayed: PASS
- Owner acceptance: PASS
- Equipment status changed to Approved: PASS
- Agreed daily price updated: PASS
- Public catalogue publication: PASS
- Visibility from another Worker account: PASS
- TypeScript validation: PASS
- ESLint validation: PASS
Demonstration evidence
Worker 2 accepted the administrator's revised valuation
of £10.00 per day.

The Makiro cordless drill changed to Approved.

The equipment appeared in the public catalogue.

The published listing was independently checked
using Worker 1's account.
Outstanding work
Although approved equipment is publicly discoverable,
the reservation workflow remains incomplete.
DEV-019 — Git Milestones for Authentication and Equipment Workflow
Date: 18 November 2026

Status: Local commits completed; remote push pending verification

Two logical Git commits were created following
functional verification.
Commit 1
a603a51

feat(auth): add worker registration and role-based navigation

This commit records authentication, registration,
navigation and Firebase Admin SDK configuration changes.
Commit 2
edf1564

feat(equipment): implement community equipment approval workflow

This commit records community equipment submission,
administrative review, physical inspection, valuation
and publication functionality.

The commits demonstrate incremental progress through
separate implementation milestones.
Verification
- Git commits created: PASS
- Functional changes separated by responsibility: PASS
- Remote push: Pending verification
DEV-020 — Rental Terms and Transactional Reservation Creation
Date: 20–23 November 2026 (implementation period; exact commit date to verify)

Status: Completed — manual booking scenarios verified

Implemented the borrowing workflow using src/actions/reservations.ts, a Next.js Server Action backed by the Firebase Admin SDK. The public equipment catalogue provides a route to /borrow?equipmentId=..., enabling a selected approved product to populate the booking form. The form supports a start date, rental length, quantity, pickup point and permitted return location. It calculates a price in integer pence and requires explicit acceptance of /rental-terms before submission. The accepted terms version is recorded on the reservation.

The original assessment limits rental days to 1, 2 and 3 February 2027. A booking must finish its paid rental period within that range. The current return deadline is 15:00 on the following calendar day, and the inventory model conservatively blocks every paid rental day plus the return day. Proposed same-day turnover at 17:00 is not implemented.

Creation verifies the Firebase ID token, role, active/approved equipment, stock, valid active locations and the return-location rule: community-owned equipment returns to the pickup point, while GreenShare-owned equipment may return to a different active point. Within one Firestore transaction, the service checks and increments availability/{equipmentId}_{date} for each occupied date and creates the reservation document.
Manual verification
- The fictional community-owned Makiro drill was booked for 1 February 2027 by Worker 1: PASS.
- A second Worker attempting to reserve the same single unit for an occupied date received an insufficient-availability error: PASS.
- A booking on an available date could be created: PASS.
- Return deadline, price, terms version and occupied dates were inspected in Firestore: PASS.
- TypeScript and ESLint checks were reported passing after implementation: PASS.
Limitation
These booking attempts were sequential. A dedicated test issuing simultaneous competing requests has not yet been documented. Payment collection, automatic pickup preparation and physical return confirmation do not exist in this stage.
DEV-021 — Worker Reservation Dashboard and Cancellation
Date: 23–24 November 2026 (development period; exact commit date to verify)

Status: Completed for viewing and eligible cancellation; Worker editing pending

Implemented src/actions/my-reservations.ts, src/actions/cancel-reservation.ts and /my-reservations. The dashboard contains Active, History and All tabs, displaying the booking's equipment, dates, cost, return location and status. A server-side query obtains the authenticated Worker's own records based on the verified UID, not a client-provided owner ID.

A Worker may cancel an active reservation only when the item has not been collected and the rental start date has not arrived. Cancellation uses a Firestore transaction to decrement reserved inventory on all occupied dates, preserve the booking as cancelled, and record the actor and cancellation timestamp.
Manual verification
- Worker 1 and Worker 2 viewed their own bookings and did not see each other's reservations: PASS.
- An eligible Worker 1 booking was cancelled and appeared in History: PASS.
- Worker 2 could reserve the released stock afterwards: PASS.
- TypeScript and ESLint validation: PASS.
Outstanding requirement
Workers must also be able to edit their own eligible reservations with server-side ownership checks and transactional reallocation of inventory. This remains unimplemented as of 3 December 2026.
DEV-022 — My Account and Role-Specific Navigation
Date: 24 November 2026

Status: Completed — manual navigation and profile checks passed

Implemented /my-account, a read-only profile showing the user's username, email, role, membership date and last sign-in information available from the authentication context. Added role-specific shortcuts in src/components/AuthNavigation.tsx.

Workers can navigate to My Reservations and My Equipment. Administrators can reach their approval and management interfaces without presenting personal borrowing as their principal role. The account panel deliberately does not offer role modification; a protected Users & Permissions module remains planned.
Issues and resolution
- Tailwind CSS diagnostics preferred wrap-break-word to break-words; two affected utilities were updated.
- During menu verification an older page appeared because the browser had not been refreshed; a refresh showed the expected menu. No code defect was confirmed in that incident.
Verification
- Worker and Administrator profile views: PASS.
- Correct role-dependent navigation: PASS.
- TypeScript, ESLint and Tailwind diagnostics following corrections: PASS.
DEV-023 — Administrator All Reservations Dashboard
Date: 24 November 2026

Status: Completed — manual role and display checks passed

Added src/actions/admin-reservations.ts and /admin/reservations. The Administrator can list bookings across Workers, filter by status, search by Worker/equipment/reservation and inspect rental dates, return details, quantities, prices and booking states.

The Server Action verifies the ID token and Administrator role. The interface alone is not treated as an access control barrier.
Issue and resolution
ESLint rejected a state update initiated synchronously during a React effect (react-hooks/set-state-in-effect). The data-fetching lifecycle was revised to comply with the rule without disabling the check.
Verification
- Administrator could view reservations belonging to both demonstration Workers: PASS.
- Worker access to administrative reservation data was denied: PASS.
- TypeScript and ESLint checks after the correction: PASS.
DEV-024 — Administrator Booking Editing and Cancellation
Date: 24 November 2026

Status: Completed — functional test reported passing

Implemented src/actions/admin-manage-reservations.ts and extended /admin/reservations with Edit and Cancel actions. An Administrator can modify the start date (within the assessment's permitted dates), rental duration and quantity of an eligible active booking, or cancel it with explicit confirmation.

The operation recalculates the price and occupied dates, validates the resulting stock allocation, and uses a Firestore transaction to update the reservation and corresponding availability documents consistently. Editing or cancellation is restricted to bookings that are active, not collected and still in an eligible future period.
Verification
- Administrator edit flow: PASS (user-confirmed).
- Administrator cancellation flow: PASS (user-confirmed).
- TypeScript and ESLint: PASS.
Remaining limitations
No financial penalty or refund workflow is implemented. Simultaneous edit/create stress tests, abnormal historical records and cross-boundary date cases still require documented regression evidence.
DEV-025 — Administrator Collection Point Management
Date: 25 November 2026

Status: Completed — manual add/edit/archive checks confirmed

Implemented src/actions/admin-libraries.ts and /admin/libraries for Administrator-only listing, creation, editing and archival of fictional collection points. Addresses, postcodes, cities and geographical coordinates are maintained, using the Firestore GeoPoint field named location.

Deletion is represented by archive/inactive status, preserving historical references. The interface checks constraints preventing archiving a collection point still referenced by active equipment or reservations.
Usability revision
The initial Add/Edit form appeared near the top of the page, forcing the Administrator to scroll upward when editing a location lower in the list. The interface was rebuilt with modal dialogs for Add and Edit, preserving the user's scroll position. Close, Cancel and Escape allow the user to abandon changes without saving.
Verification
- Existing seven collection points displayed: PASS.
- Modal opening and dismissal: PASS.
- Add, edit and archive test on fictional demonstration data: PASS (user-confirmed; no repeat required).
- TypeScript and ESLint after modal changes: PASS.
DEV-026 — Administrator Equipment and Inventory Management
Date: 25 November 2026

Status: Completed — manual management tests confirmed

Implemented src/actions/admin-equipment.ts and /admin/equipment. The Administrator can view and search stock, add a GreenShare-owned item, edit product information, category, price, location and quantity, and archive inventory subject to reservation constraints. Add/Edit forms use modal dialogs.

Inventory checks must prevent a stock reduction below quantities already reserved for any occupied date. Archival of equipment with active reservations is rejected to avoid invalidating existing bookings. Community-owned listings retain their existing Worker submission, inspection and owner-valuation workflow; the administrative equipment form does not silently bypass that approval process.
Verification
- TypeScript and ESLint: PASS.
- Equipment management, stock and archival demonstration: PASS (user-confirmed).
- Administrator account shortcut to Equipment & Inventory: PASS (user-confirmed after latest changes).
Limitation
No automated high-contention stock test has been documented. The data model supports stock amounts but does not by itself prove physical inventory transfers among branches.
DEV-027 — AE1/AE2 Documentation Reconciliation
Date: 3 December 2026

Status: In progress — this development log updated

An audit found that the original development log ended at DEV-019 and incorrectly described operational reservation and administration functionality as planned. This revision preserves DEV-001–DEV-019 as historical records, appends subsequent work and replaces the outdated present-tense status and testing sections below. Earlier statements such as 'reservation workflow remains incomplete' should be interpreted as the status at the date of the original entry, not the current status.

The AE1 analysis/design document and AE2 technical report still require a separate reconciliation of completed, planned and not-yet-tested functionality. Git commit hashes, push confirmation and associated timestamps must be taken from the repository, not reconstructed from recollection.
DEV-028 — Leaflet Map and In-App Route Planning (Design)
Date: 3 December 2026

Status: Planned — not implemented or tested

The next map stage will use Leaflet directly with React, not react-leaflet, as requested by the assessment. Seven fictional collection points already have Firestore GeoPoint coordinates. The required core map should display these locations with popups and relevant equipment/borrowing actions.

The planned optional enhancement adds in-app directions to a selected collection point, using the user's location with explicit permission, a routing service, road distance and estimated travel time. Mobile accessibility, service limits, route errors, attribution and consent are design considerations. A third-party routing API has not yet been connected. Real-time voice-guided navigation, continuous tracking and traffic rerouting are outside the current academic scope.
Current Implementation Status — 3 December 2026
Completed and manually verified
- Next.js App Router, React, TypeScript, Tailwind CSS 4, Firebase Authentication and Cloud Firestore configuration.
- Role-aware user sessions, three demonstration accounts and Worker self-registration.
- Public homepage, promotional catalogue and search/filtering by category and location.
- Seven fictional collection points with GeoPoint location data.
- Worker submission of private equipment; Administrator deposit/inspection/condition grading and negotiated valuation; owner approval and publication.
- Booking form for assessment dates 1–3 February 2027, multi-day pricing, quantities, return restrictions, rental terms and Firestore transaction-based availability protection.
- Worker Active / History / All reservation views and eligible cancellation with released stock.
- Administrator view of all reservations, editing and cancellation of eligible future bookings.
- Read-only My Account and role-dependent navigation.
- Administrator management of collection points and equipment, with modal Add/Edit forms, safe archival and inventory validation.
- Repeated local TypeScript and ESLint checks, plus manual cross-account and booking tests.
Mandatory work still open
- Worker reservation editing, with ownership checks and atomic inventory changes.
- Leaflet map integrated directly with React, marker popups and borrowing links.
- Date-filtered search and availability presentation, if required by the original brief; catalogue filters currently demonstrated chiefly by category/location.
- End-to-end validation of every original A–I requirement, including relevant accessories and edge cases.
- Automated regression tests and a reproducible simultaneous booking contention test.
- Accessibility, mobile usability, dependency security audit and production deployment verification.
- AE1 design report update, full AE2 technical write-up, project README, screenshots/evidence and final ZIP/submission checks.
- Git history and remote push verification against the actual repository.
Optional features explicitly deferred
- In-app directions/navigation beyond the core mandatory Leaflet map (proposed alongside the map if schedule allows).
- GreenShare Demo Pay: fictional card generated for each Worker during registration, wallet balance, insufficient-funds blocking, simulated payments and refunds.
- Automated Awaiting Preparation → Ready to Collect status transition (30–60 seconds for demonstration).
- No-show rules, cancellation fee simulations and the proposed 15:00 return / 17:00 reavailability stock model.
- Users & Permissions administrative interface for protected role management.
- Physical check-in/check-out workflows and inventory transfers between branches.
Security Considerations — Updated
- User identity comes from Firebase Authentication; the server derives authorised identity and role from validated credentials and Firestore profile data.
- Client-side role-aware navigation is a usability mechanism; protected Server Actions independently check Administrator or reservation ownership permissions.
- Firestore security rules prevent ordinary browser clients from granting themselves administrative roles and keep community submissions separate from publication approval.
- Reservation creation, cancellation and approved administrative edits use Firestore transactions to synchronise reservations with per-date stock documents.
- Firebase Admin service-account credentials remain outside the repository and should never be committed or submitted.
- Payment integration is not present; no real bank accounts or credit card information are processed.
- The new in-app map must request location permission only for opt-in route planning.
Testing Summary — Updated
Reported PASS checks
- npx tsc --noEmit and npm run lint on the completed modules (user-reported green).
- Authentication, Worker role restrictions and account navigation.
- Owner-specific reservations and the absence of other Workers' bookings.
- Booking confirmation, overlapping single-unit booking rejection and rebooking after cancellation.
- Administrator reservation list, read restriction, editing and cancellation.
- Administrator collection point Add/Edit/Archive and modal forms.
- Administrator equipment creation, editing, stock changes and archival.
- Equipment submission, inspection, negotiation and owner publication workflow.
Not yet demonstrated
- Simultaneous competing booking tests under load.
- Automated unit/integration/end-to-end coverage.
- Complete accessibility and screen-reader audits.
- Full date-filtering requirement confirmation.
- Dependency vulnerability clearance.
- Live deployment and performance checks.
Evidence principle: Static validation and confirmed manual workflows are distinct from automated verification. Do not record an automated test as PASS without its test output.
Evidence Collection — Updated
Capture and retain screenshots or other reproducible evidence for: role-based authentication; public catalogue/search; Worker registration; private equipment submission; inspection and owner valuation acceptance; booking terms; successful bookings and unavailable dates; Worker booking tabs/cancellation; Administrator reservation management; library modal Create/Edit/Archive; equipment inventory management; denied Worker access to admin pages; TypeScript and ESLint checks; and actual Git history. Add Leaflet routing evidence only after implementation.
Next Development Stage
1. Reconcile the AE1 design report against this implementation state and update the AE2 technical report and README.
2. Implement Worker editing of own reservations (time/date/quantity controls, secure transaction and availability).
3. Complete the mandatory direct Leaflet map, collection-point popups and borrow links; add in-app routing if feasible without jeopardising mandatory scope.
4. Test all requirements A–I and booking concurrency; document outcomes, evidence, remaining limitations and security checks.
5. Package final submissions. Only then implement optional demo wallet, collection readiness timers and cancellation/no-show simulations.
Development Log Maintenance
This document distinguishes implemented and manually checked from planned and not yet independently verified. Update the log after each development milestone and record exact Git commit hashes/dates from git log (including push status). Do not include private credentials or claim functionality that has not been run.