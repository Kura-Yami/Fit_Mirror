# Fit Mirror — product and build plan

**Updated:** December 8, 2026
**Audience:** founders, designers, developers, potential collaborators
**Companion document:** [APP_SPEC.md](APP_SPEC.md)

## 1. Goal

Help beginners and people without easy access to a gym learn exercise form from creator videos, build a repeatable routine, and see their progress. Fit Mirror combines a short-video fitness feed, a personal workout calendar, phone-camera form guidance, and an eventual rewards marketplace. Anyone can publish a workout; users choose creators they trust. The first exercise with automated rep verification is the floor push-up.

The project began as a [Solana hackathon prototype](https://devpost.com/software/fit-mirror). That page describes the original browser and devnet demonstration. This plan describes the newer React Native app and the proposed production system; the prototype's claims about on-chain payouts must not be read as claims about the current phone build.

## 2. Product principles

1. **A useful workout comes first.** Feed, instruction, practice, and planning must work without a wallet.
2. **Count quality, not camera movement.** A verified set needs 10 correct reps. A failed rep explains the reason and does not count.
3. **Make difficulty adaptable.** A user can pause, repeat without rewards, try an easier variation, or progress when ready.
4. **Keep rewards affordable and auditable.** The app records rewards only after server-side checks; any real-world redemption needs a funded inventory and a partner.
5. **Give creators control.** They can publish, manage their limited catalog, and choose whether viewers may export a video beyond the app.
6. **Respect the user's space and privacy.** Pose tracking should run on the phone where possible; full workout footage is not needed for a reward claim.

## 3. Current starting point

| Area | Current repository/build | Next production step |
| --- | --- | --- |
| Platforms | React/Vite website and installable React Native Android APK; iOS source can be built on a Mac | Finish iOS device testing and app distribution |
| Feed and creator posts | Mobile feed, local preview posts, and a Supabase integration path for signed-in posting | Verify live backend, moderation, feed ranking, creator controls |
| Push-up form | On-device native pose detection, live cues, 10-rep gate, pause/resume, landscape camera view | Validate with varied people, phones, lighting, and camera positions |
| Calendar | Weekly day selection, local completion checkmarks | Account sync, reliable time-zone/day rules, reminders |
| Downloads | In-app offline copy; external export shown only with creator consent | Deletion notice/grace flow and account/device policy |
| Rewards | Local **test FIT** ledger and redemption previews | Server-owned ledger, fraud controls, budget, partner inventory, then optional Solana payout |
| Wallets | Website/hackathon integration exists; current mobile flow is a preview | Design mobile wallet handoff, signing, return links, and recovery |

The current signed-out mobile flow can be demonstrated end to end without a camera using **Preview a completed set**. That button awards only local test FIT and must remain unavailable as a production reward path. Live Supabase behavior and production token transfers have not been verified in this build.

## 4. Release sequence

The order below is based on dependencies, not fixed delivery dates. Finish each exit check before accepting money or offering real goods.

### Milestone A — Reliable workout pilot

**Deliver:** a polished Android/iOS push-up experience; clear camera setup and framing guidance; 10 correct reps; instant explanation for depth, alignment, top position, or missing landmarks; pause/resume during the same local day; results and today's calendar checkmark; a way to switch to an easier video when a set is abandoned. Show an advanced suggestion only after the user demonstrates readiness, never solely because the reward limit was reached.

**Build:** collect consented, diverse test sessions; define a push-up rubric with exercise experts; compare pose results to human labels; test portrait/landscape, left/right views, body sizes, clothing, lighting, assistive variations, and low-end phones. Treat knee, incline, and wall push-ups as separate workout types with separate criteria. If the full body is out of frame, pause verification and explain how to reposition the phone.

**Exit check:** real testers can finish and resume a set, understand why reps fail, and report obvious false counts. No reward depends on a manual or simulated completion.

### Milestone B — Social and planning foundation

**Deliver:** account sync, creator upload/edit/delete, search and feed filters, save/like/follow, workout detail, weekly plan, history, reporting, and moderation. Limit each creator to 10 active push videos, 10 pull videos, and 10 legs videos (30 total). An update replaces a version in the same slot; deleting frees a slot only after the old version is retired. Make the reward rules refer to a stable workout/version identity so deleting and reposting cannot reset the 100 FIT allowance.

**Build:** verify the Supabase project and schema, row security, storage access, upload limits, video processing, account data deletion, and cross-device synchronization. Process creator reference videos before making them eligible for tracking. A creator's video must show the relevant joints and be mapped to an exercise variation; users should be compared by movement phase and joint geometry, not synchronized timestamps or raw body proportions.

**Exit check:** a new user can find, save, schedule, play, and finish an eligible workout on another device. Moderators can remove harmful or misleading posts. A creator cannot bypass catalog limits by editing or reposting.

### Milestone C — Reward rules in a controlled pilot

**Deliver:** server-owned completion events and a **non-transferable test credit** ledger. A verified, eligible completion awards 5 test FIT once per workout per local day, subject to 40 per user per day and 100 lifetime for that workout. Unused daily earning capacity expires at local midnight; earned balance remains until spent under the program's terms. Replays remain possible after a workout's reward limit. Manual logs, offline viewing, and preview completions award zero.

**Build:** idempotent claim endpoint, unique constraints, rate limits, device/account risk checks, abuse review, ledger corrections, and an admin budget dashboard. Store the user's chosen time zone and define how changes, daylight-saving transitions, and late submissions are handled. Test farming with many accounts/videos, clock changes, reinstalled devices, and repeated requests.

**Exit check:** the server rejects duplicate, over-cap, unsupported, and replayed claims even if a client is modified. The team can reconcile every issued credit to one accepted completion and pause issuance instantly.

### Milestone D — Creator support and meaningful redemption

**Deliver:** creator profiles and reputation, optional tips and subscriptions, a small rewards catalog with published prices and limited inventory, redemption status, refunds, and support flows. Start with a partner-provided coupon or other capped benefit. Do not promise a free annual gym membership before a gym agrees to supply one and its actual cost is covered.

**Build:** model reward funding separately from creator earnings. Decide whether tips come from purchased credits, earned credits, or direct payments; settle creator funds only through a supported, reviewable flow. Confirm age, tax, payment, platform, and consumer obligations with qualified advisors before accepting money or distributing valuable tokens. Use an AI practice assistant for explanations and encouragement, clearly labeled; do not present it as a certified coach or use it to diagnose injuries.

**Exit check:** every redeemable item has a real supplier, available quantity, cost ceiling, fulfillment path, and failure/refund procedure. Creator income and reward obligations are covered by a budget.

### Milestone E — Solana integration and broader exercises

**Deliver:** optional wallet connection and a small, capped Solana pilot after the in-app reward system is proven. The app may hand the user to a supported mobile wallet or secure web flow, then return by deep link; the exact Phantom/iOS/Android path must be tested on devices. Keep the normal workout flow available without a wallet. Add a second exercise only after its movement and safety rubric can be validated like the push-up rubric.

**Build:** choose whether FIT is an on-chain token, an off-chain credit, or both; define custody, minting, transferability, redemption, fees, and who pays them. Require server authorization before any payout, reconcile transactions, and cap treasury exposure. Do not equate a devnet demonstration with production funds. Investigate current store and wallet rules before shipping this phase.

**Exit check:** a failed or repeated wallet handoff cannot duplicate a payout; balances reconcile; a user can recover from a lost wallet or understand the program's stated limits.

## 5. Reward economics to validate

At the proposed rate, eight eligible workouts can produce the **40 FIT daily maximum**. A single workout pays at most **20 completions × 5 = 100 FIT**; at twice a week, reaching that cap takes approximately **10 weeks**. The theoretical maximum for a continuously active account is **40 × 365 = 14,600 FIT per year**. This is a liability measure, not a promised cash value. A gym membership's FIT price cannot be set responsibly until the cost, sponsor funding, redemption volume, and fraud loss are known.

Before real rewards, write a budget model with active users, qualifying completion rate, cost per reward, partner discount, issued FIT, unspent FIT, redemption rate, and reserve. Set inventory and per-period issuance ceilings. If a sponsor provides $1,000, treat that as a finite experiment budget; it does not make a year of free memberships sustainable by itself.

## 6. Team workstreams

| Workstream | Concrete work |
| --- | --- |
| Product/design | Onboarding, camera setup, failed-rep feedback, easier/advanced discovery, creator upload, deletion notice, wallet explanation |
| Mobile | Shared navigation/state, Android/iOS camera, video player, offline media, deep links, accessibility, release builds |
| Pose and exercise quality | Creator reference processing, phase-aware form checks, test dataset, human review, thresholds by variation |
| Backend | Accounts, content, calendar sync, moderation, stable workout identity, ledger, claim endpoint, analytics |
| Partnerships/operations | Coaches or exercise reviewers, equipment/gym/meal partners, fulfillment, customer support, creator standards |
| Legal/compliance | Age/parent rules, privacy and camera data, health claims, token/payment structure, app-store review |

## 7. Decisions still needed

1. What minimum tester accuracy and false-accept rate are good enough before an exercise can award value?
2. Which account/time-zone policy handles travelers and deliberate clock changes without penalizing honest users?
3. Which exact benefits can a partner actually fulfill, at what cost and inventory?
4. Are FIT rewards permanently off-chain credits, or should qualified credits later be claimable on Solana? If both, what is the conversion and loss/recovery policy?
5. What proof, review process, and pay structure qualify someone as a verified coach? Until then, use creator reputation and an explicitly labeled AI practice assistant.
6. When can parent-linked teen accounts launch, and which social, camera, wallet, and payout features must be disabled for them?

The [detailed app specification](APP_SPEC.md) defines the intended user flows and rules behind these milestones.
