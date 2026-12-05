# CampusConnect backend audit

## Verified results

- Existing design preserved; no fabricated listings, students, or statistics added to production.
- Live integration suite: **126 assertions passed** using five independently signed-in QA accounts across two isolated institutions. Generated accounts, records, institutions, conversations, and uploads were removed; final counts confirm zero generated QA accounts/institutions and zero production listings.
- Regression suite: **23 tests passed** covering matching weights, photo capabilities, routing, and offline registration guards.
- Latest application check: **build OK**.
- Real browser flows verified: password sign-in, roommate request submission and recipient acceptance, fresh message delivery across two open signed-in screens without a refresh, notification mark-all-read, owner rent edits and readback, institution approval, public property/photo reads, and location/budget filters.

## Existing screen/action inventory

| Surface | Connection and checks | Verification |
|---|---|---|
| Homepage search/categories | Actual approved property query; search passes location/type/budget to discovery | Source audit; public browser reads |
| Accommodation discovery | Public server query applies location/property/institution search, type, rent, food, AC and furnished filters before the result limit | Location/budget browser tests; other filters source-audited |
| Map | Saved property coordinates only; no fabricated property markers | Source audit; existing browser-only map boundary retained |
| Shared-room discovery | Approved room query, location/rent filters, real count; inapplicable property-only controls disabled | Source audit; live publication/closure checks |
| Sign-in/sign-up/recovery | Real email/password calls, confirmation-required signup, public password-reset page | Sign-in verified; email delivery and recovery-link round trip remain unverified |
| Personal/owner profile | Own profile/preferences/business persistence; restricted account chooser | Live CRUD and role checks; existing onboarding tests retained |
| Verification | Own private upload; atomic submission bound to current enrollment/institution; stale submissions rejected | Real upload, download denial, moderator download and approval tested |
| Owner properties | Own pending read/create/edit/deactivate/delete; edits require review; exact uploader/property photo binding | Live operations; browser edit/approve/readback |
| Room inventory | Existing inventory relationships and owner access; beds cannot exceed capacity | Live insert/update and publication protection; no new inventory editor added |
| Student room posting | Student-only institution-bound create/edit/close with owner-bound image paths | Live submission, negative-value rejection, approval and closure |
| Saved homes | Own save/unsave/read; saved list and counts invalidated after changes | Live save/unsave and private read denial |
| Property detail/enquiry | Approved detail read, real owner projection, enquiry insertion and owner chat response | Live enquiry privacy and response checks; public photo browser test |
| Roommate discovery/matching | Safe projection of opted-in verified student peers at same institution; established six-weight matching | Live discovery privacy and matching regression tests |
| Requests | Real insert; duplicate denial; recipient accept/decline, sender withdraw; scoped live updates | Live request/accept and browser acceptance |
| Messages | Participant-only writes/reads; column-restricted read receipts; both blocking directions enforced | Live cross-account access tests and fresh two-browser delivery |
| Notifications | Event-triggered records; own reads/read markers only; scoped debounced live updates | Live field-tampering denial and browser mark-all-read |
| Reports/blocks | Real target-bound report insertion, institution resolution, block insertion/removal | Live target spoofing, report resolution and reverse-block tests |
| Administration | Institution-scoped verification/property/room review, suspension, removal, settings, counts and audit trail | Isolated moderator live tests and property approval browser flow |
| Dashboard/navigation/logout | Real role/profile/count reads; saved-read errors visible; sign-out errors surfaced | Source audit and signed-in navigation |
| About/how-it-works/privacy/footer | Informational content and internal links, not application records | Source audit; external community/contact destinations have not been supplied |

## Security changes

- Column-specific updates prevent changing conversation membership, notification text, or enquiry ownership through otherwise owner-scoped update policies.
- Verification files must be the submitting user's own uploaded objects; review cannot approve an old institution/enrollment snapshot.
- Published photos/inventory cannot be inserted, updated, or deleted outside review; approved underlying photo files cannot be deleted directly.
- Database validation covers money, capacity, bounded text, report target consistency and photo references; RLS remains enabled on all application tables.
- Added missing foreign-key/owner/institution indexes; public reads use anon-RLS publishable clients, not privileged reads.
- Upload buckets stay private with server-enforced MIME restrictions and 5 MB limits.

## Not complete / external blockers

- Approved NMITD domains and the first designated registered administrator await the user; manual verification remains supported and tested.
- Actual confirmation-email delivery and password-recovery email/link round trips were not verified. Generating a recovery sign-in link with privileged credentials was refused; no bypass was attempted.
- Published offline behavior awaits publication and is outside this backend-only audit.
- This is not a certification of production readiness or a replacement for an independent security assessment; broad abuse/rate-limit testing and every possible concurrent operation are not covered.

## Repeatable tests

```sh
bunx vitest run --maxWorkers=2
bun src/test/backend.integration.ts
```

The live suite requires managed server-side credentials, creates explicitly labelled temporary QA records, and removes them in normal completion/error cleanup. Do not publish retained `--keep` fixtures. Their browser state contains credentials and belongs only under `/tmp/browser`, never in the repository.