Career Growth Tracking App – Product Spec (v1)

Status
- Spec state: expanded and aligned with current implementation
- Product state: MVP scaffold implemented in `levelup-app/`
- In progress: hardening, data migrations, and production deployment choices
- Open questions: listed at the end

1. Purpose
Build an internal web app that helps employees and managers track career growth against the company ladder, collect evidence, review progress, and support growth conversations.

2. Product Goals
- Help employees understand what is expected at their current and next level
- Help employees collect clear evidence against expectations
- Help managers review growth consistently and give actionable feedback
- Show progress toward the next level in a simple, transparent way
- Give admins a structured way to manage the ladder and export data

3. Non-Goals
- No promotion automation
- No compensation workflows
- No calibration workflows in v1
- No external HRIS or review-tool integrations in v1
- No performance review replacement

4. Confirmed Tech Choices and Product Decisions
- App stack: Next.js + Postgres + Prisma
- User-manager relationships: managed manually inside the app
- Authentication: support both Microsoft SSO and in-app account creation/login
- Evidence privacy: private evidence is visible only to the employee; shared evidence is visible to the employee, their direct manager, and admins
- File upload limit: 5 MB per file
- Allowed file types: .png, .pdf, .txt, .xlsx, .csv, .jpeg
- Review model: evidence-level review only in MVP
- Manager visibility scope: direct reports only

5. Users and Roles

5.1 Employee
Can:
- Sign in
- Create an account in-app if they do not use Microsoft SSO
- View their assigned career path and current level
- View the next target level
- View pillars and expectations for the target level
- Add, edit, and delete their own evidence
- Set evidence visibility to private or shared
- View manager comments and review outcomes on shared evidence
- View their progress dashboard

Cannot:
- Review their own evidence as a manager
- Edit the ladder
- View other employees unless separately allowed in a future version

5.2 Manager
Can:
- View direct reports only
- View each direct report’s assigned path, current level, target level, shared evidence, and progress
- Review shared evidence submitted by direct reports
- Mark evidence as validated, refused, or challenged
- Leave comments on reviewed evidence
- View team overview dashboard

Cannot:
- View private evidence of employees
- Edit company ladder unless also admin
- Review employees outside their direct reporting line unless also admin

5.3 Admin
Can:
- Manage career paths, levels, pillars, and expectation items
- Manage user assignments for path, current level, target level override, and manager
- View all users and records
- View private and shared evidence for operational/admin reasons
- Export data to CSV
- Configure basic system settings needed for v1

6. Ladder Model
The ladder is the core structure used for tracking growth.

6.1 Hierarchy
- Career Path
- Level
- Pillar
- Expectation Item

6.2 Shared Levels
Some levels may be shared across multiple career paths. To support this, the system should treat levels as reusable entities that can be linked to one or more paths.

Current implementation note:
- the current schema stores expectations at the level entity only, not at a path+level combination
- because the imported 2025 H2 ladder contains path-specific expectations for similarly named levels, the current app stores imported levels as path-scoped level records when needed (example: `Data Engineer · Engineer II` and `Data Scientist · Engineer II`)
- truly shared levels can still be reused across paths when the expectations are the same
- a future schema revision can introduce explicit path-level expectation scoping if we want shared display names without path-qualified level names internally

6.3 Default Pillars
The default pillars in v1 are:
- DEX
- STR
- WIS
- CHA

These should be configurable by admins, but the app may seed them by default.

6.4 Expectation Item
Each expectation item should include:
- id
- pillar
- level
- title
- description
- optional guidance text
- active/inactive status
- sort order

7. Core Domain Objects

7.1 User
Fields:
- id
- email
- display name
- password hash nullable for SSO-only accounts
- auth provider type or linked providers
- role or roles
- manager id
- assigned career path id
- current level id
- target level id
- active status
- created at
- updated at

Notes:
- Target level defaults to the next level above current level within the assigned path
- Admin may override target level if needed
- A user may authenticate through Microsoft SSO, email/password, or both if account linking is supported

7.2 Evidence
Evidence is attached to one expectation item by default in v1.

Fields:
- id
- employee id
- expectation item id
- title
- description
- evidence type
- visibility
- status
- created by
- created at
- updated at

Evidence types in v1:
- text note
- link
- file upload

Visibility in v1:
- private: visible to employee and admins only
- shared: visible to employee, their direct manager, and admins

Important rule:
- Managers can only review shared evidence
- Private evidence does not count toward manager-visible review queues until the employee changes it to shared

7.3 Evidence Attachment
Fields:
- id
- evidence id
- file name
- content type
- storage key or url
- file size
- uploaded at

Validation rules:
- max 5 MB per file
- allowed types: image/png, image/jpeg, application/pdf, text/plain, text/csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet

7.4 Review
A review is a direct manager action on a shared piece of evidence.

Fields:
- id
- evidence id
- reviewer id
- outcome
- comment
- created at
- updated at

Review outcomes in v1:
- validated
- refused
- challenged

Rules:
- Only the employee’s current direct manager may review evidence in v1
- The latest review outcome determines the current evidence review state
- Review history should be retained

8. Permissions and Visibility

8.1 Employee Access
Employees can:
- View and manage their own evidence, whether private or shared
- View reviews and comments on their own shared evidence
- View their own progress dashboard

8.2 Manager Access
Managers can:
- View employees in their direct reporting line only
- View shared evidence of direct reports
- Review and comment on shared evidence of direct reports
- View team dashboard data for direct reports

Managers cannot:
- View private evidence
- Review evidence for employees outside their direct reports

8.3 Admin Access
Admins can:
- View and manage all ladder data
- View all users
- View all employee records
- View both private and shared evidence
- Export all allowed data

9. Main Workflows

9.1 Employee: Track Progress
- Sign in with Microsoft SSO or in-app login
- Land on personal dashboard
- See current level, target level, and progress summary
- Open a pillar
- Open an expectation item
- Add evidence tied to that expectation item
- Choose whether evidence is private or shared
- Return later to edit or delete evidence
- Review manager comments and statuses on shared evidence

9.2 Manager: Review Evidence
- Sign in
- Open team dashboard
- Select a direct report
- Open their expectation items and shared evidence
- Review a piece of shared evidence
- Mark it validated, refused, or challenged
- Leave a comment

9.3 Admin: Manage Ladder
- Sign in
- Open admin area
- Create or edit path, levels, pillars, and expectation items
- Assign users to path/current level/manager
- Export data to CSV

10. Progress Model
The app should show progress toward the employee’s target level.

10.1 Coverage Percentage
Definition:
- Percentage of target-level expectation items that have at least one evidence item attached, whether private or shared

Formula:
- coverage % = expectations with at least 1 evidence / total target-level expectations * 100

10.2 Validated Percentage
Definition:
- Percentage of target-level expectation items that have at least one shared evidence item whose latest review outcome is validated

Formula:
- validated % = expectations with at least 1 validated shared evidence / total target-level expectations * 100

10.3 Pillar Breakdown
For each pillar, show:
- number of expectations
- number with any evidence
- number with validated evidence
- coverage %
- validated %

10.4 Team Overview
For managers, show for each direct report:
- employee name
- current level
- target level
- coverage %
- validated %
- count of challenged evidence
- count of refused evidence
- last activity date

Manager note:
- coverage % for managers should reflect shared evidence only, since private evidence is not visible to them
- employee-facing coverage % reflects all evidence

11. Dashboards

11.1 Employee Dashboard
Should include:
- current level and target level
- overall coverage %
- overall validated %
- pillar-by-pillar breakdown
- recent manager feedback
- expectations needing evidence
- shared evidence that was challenged or refused and needs action
- a pillar toggle for target-level pillars
- an expectation list for the selected pillar
- clicking an expectation opens a dialog showing a summary of existing evidence and a form to add new evidence directly for that expectation
- employees can edit existing evidence from the same dialog
- after create/edit actions, the dashboard should preserve the selected pillar and expectation dialog context when possible
- the dialog should behave like a proper dismissible overlay rather than a full-page navigation jump

11.2 Manager Dashboard
Should include:
- list of direct reports
- summary of each report’s progress
- filters by path, level, and progress state if easy to support
- drill-down into a single employee

v1 assumption:
- Evidence can be reviewed at any time; no separate submit-for-review step is required for MVP

11.3 Admin Dashboard
Should include:
- high-level counts of users, paths, levels, expectations, and evidence
- recent exports if easy to support
- shortcut access to ladder management and user assignments

12. Evidence Lifecycle

12.1 Evidence Status
Evidence status in v1:
- draft
- reviewed

Rules:
- New evidence starts as draft
- Once any review exists, status becomes reviewed
- Evidence may still be edited after review in v1, but edits should be tracked in timestamps
- If a reviewed evidence item is edited, the latest review remains in history; implementation may optionally flag it as needing re-review later, but this is not required for MVP

12.2 Review Handling
- A direct manager can create a review for a shared evidence item
- The latest review outcome is the current outcome shown in UI
- Historical reviews should be retained rather than overwritten

13. Ladder Management

13.1 Admin Capabilities
Admins should be able to:
- create/edit/archive career paths
- create/edit/archive levels
- create/edit/archive pillars
- create/edit/archive expectation items
- reorder expectation items within a pillar and level

13.2 Integrity Rules
- Expectation items belong to one level and one pillar
- Users must have one assigned path
- Users must have one current level
- Target level is derived from current level within the assigned path unless manually overridden
- Archived ladder items should not be assignable, but historical records should remain visible

14. Authentication and Provisioning

14.1 Authentication Methods
The app supports two authentication methods in v1:
- Microsoft SSO
- In-app account creation with email and password

14.2 Provisioning
v1 behavior:
- Users may be created through self-service sign-up or on first successful Microsoft SSO login
- Admins can later complete missing assignments such as manager, path, and level
- No external directory sync is required in v1

14.3 Roles
v1 rules:
- Roles are stored in the app database
- Default role for new users is employee
- Admin role is assigned manually
- Manager capabilities are granted when a user has at least one direct report, or via explicit role if implementation prefers clarity

15. CSV Export
Admins should be able to export at least:
- users
- ladder structure
- evidence records
- review records
- progress summary by employee

v1 requirement:
- Exports should be downloadable as CSV files from the admin area

16. Audit and History
v1 should capture at least:
- created at
- updated at
- created by where relevant
- review history

Preferred if simple to implement:
- retain timestamps for evidence edits

17. Suggested MVP Screens
- Sign in page
- Sign up page
- Employee dashboard with pillar toggle and expectation dialog
- Expectation detail view with evidence list
- Add/edit evidence form
- Manager team dashboard
- Manager employee detail view
- Review evidence panel
- Admin ladder management screens
- Admin user assignment screen
- Admin export screen

18. Suggested Technical Shape
These are now implementation recommendations aligned with chosen stack.

18.1 App Shape
- Next.js app
- Postgres database
- Prisma ORM
- File storage for uploads

18.2 Minimum Entities to Implement First
- users
- auth_accounts or equivalent auth linkage table if needed
- career_paths
- levels
- path_levels join table if levels are shared across paths
- pillars
- expectation_items
- evidence
- evidence_attachments
- reviews

19. Acceptance Criteria for MVP
MVP is complete when:
- users can sign in with Microsoft SSO or local credentials
- users can create accounts in-app
- admins can manage the ladder
- admins can assign employees to path/current level/manager
- employees can add, edit, and delete evidence for expectation items
- employees can choose private or shared visibility for evidence
- managers can review shared evidence from direct reports and leave comments
- employees and managers can view progress dashboards
- admins can export CSV data

19.1 Current Implementation Snapshot
Implemented in `levelup-app/`:
- Next.js app scaffolded
- Prisma schema created for auth, ladder, evidence, reviews, and assignments
- local auth and optional Microsoft auth wired into the app shape
- employee dashboard implemented
- manager dashboard and review flow implemented
- admin ladder, user assignment, and CSV export screens implemented
- local file upload and protected file download route implemented
- seed script, Docker Compose Postgres setup, bootstrap dev script, environment example, baseline sanity/test suite, and ladder JSON import support added

19.2 Testing Strategy
The implementation should maintain a layered automated test suite:
- unit tests for pure helpers and validation logic
- integration tests for server actions, auth callbacks, dashboard data loaders, and export routes with mocked boundaries
- end-to-end tests for the highest-value user journeys: sign up/sign in, employee evidence flow, manager review flow, and admin export access

Testing notes:
- aim for full functional coverage of MVP rules from this spec
- aim for near-complete application code coverage on app-owned modules; generated framework code and external libraries are excluded
- when some browser-level flows are impractical to execute in CI without extra services, keep them covered at integration level and provide executable E2E specs for local/CI environments that can run Postgres and the app server

Not yet hardened for production:
- migrations/history strategy
- production file storage provider
- account linking rules for local + Microsoft auth on same email
- domain restriction policy for self-sign-up
- deeper validation

20. Open Questions / Blockers
These are the remaining open decisions. They do not block initial scaffolding, but they should be resolved during implementation.

20.1 File Storage Choice
- For uploaded files, should v1 use local/dev storage only at first, or should it target a production storage provider from the start?
  - Example options: local disk for dev, S3-compatible storage for prod, Vercel Blob, etc.

20.2 Account Policy
- Should self-service sign-up be open to anyone, or restricted by allowed email domains?
- If a user signs up locally and later signs in with Microsoft using the same email, should those accounts be linked automatically or require admin action?

20.3 Ladder Editing UX
- Is manual CRUD enough for v1, or is CSV import required for the ladder itself?

20.4 Branding / UI Constraints
Resolved for current implementation:
- The app theme should align with Agile Lab brand cues taken from `https://www.agilelab.it/`
- Primary brand colors for the UI are deep navy `#0E1F53`, teal `#02A4BD`, bright cyan `#60EFF2`, and white-based surfaces
- The product name remains `LevelUP`, but screens should visually signal that it is an Agile Lab internal product
- The UI should keep strong contrast, clear focus states, and responsive layouts while applying the branded theme
