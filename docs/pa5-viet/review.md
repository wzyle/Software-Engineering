# PA5 review and defect log

Nguyễn Trọng Văn Viết · 15 December 2026

## HM-49 local verification

The [integration tests](../../apps/api/src/modules/auth/hm49.integration.test.ts) run against Express and memory repositories with real account sessions. The local results in [HM-49.xlsx](HM-49.xlsx) cover room details, saving, private saved lists and reporting. Build 1 remains pending because neither its URL nor a tag was supplied. These runs do not verify Atlas transactions, Cloudinary or the hosted application.

| ID | Reproduction and effect | Resolution and regression check |
|---|---|---|
| V-01 | Send a matching confirmation with an unchanged, letters-only or digits-only new password. The API accepted input the UI rejected. | HM-47 now validates the same rules on the API. The failed-change test verifies a 400 and preserves active sessions. |
| V-02 | Return a room details object instead of a nearby response. The component tried to filter an undefined list and broke the page. | HM-47 checks the array and radius before rendering. The page stays usable and offers retry. |
| V-03 | After logging in on the saved page, two concurrent list requests consumed the retry response. | HM-47 now lets that page load its own list. The account integration test covers 503, retry and removal. |

## HM-50 review of PRs 16 and 17

On an isolated copy of main at 2e71dee, overlay only the app changes from ec804b5 and 22db669, then run npm test. API passed 583 of 583. Web passed 497 of 549. This is a compatibility check of the two branches together. It does not describe either PR’s individual CI status.

| Location | Observed result | Suggested check for the author |
|---|---|---|
| [FeaturedRooms](https://github.com/wzyle/Software-Engineering/blob/ec804b5/apps/web/src/features/search/components/FeaturedRooms.agent.test.tsx) | 20 failures before assertions. The saved-rooms context is missing. | Wrap the render helper in SavedRoomsProvider or supply the current useSavedRooms interface. Cover guest and signed-in states. |
| [ResultCard](https://github.com/wzyle/Software-Engineering/blob/ec804b5/apps/web/src/features/search/components/ResultCard.agent.test.tsx) | 31 failures with the same missing context. | Supply the context and verify the room ID passed to toggle. |
| [SearchPage](https://github.com/wzyle/Software-Engineering/blob/ec804b5/apps/web/src/pages/SearchPage.agent.test.tsx#L276) | The test expected a login callback but recorded zero calls. | Check the current saved-room interaction before changing the assertion. The provider owns the guest prompt on main. |

[PR 16](https://github.com/wzyle/Software-Engineering/pull/16) and [PR 17](https://github.com/wzyle/Software-Engineering/pull/17) both change the testing-agent manifest. Preserve both sets of entries during integration. The search change also guards Enter during IME composition. Verify that committing Vietnamese text leaves the search field open until the next Enter.

## Reviews awaiting deliverables

**HM-48.** No implementation of creation, editing or uploads appeared in main or the fetched task branches. Verify role and ownership, geocoding after address changes, pin changes, file type and size, cancellation without writes, and error recovery before approving.

**HM-57.** The release tag and final test report were unavailable. Reconcile unique case IDs and totals with the release run. Count blocked and unexecuted cases separately. Match every failed execution to a defect and identify the retest build. Check that the final report separates functional coverage, statement coverage, branches and functions by tool.
