# Private circles: plan

Status: **implemented in app code; rules merged but NOT deployed.** The client
(`/circles`, `/circles/join`, `/circles/detail`) and the merged
`firestore.rules` are in the repo. The emulator test suite passes in CI
("Circles rules (emulator)"); the rules still must be deployed to a staging
Firebase project and verified there before production (see step 3).

## What a circle is
A small, invite-only group (family, a hifz class) with one shared weekly page goal. Members see encouragement and one line: "3 of 5 reached this week's goal". There is no leaderboard, no streaks and no per-person numbers.

## Privacy rules
- Members store only `reachedGoal` (true/false) and `weekStart`. Page counts, verses read and notes never leave the device.
- Invites are long random codes that expire (max 7 days) and cannot be read or listed by clients.
- Anyone can leave; the owner can remove members or delete the circle.
- Members need a Tilawah account (the app already has Firebase auth). Guests cannot join.

## Build order
1. Test `firestore.rules.circles.draft` in the Firebase emulator (rules-unit-testing). Cases: non-member cannot read; expired or wrong invite cannot join; member cannot write another member's document; extra fields are rejected; owner can remove a member.
   - Done as `tests/circles.rules.ts` (run `npm run test:emulator`, or the
     "Circles rules (emulator)" GitHub workflow — passing). All cases above are covered,
     plus invite read/list denial, invite expiry limits, circle
     create/update validation, the membership index, and a workspace-rules
     regression check. The suite is excluded from `npm test` because it needs
     the emulator (and a Java runtime).
2. Verify `getAfter` for the owner's own member document when the circle and member are created in one batch.
   - Covered by the "owner can create circle and own member document in one
     batch (getAfter)" emulator test (passing in CI), and exercised by the client's
     `createCircle`, which commits circle + owner member + index in one batch.
3. Merge the rules into `firestore.rules`, deploy to a staging project first.
   - Merged. The draft file was removed; the merged rules add hardening over
     the draft: member-create split into two `allow` statements (owner via
     `getAfter`, invite join) instead of one `||` expression; timestamp/string
     type checks; non-empty circle names; the same name/goal validation on
     update as on create; invites must expire in the future and within 7 days.
   - One addition the draft didn't specify: a per-user membership index
     (`users/{uid}/circles/{circleId}`) so clients can list "my circles"
     without a collection-group query. It is owner-only and created in the
     same batch as joining.
   - **Not yet deployed.** The emulator suite passes in CI; deployment to a
     staging project (then production) is the remaining step and needs
     Firebase project access. Suggested sequence:
     ```bash
     npm run test:emulator        # local (needs Java) or the CI workflow
     firebase deploy --only firestore:rules --project <staging-project>
     # verify circles against staging with NEXT_PUBLIC_FIREBASE_* env vars, then:
     firebase deploy --only firestore:rules --project tilawahh
     ```
     Deploying replaces the whole rules file; the merged file preserves the
     existing workspace/notes rules verbatim.
4. Client: create circle, generate invite link, join screen, circle page with the encouragement line.
   - Done: `/circles` (list, create, join-by-link), `/circles/join` (invite
     landing + confirm), `/circles/detail` (encouragement line, your week,
     owner invite/settings/members/delete, member leave). The client follows
     the existing Firestore REST pattern (`src/lib/circles.ts`).
   - Members who haven't opened the circle yet this week count toward the
     member total but not as reached; stale index entries (circle deleted, or
     you were removed) are pruned automatically when listing.
5. Weekly rollover: each client sets `reachedGoal` for the new `weekStart` the first time it opens that week.
   - Done on the circle page: weeks start Monday (device-local). On open, a
     stale `weekStart` is reset; `reachedGoal` flips to true automatically
     when this device's reading log already meets the goal, or via the
     "I reached this week's goal" button. Within a week it never flips back.
     (The device reading log keeps 14 days, so auto-detection only covers
     recent reading; the manual mark covers the rest.)

## Open questions
- Should the owner be able to see who has not reached the goal? (Recommended: no.)
  - **Decided: no.** The UI only ever shows the aggregate line. The owner's
    member list shows a short uid and join date for removal purposes, never
    goal status. (Honest caveat: the rules let any member read other members'
    `reachedGoal` booleans — that is how clients compute the aggregate without
    Cloud Functions. The app never displays it per-person.)
- What happens to a circle when its owner deletes their account? (Recommended: transfer to the longest-standing member or delete after 30 days.)
  - **Deferred.** The merged rules keep `ownerUid` immutable on update, so
    transfer is not possible, and the app has no account-deletion flow or
    Cloud Functions. Today an owner should delete the circle before deleting
    their account; an orphaned circle becomes read-only for its members
    (they can still leave). Revisit with a transfer rule or a scheduled
    function if account deletion ships.
- Moderation: the owner can remove members, but there is no reporting flow yet.
  - Unchanged: owner removal only. A member holding a still-valid invite
    learns its code stored on their member document, so treat invite links as
    shareable by members until they expire (max 7 days); owners can revoke a
    link they created on that device.

## Known limitations
- Rules are undeployed until step 3 is run by someone with Firebase project
  access; circles screens will show a could-not-load error until then.
- CI/tooling notes: the emulator needs Java 25+ (firebase-tools v16), and the
  dev-only `firebase` package is pinned to 12.8.0 so only one `@firebase/app`
  copy is installed — see the header of `tests/circles.rules.ts`.
- The most recent invite link is kept in the current browser's local storage
  so the owner can copy/revoke it. On another device the owner can create a
  new link but cannot list or revoke links created elsewhere (by design:
  clients cannot list invites).
- Deleting a circle removes member documents in one batch but cannot remove
  other users' index entries; those are pruned by each member's client on its
  next visit to the circles list.
