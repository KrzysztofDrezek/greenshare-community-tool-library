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
- Development started: 15 November 2026
- AE2 submission deadline: 5 February 2027, 16:00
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
At this early milestone the reservation workflow was not yet implemented; subsequent DEV entries document its completion.
DEV-012 — Persistent Authentication Context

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
  A general role-management interface was not included in the demonstrated scope.
  DEV-016 — Community Equipment Submission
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
interface were not part of the implemented demonstration.
DEV-018 — Owner Valuation Acceptance and Equipment Publication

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
At this milestone, the reservation workflow was not yet complete; subsequent entries document its implementation.
DEV-019 — Git Milestones for Authentication and Equipment Workflow

Status: Local commits created at this milestone; later repository pushes user-confirmed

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
- Push outcome for these individual historical hashes: not independently verified in this log.
  DEV-020 — Rental Terms and Transactional Reservation Creation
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
  Status: Completed for this milestone; Worker editing documented in DEV-029
Implemented src/actions/my-reservations.ts, src/actions/cancel-reservation.ts and /my-reservations. The dashboard contains Active, History and All tabs, displaying the booking's equipment, dates, cost, return location and status. A server-side query obtains the authenticated Worker's own records based on the verified UID, not a client-provided owner ID.

A Worker may cancel an active reservation only when the item has not been collected and the rental start date has not arrived. Cancellation uses a Firestore transaction to decrement reserved inventory on all occupied dates, preserve the booking as cancelled, and record the actor and cancellation timestamp.
Manual verification
- Worker 1 and Worker 2 viewed their own bookings and did not see each other's reservations: PASS.
- An eligible Worker 1 booking was cancelled and appeared in History: PASS.
- Worker 2 could reserve the released stock afterwards: PASS.
- TypeScript and ESLint validation: PASS.
  Outstanding requirement
  Worker editing was implemented and verified in DEV-029.
  DEV-022 — My Account and Role-Specific Navigation
  Status: Completed — manual navigation and profile checks passed
Implemented /my-account, a read-only profile showing the user's username, email, role, membership date and last sign-in information available from the authentication context. Added role-specific shortcuts in src/components/AuthNavigation.tsx.

Workers can navigate to My Reservations and My Equipment. Administrators can reach their approval and management interfaces without presenting personal borrowing as their principal role. The account panel does not offer role modification.
Issues and resolution
- Tailwind CSS diagnostics preferred wrap-break-word to break-words; two affected utilities were updated.
- During menu verification an older page appeared because the browser had not been refreshed; a refresh showed the expected menu. No code defect was confirmed in that incident.
  Verification
- Worker and Administrator profile views: PASS.
- Correct role-dependent navigation: PASS.
- TypeScript, ESLint and Tailwind diagnostics following corrections: PASS.
  DEV-023 — Administrator All Reservations Dashboard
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
  Status: Completed — functional test reported passing
Implemented src/actions/admin-manage-reservations.ts and extended /admin/reservations with Edit and Cancel actions. An Administrator can modify the start date (within the assessment's permitted dates), rental duration and quantity of an eligible active booking, or cancel it with explicit confirmation.

The operation recalculates the price and occupied dates, validates the resulting stock allocation, and uses a Firestore transaction to update the reservation and corresponding availability documents consistently. Editing or cancellation is restricted to bookings that are active, not collected and still in an eligible future period.
Verification
- Administrator edit flow: PASS (user-confirmed).
- Administrator cancellation flow: PASS (user-confirmed).
- TypeScript and ESLint: PASS.
  Remaining limitations
  Financial penalties and refunds are not implemented. The reported tests do not cover every simultaneous edit/create or historical-boundary scenario.
  DEV-025 — Administrator Collection Point Management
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
  Status: In progress — this development log updated
An audit found that the original development log ended at DEV-019 and incorrectly described operational reservation and administration functionality as planned. This revision preserves DEV-001–DEV-019 as historical records, appends subsequent work and replaces the outdated present-tense status and testing sections below. Earlier statements such as 'reservation workflow remains incomplete' should be interpreted as the status at the date of the original entry, not the current status.

Development milestones are distinguished from the current verified implementation. No commit hash is invented without Git evidence.
DEV-028 — Leaflet Map and In-App Route Planning (Design)

Status: Design at the time; implementation documented in DEV-030 and DEV-031

The next map stage will use Leaflet directly with React, not react-leaflet, as requested by the assessment. Seven fictional collection points already have Firestore GeoPoint coordinates. The required core map should display these locations with popups and relevant equipment/borrowing actions.

The design specified optional in-app directions to a selected collection point, using the user's location with explicit permission, a routing service, road distance and estimated travel time. Mobile accessibility, service limits, route errors, attribution and consent are design considerations. Routing was implemented and verified subsequently (DEV-031). Real-time voice-guided navigation, continuous tracking and traffic rerouting are outside the current academic scope.

Historical status note for DEV-028
The above describes the design state on 3 December. Direct Leaflet integration
and optional OpenRouteService route planning were subsequently implemented and
manually tested. Their implementation is recorded separately in DEV-030 and DEV-031.

DEV-029 — Worker Booking Editing and User Notifications

Status: Implemented — user-reported manual verification PASS

Worker reservation editing was implemented using a protected Server Action
(src/actions/worker-edit-reservation.ts). The interface allows the reservation
owner to modify eligible future bookings. The server validates the authenticated
identity, ownership, booking state, selected dates and quantities, and applies
availability adjustments using a Firestore transaction. This complements the
previously completed Worker cancellation and Administrator editing workflows.

Administrative edits or cancellations also generate user-facing notifications in
the relevant Worker's users/{uid}/notifications collection. Notifications are
shown in My Reservations and through a global notification bell with an unread
count and read acknowledgement controls.

Verification reported during implementation
- Worker editing of an eligible own booking: PASS (user-confirmed).
- Booking availability/stock updates after editing: PASS (user-confirmed).
- Administrative edits/cancellations surfaced to the correct Worker: PASS.
- Worker 1 versus Worker 2 notification isolation: PASS.
- Navbar unread indicator, notification view and marking as read: PASS.
- TypeScript, ESLint and browser checks following changes: PASS.
  Limitations
  No claim is made that every invalid, historical or competing edit scenario has
  been exhaustively tested. Notification delivery depends on Firestore and the
  client loading the latest records; push notification delivery was not added.
DEV-030 — Direct Leaflet Map and Full-Screen Collection Point View

Status: Implemented — manual verification PASS

A direct Leaflet implementation was integrated into the public homepage via
src/components/LibraryMap.tsx; React-Leaflet was not used. The map reads the
seven fictional collection points, whose Firestore location fields use GeoPoint,
and displays location markers and popups with equipment information and Borrow
links. A list of branches appears alongside the compact homepage map.

An Expand Map control opens a separate full-screen Leaflet map. This view
supports point selection, marker interaction and returning to the compact map.
The full-screen state can be represented in the URL hash and restored on refresh.

Verification reported during implementation
- Seven library locations displayed on map/list: PASS.
- Selecting locations and displaying equipment/Borrow information: PASS.
- Compact map and expanded map functionality: PASS.
- Full-screen open/close and refresh restoration: PASS.
- TypeScript, ESLint and browser checks after integration: PASS.
  Limitations
  Location addresses are fictional and coordinates approximate. Functionality
  was confirmed in the demonstrated browser environment, not by a complete
  cross-device accessibility and map usability test suite.
DEV-031 — Opt-In GPS and Walking/Driving Route Planning

Status: Implemented — user-confirmed browser test PASS

An optional route planning enhancement was added to the Leaflet interface.
When a user chooses Use my location, the browser requests geolocation consent.
The user may select a library destination, choose Walking or Driving and request
a route. A protected server-side API handler in src/app/api/route/route.ts
communicates with the OpenRouteService directions API using an API key stored
in .env.local as OPENROUTESERVICE_API_KEY (without NEXT_PUBLIC_).

The interface displays route geometry on the map, distance in miles, estimated
travel duration and written directions when available. Users can clear the
route. The location request is opt-in rather than triggered on page load.

Integration issue and resolution
The initial route handler declared dynamic = 'force-dynamic'. With the
application's Next.js 16 cacheComponents configuration, this produced a route
segment configuration error. Removing that declaration revealed a similar
conflict with an explicit runtime = 'nodejs' declaration. Both declarations
were removed; the Route Handler uses the framework defaults.

A separate ESLint React Hooks warning concerned routeLayersRef cleanup in
LibraryMap.tsx. The effect cleanups were adjusted to capture the appropriate
ref value locally.

Verification reported during testing
- TypeScript validation: PASS (user-reported).
- ESLint checks after cleanup changes: PASS (user-reported).
- Route calculation through the running application: PASS (user-confirmed).
- Next.js route configuration errors resolved: PASS.
  Limitations
  The successful interaction demonstrates routing in the tested environment; it
  does not establish all destinations, modes, permission failures or external API
  outages behave correctly. ORS request limits and service availability apply.
  Real-time voice navigation, traffic-based rerouting and location tracking are
  outside scope. API secrets must remain server-side.
DEV-032 — Dependency Security Remediation

Status: Remediation completed — local audit reported zero vulnerabilities

A later review revisited dependency warnings recorded in DEV-002. The local
Node.js and npm environment was updated to Node v24.23.0 and npm 11.21.3.
Dependency remediation included npm audit fix, an @grpc/grpc-js override to
1.14.7 and npm install. The package and lockfile were updated accordingly.

Verification reported during remediation
- npm audit: 0 vulnerabilities reported (user-reported).
- npx tsc --noEmit: PASS.
- npm run lint: PASS.
- npm run build: PASS.
- Application functionality rechecked after dependency changes: PASS.
  Scope and limitation
  The audit applies to the tested dependency tree; it does not guarantee that
  all other security risks have been eliminated. An updated npm audit should be preserved as dated submission evidence.
DEV-033 — CON-001 Automated Concurrent Reservation Integration Test

Status: PASS — observed automated execution, terminal output provided

Test file: tests/concurrent-reservations.cjs
Test type: Automated end-to-end/integration concurrency scenario using two
independent Worker sessions, a network request barrier and real Firestore
state verification.

Objective
Verify that two simultaneous attempts to reserve the last available unit
cannot create reservations exceeding stock for the same occupied dates.

Method
1. Locate an approved GreenShare-owned item to use as a test template.
2. Create a temporary equipment record with total stock = 1.
3. Authenticate Worker 1 and Worker 2 in independent browser sessions.
4. Prepare matching one-unit booking requests starting 2 February 2027.
5. Hold both outgoing reservation requests behind a two-request barrier.
6. Release the competing requests and inspect responses and Firestore state.
7. Remove the temporary equipment, availability documents and reservation.
   Observed terminal output
   - Both POST requests intercepted: 1/2, then 2/2.
   - Worker 1: rejected — 'Only 0 unit(s) are available on 2027-02-02.'
   - Worker 2: confirmed — one reservation created, price £1.00.
   - Firestore active reservations: 1.
   - Reserved quantity on 2 and 3 February: 1/1 and 1/1.
   - Cleanup: one test reservation, availability and equipment removed.
   - Script result: PASS CON-001.
     Interpretation
     For this execution, the reservation transaction prevented two competing
     bookings from oversubscribing the single available item. The result confirms
     one specific tested behaviour; it is not proof that all race conditions,
     security flaws or other software defects have been eliminated.
Observed non-blocking warning
Google authentication tooling printed a deprecation warning for the
'credentials' option and recommended the 'auth' object constructor. This did
not prevent the test from passing. The warning was non-blocking during the observed execution.

Historical Implementation Snapshot
Completed and verified in the reported demonstration environment
- Next.js App Router, React, TypeScript, Tailwind CSS 4, Firebase Authentication, Cloud Firestore and Firebase Admin SDK integration.
- Role-aware sessions, three demonstration accounts and public Worker registration.
- Public equipment catalogue, search and filters by category, city and collection location.
- Seven fictional collection points stored with Firestore GeoPoint coordinates.
- Community equipment submission, administrative inspection/condition grade, valuation negotiation and owner-controlled publication.
- Date-restricted reservation form (1–3 February 2027), quantities, multi-day prices, borrowing terms, pickup/return rules and Firestore transactional availability.
- Worker Active / History / All reservation views, eligible editing and cancellation, with atomic stock adjustments.
- Administrator access to all reservations, protected editing/cancellation and role-specific views.
- Worker notifications of administrative reservation changes, unread count and read acknowledgement.
- Administrator collection point and equipment management, modal Add/Edit interfaces, archival and inventory validation.
- Direct Leaflet homepage/expanded maps, location marker popups, equipment and Borrow links.
- Opt-in geolocation and OpenRouteService walking/driving directions, distance in miles, duration and steps.
- Static validation (TypeScript/ESLint), local build and reported npm audit zero-vulnerability result after remediation.
- Automated CON-001 competing-booking scenario with Firestore verification: PASS for the observed execution.
  Security Considerations
- Firebase Authentication supplies identity; trusted Server Actions check validated ID tokens, active profiles and authorised roles or reservation ownership.
- Firestore rules and separate Administrator-side authorisation are used in addition to role-sensitive navigation; UI visibility alone is not security.
- Reservation creation, cancellation and permitted modifications rely on Firestore transactions and per-date availability documents.
- Client geolocation is requested only following an explicit user action. OpenRouteService credentials are stored server-side in .env.local rather than embedded in browser code.
- The Firebase service-account JSON and .env.local must not be pushed to a public Git repository or distributed with the public source code. The intended private university assessment package may require configuration material for reproducibility; any inclusion of a live service-account key is a sensitive disclosure and should be minimised, restricted to the assessor, and followed by credential rotation/revocation as appropriate. Prefer assessor-specific limited credentials or a documented alternative where feasible.
- The academic demo uses fictional inventory data and informational prices; it does not process genuine payment-card information.
- The npm audit result records known dependency advisories at one point in time, not a general security certification.
  Testing Summary
  Automated evidence
- CON-001 concurrent booking: PASS; two independent Worker sessions; both requests intercepted; exactly one accepted, one rejected; Firestore occupancy 1/1 for 2–3 February; cleanup PASS.
  User-confirmed manual/functional evidence
- Administrator and Worker authentication, role checks, account navigation and isolation.
- Public catalogue, approved equipment visibility, category/location filtering and borrowing form.
- Equipment submission, inspection, grading, valuation and publication.
- Worker reservation viewing, editing and cancellation; Administrator list/edit/cancel.
- User notifications for administrative changes and unread indication.
- Seven map points, mini/full-screen Leaflet maps and interactive markers.
- Walking/driving routing through the configured OpenRouteService integration.
- Administrator library and inventory Add/Edit/Archive and modal usability.
  Static/build/dependency evidence (reported from local development)
- npx tsc --noEmit: PASS after recent changes.
- npm run lint: PASS after React Hooks fixes.
- npm run build: PASS after dependency remediation.
- npm audit: zero vulnerabilities reported after remediation.
  Evidence principle
  A PASS belongs to the specific test performed, with its date, method and
  observed output. A successful scenario must not be presented as proof that the
  system contains no other defects.
Evidence Collection
Preserve screenshots and/or reproducible records of: three demonstration account roles; public equipment search and location filters; Worker registration; community equipment submission, inspection, owner valuation and publication; rental terms and successful/failed bookings; Worker edit/cancel and notification bell; Administrator reservation, library and equipment management; denied unauthorised actions; compact/expanded Leaflet, location permission and implemented route; TypeScript, ESLint, build, npm audit output; and Git history.

Retain the complete original CON-001 terminal output as separate test evidence,
including the Worker 1 rejection, Worker 2 confirmation, Firestore 1/1 stock
values, PASS line and cleanup. Do not embed confidential keys or credentials.

Development Log Maintenance
Historical entries are preserved as development milestones; later DEV entries
supersede superseded implementation states. Never record a test outcome that was
not observed. Do not publish secrets in Git or documentation.
DEV-034 — Slot-Based Rental Availability Design and Unit Tests

Status: Implemented — unit and functional checks PASS

The reservation availability model was extended from whole-day stock locking
into a Morning / Afternoon inventory model. The pickup selection is stored as
pickupSlot with values morning and evening; the interface presents the
latter as "Afternoon — 17:00". Paid rental dates are restricted to 1–3 February
2027, with the equipment due back by 15:00 on the day after the final paid day.

The model reserves the stock intervals required to honour a full-day booking,
not merely the moment of pickup. Consequently, a prospective one-day booking
for 2 February Morning must not be offered when the unit is already committed
to a 1 February booking that returns on 2 February at 15:00. A 2 February
Afternoon pickup may reuse a unit returned by 15:00 on 2 February. A unit due
back on 3 February becomes bookable again for Afternoon from 17:00.

Reusable slot calculation logic was implemented in:
- src/lib/availability-slots.ts
- src/lib/slot-inventory-server.ts
  The shared model supplies occupied slots, date/slot stock keys and quantities
  available across the complete requested period. The authoritative server-side
  reservation actions use transactional stock checks rather than relying on
  catalogue display values.
Verification
- Automated tests/availability-slots.test.mjs calculation scenarios: 5 PASS
  (reported during implementation).
- Manual checks of Morning and Afternoon availability across rental and return
  days: PASS (user-confirmed, 8 December).
- Booking-date and pickup-slot changes reflected in the correct available
  quantities: PASS (user-confirmed).
  Clarification
  An earlier discussion incorrectly suggested that Morning bookings never
  restrict borrowing on the previous date. That interpretation would allow a
  booking whose return at 15:00 conflicts with an existing next-day Morning
  pickup. The observed application behaviour was correct; no corrective
  migration was performed on that basis.
  DEV-035 — Public Availability, Booking Forms, Reservation Management and Map
Status: Implemented — local functional verification PASS

The catalogue and availability route now expose date-specific Morning and
Afternoon availability. The public catalogue and Leaflet location popups can
show available quantities and carry the selected equipment, date and pickup
slot to the Borrow form through URL parameters. The Borrow form validates
incoming selections and checks the requested reservation period.

The following modules were updated for consistent slot-aware read and write
behaviour:
- src/app/page.tsx
- src/components/LibraryMap.tsx
- src/app/api/availability/route.ts
- src/app/borrow/page.tsx
- src/app/my-reservations/page.tsx
- src/app/admin/reservations/page.tsx
- src/actions/reservations.ts
- src/actions/cancel-reservation.ts
- src/actions/worker-edit-reservation.ts
- src/actions/admin-manage-reservations.ts
- src/actions/my-reservations.ts
- src/actions/admin-reservations.ts
  Worker and Administrator reservation editing/cancellation were adapted to the
  new inventory model. Worker history and the established Administrator-change
  notification workflow were retained. Earlier reservation records lacking a
  pickupSlot are presented as Morning for compatibility with the legacy data.
Verification
- Post-migration catalogue, Borrow and My Reservations display: PASS
  (user-confirmed).
- Worker 2 reservation starting 2 February Afternoon, one rental day and one
  unit: PASS; correct Firestore booking and stock changes (user-confirmed).
- Worker cancellation of the above test booking: PASS; 2 February Afternoon
  and 3 February Morning stock released, other slots unchanged
  (user-confirmed).
- Manual pickup-slot editing and resulting availability: PASS
  (user-confirmed).
- No claim is made that every Administrator edit/cancel edge case was
  re-tested after the slot migration.
  DEV-036 — Firestore Backup, Slot Migration and Coordinated Code Switch
Status: Completed — migration committed and locally verified

A staged transition was used to avoid mixing the legacy whole-day model with
slot-aware mutations. Before migration, slot-aware actions and views were
prepared as a coordinated set. The 12 staged replacement files and two shared
libraries passed the SLOT-003 preflight check. The controlled local file copy
subsequently passed SHA-256 checks for all 12 files. The previous source files
were copied outside the repository for recovery.

The Firestore preparation included:
- SLOT-002 read-only dry run: PASS; 1 active legacy reservation, 9 historical
  reservations left unchanged, 14 equipment documents, 17 daily availability
  documents, 5 distinct occupied stock slots and 0 counter discrepancies.
- BACKUP-001: PASS (read only); 63 Firestore documents exported as a local
  private JSON snapshot, including nested collections. Collection totals:
  availability 17, equipment 14, equipmentInspections 1,
  libraries 8, reservations 10 and users 13.
- The exported backup file was stored outside the Git repository; SHA-256
  integrity information was printed by the backup utility. This is a custom
  data snapshot, not a Google Cloud managed export. Its full restoration has
  not been demonstrated.
- Local source switch: SLOT-003 PASS; 12 files copied and hashes verified.
- The project had no active deployed Vercel version during the migration;
  local application writers were stopped for the transition.
  The migration was committed through the explicit confirmed write command:
node temporary/migrate-inventory-slots.cjs --write --confirm=SLOT-002

Observed result: SLOT-002 — COMMITTED — ACTIVE. The transaction updated one
active legacy reservation, the slot inventory counters across 17 relevant
availability documents, and the activation marker atomically. Nine historical
reservations were left unchanged. Counter discrepancies remained zero.

Verification after the switch
- npx tsc --noEmit: PASS.
- npm run lint: PASS.
- Local UI read and reservation operations: PASS (user-confirmed).
  Operational note
  A non-blocking Google authentication warning reported that the credentials
  option is deprecated in favour of the auth constructor. No application data
  was changed by the read-only preflight or backup operations. Firestore was
  changed only by the confirmed migration and later explicit functional tests.
  The private Firebase service-account JSON was added to .gitignore and
  confirmed ignored by git check-ignore; it must never be committed.
  DEV-037 — CON-002 Automated Slot-Based Concurrent Reservation Tests
Status: PASS — observed automated terminal output supplied

Test file: tests/concurrent-reservations-slots.cjs.

Two independent Worker browser sessions competed for the final unit of a
temporary equipment fixture (stock = 1). A two-request network barrier
released both reservation attempts together, and each scenario checked the
actual Firestore slot counters before deleting its test documents.

CON-002A — identical 2 February Afternoon attempts
- Both Server Action POST requests ready and released together (2/2).
- Worker 1: REJECTED for insufficient 2 February evening availability.
- Worker 2: ACCEPTED; one £1.00 test booking confirmed.
- Firestore occupied quantities: 2 February Afternoon = 1;
  3 February Morning = 1; adjacent unoccupied slots = 0.
- Exactly one accepted, one rejected; no overbooking: PASS.
- Cleanup of one reservation, its slot counts and temporary equipment: PASS.
  CON-002B — conflicting 1 February Afternoon / 2 February Morning attempts
- Both Server Action POST requests ready and released together (2/2).
- Worker 1: REJECTED for insufficient 2 February Morning availability.
- Worker 2: ACCEPTED; one £1.00 Morning booking confirmed.
- Firestore occupied quantities: 2 February Morning = 1,
  2 February Afternoon = 1 and 3 February Morning = 1;
  the fixture's 1 February slots = 0.
- Exactly one accepted, one rejected; no overbooking: PASS.
- Cleanup of one reservation, its slot counts and temporary equipment: PASS.
  Final automated output:
  PASS CON-002: both automated concurrency scenarios passed; fixtures cleaned.
A local ESLint rule forbade CommonJS require() in the test script. The test
file was given a narrow, file-level exemption for
@typescript-eslint/no-require-imports; the final checks passed:
- npx tsc --noEmit: PASS (user-reported 8 December).
- npm run lint: PASS (user-reported 8 December).
  The test demonstrates the two observed concurrent scenarios and their cleanup;
  it is not proof of exhaustive concurrency correctness.
  Historical Implementation Snapshot
  This dated snapshot updates the 5 December snapshot above. Both are retained as historical evidence; the current verified status is recorded at the end of this log.
Completed and verified in the local demonstration environment:
- Existing authenticated Worker/Administrator, equipment submission,
  inspection, valuation and administration workflows (as documented in
  previous development entries).
- Direct Leaflet map and opt-in walking/driving directions.
- Date- and slot-specific public equipment availability, including catalogue
  and map popup links that preserve the selected date and pickup slot.
- Morning/Evening (evening is labelled Afternoon at 17:00) reservation
  creation, eligible edits and cancellations with transactional inventory
  accounting; 15:00 return deadline and 17:00 same-day turnover.
- One active legacy reservation migrated without discrepancies; historical
  reservations preserved.
- Automated concurrency evidence: CON-001 (legacy date-based scenario) and
  CON-002A/CON-002B (slot-based scenarios) PASS for their observed executions.
- Latest user-reported TypeScript and ESLint checks: PASS.
  Testing Summary
  Automated evidence:
- Availability slot calculation unit tests (5 scenarios): PASS.
- CON-001 legacy concurrent booking: PASS (5 December, previous log entry).
- CON-002A and CON-002B automated two-Worker concurrency against Firestore:
  PASS; one accepted and one rejected in each scenario, with successful fixture
  cleanup (8 December).
  Manual/functional evidence:
- Public availability, map and Borrow form after migration: PASS.
- Create Afternoon booking; inventory decrement: PASS.
- Cancel test booking; appropriate slot release: PASS.
- Edit booking pickup slot; resulting availability: PASS.
- Legacy/historical reservations visible after migration: PASS.
  Static evidence:
- npx tsc --noEmit: PASS (8 December, user-reported).
- npm run lint: PASS (8 December, user-reported).
- A new npm run build execution for the final slot-aware code has not
  yet been reported.
  Evidence principle: results are reported only for the specific executions
  observed. Credentials, private backup files and sensitive profile contents
  must not appear in the repository or public assessment screenshots.
DEV-038 — Requirement A: Equipment Type Filtering and Catalogue Expansion
Status: Completed — Firestore migration and read-only audit PASS

The public equipment catalogue was extended with a top-level equipmentType
classification: tool or sustainability_equipment. The existing more specific
categories, text search, location filters and date/slot availability checks were
preserved. Administrators can select the equipment type when adding or editing
an item through /admin/equipment. The server action validates and stores the
classification in Firestore.

An explicit read-only catalogue audit identified 14 existing equipment records
without equipmentType and uneven stock distribution across the seven active
collection points. A preview-first, confirmed Firestore update filled all 14
missing classification fields and created 16 approved demonstration products.
The operation did not modify reservations or availability counters.

Observed audit following the write:
- Eight library documents: seven active points and one inactive test point.
- Thirty equipment documents in total; 29 public approved/active offers.
- Public offers per location: Leeds Central 5; Leeds North 4; Leeds East 4;
  Manchester Central 4; Manchester North 4; Manchester South 4;
  Sheffield Central 4.
- Equipment records missing equipmentType: 0.
- Active points with fewer than four public offers: 0.
- Unmatched equipment records: 0.
- Read-only audit PASS; no further writes during verification.
The one-off seeding and auditing scripts were removed from the project root
before the subsequent commit. Test and demonstration inventory remains in
Firestore. No real manufacturer catalogue or payment data was introduced.

DEV-039 — Role-Specific Administrator Dashboard and Direct Navigation
Status: Completed — Administrator and Worker browser checks PASS

The landing page was adapted to display management shortcuts for an
authenticated Administrator instead of treating borrowing as the principal
administrative task. The four shortcuts lead to All Reservations, Equipment &
Inventory, Collection Points and Equipment Approvals.

An initial navigation adjustment did not resolve the page-specific Back to My
Account links. Links in the equipment, reservations and collection-point pages
were corrected to return directly to the Administrator Dashboard. The existing
Equipment Approvals navigation already behaved correctly.

Verification:
- Direct Dashboard return from all four administrative pages: PASS.
- Administrator dashboard renders the management entry points: PASS.
- Worker navigation and catalogue unaffected: PASS (user-confirmed).
DEV-040 — Requirement H: Transactional Partial and Full Stock Transfers
Status: Completed — manual transfer tests and Firestore evidence PASS

Implemented src/actions/transfer-stock.ts and a Transfer Stock modal in
src/app/admin/equipment/page.tsx. An authorised Administrator selects a
GreenShare-owned equipment record, an active destination point and the number
of units to transfer. Community-owned equipment cannot be moved using this
administrative stock-transfer operation.

The available transfer quantity is constrained by the maximum overlapping
reservation commitment across the Morning/Afternoon inventory intervals.
Checks run in the interface and authoritatively in the server transaction,
which adjusts stock records and writes an inventoryTransfers audit record.
Existing reservations remain associated with the original equipment record.
When a source loses its entire stock, its source record is archived rather
than erased, retaining historical references.

Observed functional evidence:
- Six destination points available from one of seven active locations: PASS.
- Requested transfer quantity exceeding transferable stock rejected: PASS.
- Two successive full transfers of two units were recorded in inventoryTransfers,
  with sourceStockAfter = 0 and sourceArchived = true: PASS.
- Partial transfer of three of four DeVolt impact drivers: one unit remained
  at Manchester Central and three appeared at Leeds Central: PASS.
- The remaining source unit was required for an active reservation; the modal
  showed reserved = 1, transferable = 0 and disabled Confirm Transfer: PASS.
- Product model and borrowing price preserved during the observed transfer.
The successful browser actions and Firestore history establish these specific
executions; they are not a blanket claim of race-free behaviour under every
possible concurrent change.

DEV-041 — Requirement H: Automated Collection Point Archival Integration Test
Status: PASS — two integration scenarios, negative guards and fixture cleanup

Test file: tests/test-h004-collection-points.cjs.
The read-only preflight verified the existing library, equipment, transfer and
slot-inventory modules and confirmed Firebase project greenshare-community-library.
The explicit --apply --confirm=H-004 execution used temporary Firestore fixtures.

CASE 1:
- Created source and destination test collection points and equipment.
- Correctly rejected archival of a point containing active inventory.
- Transferred all three source equipment entries to the destination.
- Archived the empty source point despite retained historical source records.
CASE 2:
- Created a separate point and test inventory.
- Archived a damaged item, then transferred the remaining active items.
- Correctly rejected point archival while active inventory remained.
- Archived the source location with only damaged/withdrawn and transferred
  historical equipment records, preserving historical documents.
Additional guard:
- Rejected archival of a destination point that still held active stock.
Observed terminal result:
H-004 INTEGRATION TEST PASS: CASE 1, CASE 2, populated-location guard.
PASS Fixture cleanup — no test documents left behind.

The cleanup reported five inventoryTransfers test records, eleven test equipment
records and three test library records removed. The test confirmed the intended
rule: inactive and historical equipment documents do not by themselves block
archiving an otherwise empty collection point. It did not independently show a
separate test where a pending return reservation blocks point archival.

DEV-042 — Requirement I: Administrator Leaflet Location Picker and Address Lookup
Status: Completed — functional interface verification PASS

The Add/Edit Collection Point modal in src/app/admin/libraries/page.tsx was
extended with an embedded Leaflet map. The Administrator can search an address
or UK postcode, select a map position by clicking, drag a marker or directly
edit latitude and longitude. Firestore continues to store the selected location
as a GeoPoint through the existing library management actions.

Two usability defects were found during testing. First, clicking or dragging a
marker did not refresh the postcode. Reverse-geocoding was added after a
completed position change, while allowing manual postcode entry when lookup
fails. Second, mouse-wheel zoom was disabled; it was enabled on the map.
Address lookup is explicitly user-triggered rather than fired for every
keystroke. The interface uses public Nominatim with its service-dependent
coverage and response limitations.

Verification (user-confirmed):
- Address/postcode search and map selection: PASS.
- Marker drag and automatic coordinate update: PASS.
- Postcode update after changing position: PASS.
- Mouse-wheel zoom: PASS.
- Existing library create/edit and archive handling retained.
DEV-043 — Requirement I: Slot Availability API and Two-Level Leaflet Popups
Status: Completed — API, interface and build verification PASS

Added src/app/api/map-availability/route.ts as a read-only endpoint for map
availability. The route obtains real slot-aware inventory availability from
Firestore for the three permitted assessment dates (1–3 February 2027),
separately for Morning 09:00 and Afternoon 17:00. It is distinct from the
existing /api/availability endpoint and does not change reservation writes.
The response was opened and checked in the running local application.

Updated src/components/LibraryMap.tsx. Selecting a location marker displays
its equipment list and daily prices. Clicking an equipment item opens a second
view with date-by-date available quantities and a Borrow action. The interface
uses click/tap, not hover, because automatic opening while moving the pointer
made the list difficult to operate. Empty availability is labelled unavailable;
failed requests are not replaced by fabricated quantities.

Usability defects investigated and corrected:
- A TypeScript narrowing issue for response.dates inside some(): corrected.
- Mouse-wheel zoom disabled in the compact Worker map: enabled.
- Availability view opening on mouse hover: replaced with click/tap only.
- Tall equipment popups extending outside the compact map: internal list
  scrolling, Leaflet auto-pan and popup repositioning applied.
The compact and full-screen views retain markers, opt-in GPS, walking/driving
routing, Borrow navigation and responsive touch interaction.

Verification (user-confirmed):
- /api/map-availability endpoint returned expected structured data: PASS.
- Location list and equipment detail selection: PASS.
- Manual selection without hover interference: PASS.
- Wheel zoom on compact map: PASS.
- Popup fits the compact map and its equipment list scrolls independently: PASS.
- Existing map and route interactions retained in functional checks.
DEV-044 — Inventory Merge Correction and Final Local Validation
Status: Completed — manual round-trip transfer, static checks and build PASS

An additional defect was observed after multiple transfers: identical equipment
could appear as separate catalogue/map products at the same destination,
because the original transfer action always created a new equipment document.
Rather than adding only a visual aggregation, the server-side transfer action
was revised to merge stock into an existing eligible matching destination
record (consistent model/specification/pricing) and create a separate record
when no suitable match exists. Reservation references continue to identify
their original equipment records; they are not reassigned by presentation code.

A duplicate destinationMerged object property in the first implementation
caused a TypeScript error. Removing the duplicate resolved compilation.

Observed round-trip regression check:
- Three DeVolt impact drivers transferred to Leeds and back to Manchester
  Central: PASS.
- Returning stock merged with the matching existing destination product: PASS.
- Updated state verified in Administrator equipment management: PASS.
- Updated combined quantity verified in Worker catalogue/map: PASS.
Final user-reported static and production checks:
- npx tsc --noEmit: PASS.
- npm run lint: PASS.
- npm run build: PASS; Next.js 16.4.6 compiled and generated 18 pages.
- Route list included /api/map-availability as a dynamic route.
- The non-blocking Google credentials-option deprecation warning was displayed.
- User confirmed the corresponding map/transfer changes were committed.
  Exact commit hash is not reproduced because it was not supplied.
Current Verified Implementation Summary
The following functions are implemented and supported by the evidence
above: Worker and Administrator authentication/role navigation; public equipment
catalogue and equipmentType filtering; seven active fictional collection points;
community submission and approval; slot-aware booking and reservation management;
transactionally protected booking inventory; Administrator reservation and
library/equipment management; partial and full inventory transfers; conditional
archival of empty points; direct Leaflet map, address/marker location selection,
slot-aware equipment availability popups and opt-in route planning.

Automated evidence recorded:
- Five slot-calculation unit scenarios: PASS (DEV-034).
- CON-001 concurrent last-unit booking: PASS (DEV-033).
- CON-002A/CON-002B slot-based concurrent bookings: PASS (DEV-037).
- H-004 two automated point-archival/transfer scenarios and guard: PASS (DEV-041).
- H-004 temporary test records removed: PASS.
Manual evidence recorded:
- Requirement A equipment type filtering and catalogue distribution audit: PASS.
- Administrator dashboard, navigation and Worker regression: PASS.
- Partial and full transfers, reserved-unit guard and Firestore transfer history: PASS.
- Reverse-geocoded location picker and compact/full-screen map interaction: PASS.
- Two-level click-based equipment availability and Borrow interface: PASS.
- Return transfer with destination stock merge in Admin and Worker views: PASS.
Build evidence: TypeScript PASS; ESLint PASS; Next.js production build PASS. Reported PASS results apply only to the scenarios actually
executed and observed. The test runs do not establish exhaustive coverage of
all permission, accessibility, concurrency or external-service failure cases.

Evidence integrity and data protection
The private Firebase Admin service-account key and .env.local credentials were
not included in the documented committed source changes. Test fixtures created
by H-004 were removed as confirmed by the test output. Historic Firestore
records and archived inventory are retained to preserve reservation and
transfer references. This log records completed implementation and evidence;
proposed extensions and development plans are not part of this document.