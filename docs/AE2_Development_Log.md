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
- Log last updated: 8 December 2026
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

Historical status note for DEV-028 (5 December 2026)
The above describes the design state on 3 December. Direct Leaflet integration
and optional OpenRouteService route planning were subsequently implemented and
manually tested. Their implementation is recorded separately in DEV-030 and DEV-031.

DEV-029 — Worker Booking Editing and User Notifications
Date: 3–5 December 2026 (precise Git dates to verify)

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
Date: 3–5 December 2026 (precise Git dates to verify)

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
Date: 5 December 2026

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

Verification reported on 5 December 2026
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
Date: 3–5 December 2026 (precise Git dates to verify)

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
The result applies to the audited local dependency tree at the time of the
check; it does not guarantee future advisories or eliminate other security
risks. An updated npm audit should be preserved as dated submission evidence.

DEV-033 — CON-001 Automated Concurrent Reservation Integration Test
Date: 5 December 2026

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
Observed terminal output (5 December 2026)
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
not prevent the test from passing. The test helper can be modernised later.

Recommended future regression evidence
Repeat CON-001 across multiple attempts and test competing create/edit and
cancel/create combinations. These are additional scenarios, not currently
recorded as PASS.

Current Implementation Status — 5 December 2026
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
Requirements and deliverables requiring final audit
- Trace every original AE1/AE2 assessment criterion A–I to a live feature, code location and evidence item. Review date-filtered public search/availability presentation against the actual brief; it has not yet been independently established as complete.
- Complete regression coverage for unusual dates, user permissions, failed network/API calls, editing collisions and concurrent inventory modifications. CON-001 covers one specific concurrency scenario.
- Conduct deliberate mobile, keyboard, screen-reader and accessibility checks; capture results rather than assuming coverage from responsive styling.
- Capture final screenshots/test outputs, update README and assemble the AE2 technical report.
- Verify precise commit dates, hashes and remote push state from git log and GitHub; do not infer them from the narrative.
- Package and smoke-test a clean assessment ZIP without node_modules or .next, ensuring the documented setup works in an independent directory.
- Reconcile AE1 analysis/design documentation against the final implemented architecture and distinguish design rationale from implemented enhancements.
Optional features still deferred
- GreenShare Demo Pay fictional wallet/cards, simulated charges and refunds.
- Automated preparation-to-collection status transitions.
- No-show fee simulations and 15:00 return / 17:00 same-day reavailability.
- Protected Users & Permissions management screen.
- Physical equipment handover/check-in and stock transfers between collection points.
- Real-time voice navigation and traffic rerouting.
Security Considerations — 5 December 2026
- Firebase Authentication supplies identity; trusted Server Actions check validated ID tokens, active profiles and authorised roles or reservation ownership.
- Firestore rules and separate Administrator-side authorisation are used in addition to role-sensitive navigation; UI visibility alone is not security.
- Reservation creation, cancellation and permitted modifications rely on Firestore transactions and per-date availability documents.
- Client geolocation is requested only following an explicit user action. OpenRouteService credentials are stored server-side in .env.local rather than embedded in browser code.
- The Firebase service-account JSON and .env.local must not be pushed to a public Git repository or distributed with the public source code. The intended private university assessment package may require configuration material for reproducibility; any inclusion of a live service-account key is a sensitive disclosure and should be minimised, restricted to the assessor, and followed by credential rotation/revocation as appropriate. Prefer assessor-specific limited credentials or a documented alternative where feasible.
- The academic demo uses fictional inventory data and informational prices; it does not process genuine payment-card information.
- The npm audit result records known dependency advisories at one point in time, not a general security certification.
Testing Summary — 5 December 2026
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
Not yet evidenced as complete
- Repeated concurrency runs and create/edit/cancel stress combinations.
- Full requirements A–I acceptance test matrix and public date-filtering check.
- Screen-reader, keyboard accessibility and cross-device usability audit.
- Clean-ZIP fresh-install smoke test and final report references.
- Live production deployment/performance checks (deployment is optional for assessment, not automatically an outstanding mandatory requirement).
Evidence principle
A PASS belongs to the specific test performed, with its date, method and
observed output. A successful scenario must not be presented as proof that the
system contains no other defects.

Evidence Collection — 5 December 2026
Preserve screenshots and/or reproducible records of: three demonstration account roles; public equipment search and location filters; Worker registration; community equipment submission, inspection, owner valuation and publication; rental terms and successful/failed bookings; Worker edit/cancel and notification bell; Administrator reservation, library and equipment management; denied unauthorised actions; compact/expanded Leaflet, location permission and planned route; TypeScript, ESLint, build, npm audit output; and Git history.

Retain the complete original CON-001 terminal output as separate test evidence,
including the Worker 1 rejection, Worker 2 confirmation, Firestore 1/1 stock
values, PASS line and cleanup. Do not embed confidential keys or credentials.

Next Development Stage
1. Audit and document assessment criteria A–I with feature/code/evidence references; resolve any confirmed gap, especially date-specific catalogue searching.
2. Add selected negative and regression scenarios around bookings and permissions where justified by the assessment and remaining development time.
3. Update the README and AE2 technical report, including the measured CON-001 result and clearly stated limitations.
4. Reconcile AE1 analysis/design report with final architecture and evidence.
5. Build, inspect and smoke-test the final private assessment ZIP, then verify commit history and submission instructions.
Development Log Maintenance
Historical entries are preserved as milestones at their original dates; more
recent DEV entries supersede earlier 'planned' or 'pending' status statements.
Update exact dates/commit hashes using git log. Never record a test outcome that
was not observed. Avoid publishing secrets in Git or documentation.
DEV-034 — Slot-Based Rental Availability Design and Unit Tests
Date: 7–8 December 2026 (implementation and verification period)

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
Date: 7–8 December 2026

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
Date: 7–8 December 2026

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
Date: 8 December 2026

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
The test demonstrates the two observed concurrent scenarios and their cleanup,
not a proof of all possible concurrency cases. Additional create/edit,
edit/edit and cancel/create races remain potential regression work.
Current Implementation Status — 8 December 2026
This section supersedes the snapshot labelled "Current Implementation Status —
5 December 2026" above; that section is preserved as historical evidence.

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
Still pending or not independently demonstrated:
- Git commit and remote push for this migration milestone. Commit IDs and
  timestamps must be read from Git, not inferred.
- Formal A–I assessment acceptance matrix and full AE2 technical report.
- Clean installation / build / final assessment ZIP smoke test for this
  latest slot-aware version; earlier build results predate the migration.
- Expanded accessibility, mobile and negative-case regression coverage.
- Managed Firestore backup/restore rehearsal; a private local JSON backup
  exists, but full restoration was not tested.
- Production deployment: not present during these tests.
The previously listed "No-show fee simulations" and "physical check-in"
remain deferred. In contrast, the earlier item "15:00 return / 17:00
same-day reavailability" is now implemented and must no longer be listed as
outstanding in the current project summary.
Testing Summary — 8 December 2026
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
Next Development Stage — after 8 December 2026
1. Review git diff and ensure private credentials remain ignored; retain
   the CON-002 test in tests/ and keep temporary migration tools outside
   the repository.
2. Run a clean build for the latest code and review any errors.
3. Commit and push the tested slot migration milestone; record actual commit
   hashes, dates and push result in this log once confirmed.
4. Complete criterion A–I evidence mapping, current README and AE2 technical
   report, including reproducible test commands and honest limitations.
5. Prepare a clean submission ZIP excluding node_modules, .next,
   service-account keys, local backups and other credentials; verify the
   assessment packaging and final GitHub link.
Evidence principle: results are reported only for the specific executions
observed. Credentials, private backup files and sensitive profile contents
must not appear in the repository or public assessment screenshots.