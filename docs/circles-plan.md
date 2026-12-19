# Private circles: plan

Status: design only. Nothing here is deployed or wired into the app.

## What a circle is
A small, invite-only group (family, a hifz class) with one shared weekly page goal. Members see encouragement and one line: "3 of 5 reached this week's goal". There is no leaderboard, no streaks and no per-person numbers.

## Privacy rules
- Members store only `reachedGoal` (true/false) and `weekStart`. Page counts, verses read and notes never leave the device.
- Invites are long random codes that expire (max 7 days) and cannot be read or listed by clients.
- Anyone can leave; the owner can remove members or delete the circle.
- Members need a Tilawah account (the app already has Firebase auth). Guests cannot join.

## Build order
1. Test `firestore.rules.circles.draft` in the Firebase emulator (rules-unit-testing). Cases: non-member cannot read; expired or wrong invite cannot join; member cannot write another member's document; extra fields are rejected; owner can remove a member.
2. Verify `getAfter` for the owner's own member document when the circle and member are created in one batch.
3. Merge the rules into `firestore.rules`, deploy to a staging project first.
4. Client: create circle, generate invite link, join screen, circle page with the encouragement line.
5. Weekly rollover: each client sets `reachedGoal` for the new `weekStart` the first time it opens that week.

## Open questions
- Should the owner be able to see who has not reached the goal? (Recommended: no.)
- What happens to a circle when its owner deletes their account? (Recommended: transfer to the longest-standing member or delete after 30 days.)
- Moderation: the owner can remove members, but there is no reporting flow yet.
