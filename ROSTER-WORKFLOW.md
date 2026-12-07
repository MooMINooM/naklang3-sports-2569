# Athlete rosters and certificates

School portal: `registration.html`. Teachers choose sport and division, download a UTF-8 CSV template, preview the table, save, and submit. A replacement CSV changes only that school's selected event. Shared teams display both schools and share one quota. CSV columns, in order: `คำนำหน้า,ชื่อ,นามสกุล,ชั้น,เลขเสื้อ` (shirt is optional).

Maximum roster per team/event/gender: kindergarten football 10; other football 15; volleyball 12; takraw and petanque 5. Limits are enforced server side across all applications and joint members. Primary volleyball/takraw/petanque accepts ป.1–ป.6; primary upper football remains ป.4–ป.6.

Organizer confirms a complete team roster to lock submissions. Reopening requires a reason and revoking existing team certificates first. Roster confirmation and event release actions are audited. Existing school access codes remain unchanged.

Organizer uploads a background and adjusts all certificate text fields with a live preview. Use an image without text: the system adds the issuer, introductory sentence, athlete, school, award, event, tournament, sportsmanship message, date and signatory. An approved signature image may already be included in the background. Templates are snapshotted once and shared by issued certificates, rather than copied per athlete.

After every match of an event has a real result, the organizer releases that event. Every confirmed athlete receives one certificate: champion, first/second/third runner-up for places 1–4, otherwise participant. Releasing again is idempotent; changed results require reissuing, and old certificates fail verification. Download supports individual PDF and a combined PDF of that school's selected event. Updating the template does not alter previously issued certificates.

State remains in the existing private enrollment document; no unrelated SchoolWeb table is changed. API authentication and optimistic version checks are retained. No rosters are exposed on public bootstrap.

Validation:
- `node tests/roster-workflow.mjs`
- `node tests/registration.mjs`
- Browser: serve this folder on port 8765, then `CHROMIUM_EXECUTABLE=/path/to/chrome node tests/roster-ui.mjs` (or use Playwright's installed Chromium).

Organizer registration opens with a school-by-event matrix, separated by sport. It includes eligible schools with zero registrations, distinguishes drafts, submitted, confirmed, and returned rosters, and excludes nonparticipants. Team cells open the matching school/event detail directly; empty cells preselect CSV import. Shared teams show each school's count and the combined team quota. The organizer can filter missing submissions, waiting review, confirmations, returned rosters, and school names. The matrix keeps school names and headers visible while scrolling.

Overview validation: `node tests/roster-overview.mjs`; browser `node tests/roster-overview-ui.mjs` against the local port 8765 server.

Participation PDFs are available immediately for saved rosters, before approval or competition results. These are computed from the current roster without persisting certificates or blocking CSV replacement. Public verification checks the current athlete's name and school against a deterministic code; deleting/changing a name invalidates the earlier code. An active organizer-issued award certificate takes priority, including downloads from an older participation link. Final award issuance still requires completed real results and confirmed rosters.

## Direct task navigation (December 2026)

Organizer tasks have separate primary buttons: roster submission overview, school access codes, admission settings, certificate issuance/downloads, and certificate template design. School/team settings have visible tabs for school registry, joint teams, middle schools, and group management. Printing and CSV export are always visible in the match workspace.

The school portal has three direct tasks: roster/status, CSV upload, and certificates. Saving an upload returns to the roster for review and submission. Existing registration locks and quotas still apply.

`button-choices.js` presents select options as visible buttons while retaining the original form fields and change handlers. It observes option/disabled changes, retains required validation, and skips intentionally hidden controls such as the existing sport-filter backing field. `button-navigation.css` supplies shared desktop and mobile layout. No data schema or access permissions changed.

Browser checks: `tests/button-navigation-ui.mjs`, `tests/roster-ui.mjs`, and `tests/roster-overview-ui.mjs` (local HTTP port 8765; optional `CHROMIUM_EXECUTABLE`).
