# Fit Mirror — detailed app specification

**Version:** working product specification, December 8, 2026
**Audience:** collaborators implementing or reviewing the app
**Implementation plan:** [APP_PLAN.md](APP_PLAN.md)

## 1. Product summary

Fit Mirror is a React Native fitness community for iOS and Android, supported by the existing website. Creators post short exercise videos and routines. Members discover a workout suited to their level, save it to a weekly plan, practice with live phone-camera form guidance, and see progress. The long-term business model includes creator support and a limited catalog of fitness benefits that members may earn toward. The first automated exercise is the floor push-up.

**Primary audience:** adult beginners, people training at home, and people who cannot afford a gym. **Initial account policy:** 18+ for the pilot. A parent-managed account with linked teen permissions is a later design and requires separate privacy, safety, and payment decisions. Anyone meeting the account rules may be a creator; popularity follows useful content and user trust. “Verified coach” must mean a separately reviewed credential, not a label granted merely for posting.

## 2. Main navigation and screens

| Screen | User can do | Key states |
| --- | --- | --- |
| Welcome/account | Preview, create account, sign in, choose basic goals and workout level | Preview data stays on device; signed-in data syncs when backend is available |
| Feed | Browse creator videos by exercise, variation, difficulty, and category; follow creators; save or like | Show clear tracker eligibility and a visible report action |
| Workout detail | Watch instructions, inspect setup and target reps, save, schedule, download in-app, start practice | Show creator, variation, required space/equipment, accessibility notes, reward eligibility |
| Live practice | See creator reference video next to live camera and real-time rep count/cues | Camera framing, ready, rep in progress, accepted, rejected, paused, complete |
| Result | See accepted reps, failed-rep explanations, overall form summary, today's checkmark, reward outcome | Never imply a manual or simulated result earned real FIT |
| Weekly plan | Put workouts on one or more weekdays; open today's videos; see each day's checkmarks | Separate the recurring schedule from dated completion history |
| Saved and downloads | Reopen saved videos and in-app offline copies; remove copies | Creator export permission controls external file sharing |
| Creator studio | Upload, describe, classify, publish, update, retire, and see basic engagement | Enforce 10 push + 10 pull + 10 legs active-video slots per creator |
| Profile/history | Review sessions, progression, privacy settings, creator profile | Progress never depends on rewards remaining |
| FIT wallet and rewards | See test or real balance with an explicit label; tip or redeem if enabled | A future item is a preview until funded and available |

The mobile app currently implements a subset of these screens; detailed status is in [APP_PLAN.md](APP_PLAN.md). Live side-by-side reference playback, broad exercise recognition, subscriptions, real redemption, and production Solana payout are design targets, not finished phone features.

## 3. Main user flows

### A. Discover and complete a push-up workout

1. Open Feed, choose an appropriate floor push-up video, read its form cues, save it, and add it to Monday and Thursday if desired.
2. On a scheduled day, open the video from Plan. Grant camera access and place the phone low and side-on so shoulders, wrists, hips, knees, and ankles are visible. Rotate to landscape if that gives a wider preview.
3. The app analyzes the creator's reference movement in advance. During practice it tracks the user's landmarks on-device. Comparison follows movement phases and joint angles so different body proportions and speeds can still be evaluated fairly.
4. Each attempted rep passes through ready/top → lowering → bottom/depth → rising → returned top. Count it only after all required phase and form criteria pass. Show a short actionable reason when a rep fails, such as “Lower farther,” “Keep hips aligned,” “Return to the top,” or “Step back so your full body is visible.” A failure leaves the count unchanged.
5. The workout completes at **10 accepted reps**. Pausing preserves accepted reps for the rest of that local calendar day. If unfinished when that day ends, the in-progress count resets; the recurring schedule stays in place. A user can rest as long as needed before the day ends.
6. Result shows 10/10, actionable form notes, a dated Plan checkmark, and either an eligible reward or a plain explanation for zero reward. The user may replay the video for practice without earning again.

For a different variation, recommend a matching video with its own criteria. Never force a user to imitate a floor push-up reference while doing knee, incline, or wall push-ups. A tracking failure or missing body landmarks must not become an accepted rep. Form cues are training guidance, not a medical or injury diagnosis.

### B. Stop or progress

If a user exits an unfinished set, show easier or comparable videos in a suggestion panel, like a related-video list. Once they consistently perform well, show an advanced option, such as a pike push-up, only if movement quality suggests readiness. Reaching 100 FIT on an easy workout alone must not trigger an advanced recommendation. The user can keep practicing that workout after rewards stop.

### C. Create and manage content

Any eligible account can publish a video with title, category (push/pull/legs for the initial reward-eligible catalog), variation, difficulty, target reps, setup cues, equipment, and consent for external export. The upload workflow validates file type/size and ownership, processes a playable video, and checks whether a trackable reference contains usable full-body poses. Posts that cannot be tracked may still be educational content if clearly labeled, but cannot award verified workout FIT. Users can report a post; moderators can hide it promptly.

Each creator has at most 10 active push, 10 active pull, and 10 active legs slots. Updating a video creates a new immutable version under the same workout identity. Deleting a video begins a retirement window and only later frees its slot. A repost must not reset a member's 100 FIT reward history for substantially the same exercise/version family.

### D. Calendar and deletion notice

Adding a video to the weekly plan prompts the member to store an **in-app offline viewing copy**. It is tied to their Fit Mirror account and device, accessible through Downloads. Export to the phone's ordinary files/photos is offered from Downloads only when the creator explicitly allowed external export; the default is no external export. Offline playback itself cannot generate rewards.

When a creator retires or updates a video, notify members who saved or scheduled it. Keep the previous version usable through the next local midnight after the action. If fewer than or equal to 60 minutes remain until that midnight, extend availability to the following midnight (for example, a Monday 11:55 p.m. removal expires Wednesday at 12:00 a.m.). Prompt users who lack an offline copy to download while allowed, and offer a replacement if they decline or the window expires. A cached old version may remain viewable in-app where the content license permits it, but cannot earn new FIT after retirement. Safety, legal, or rights takedowns can end access immediately; the routine grace window does not override them.

### E. FIT and creator support

An eligible camera-verified workout completion may earn **5 FIT**. At most **40 FIT** may be earned per account per local day, and at most **100 FIT** from the same workout identity over its lifetime. Only one paid completion per workout per local day is allowed. The 40-FIT earning opportunity does not roll into tomorrow. Earned balance can accumulate under the eventual reward program. Twenty paid completions at twice per week reach one workout's 100-FIT maximum in about ten weeks. Completing additional workouts or repeating that video remains possible without a payout.

Tips to creators and reward-store items are visible as previews in the current build. Production tips, subscriptions, equipment, meal plans, and gym access need payment funding, creator settlement, partner contracts, stock, eligibility, and support. No specific FIT-to-dollar rate or “free membership after one year” entitlement is promised yet. The app should display a real price and availability only after a partner commits to fulfill it.

## 4. Reward decision table

| Attempt | Checkmark | FIT eligibility |
| --- | --- | --- |
| 10 accepted camera-tracked reps of a supported, active workout | Yes | 5 FIT if daily, per-workout, trust, and budget checks pass |
| Another completion of the same workout on the same local day | Yes/history entry | 0 FIT |
| Eligible completion after the user has earned 40 FIT that day | Yes | 0 FIT |
| Eligible completion after 100 FIT earned from that workout identity | Yes | 0 FIT |
| Manual log, video watch, offline playback, or simulated preview | May be marked as practice/manual | 0 real FIT |
| Incomplete or failed-form set | No verified completion | 0 FIT |
| Retired or ineligible creator video after its allowed window | Viewing/history may remain | 0 FIT |

**Authority:** the client may show live progress, but only the server accepts a reward claim. The server binds a claim to an authenticated account, workout identity/version, day, accepted completion evidence, and a unique attempt ID. It makes the ledger write atomically and returns the same result for retries. Local phone time is display context, not proof of a reward day. A backend policy must handle time-zone changes and late submissions without allowing clock manipulation.

## 5. Form detection design

**Reference preparation:** decode creator video, identify visible body landmarks, choose an exercise/variation, extract valid movement phases, reject unusable clips, and store normalized features plus version and model/rubric identifiers. A human review step is needed for reward-eligible reference videos until automated quality is proven.

**Live analysis:** request camera permission, run on-device pose detection where possible, smooth landmarks, calculate joint angles and body alignment, track phase transitions, and count only a complete valid cycle. Missing or low-confidence landmarks suspend judgment and show framing guidance. A rep cannot be made valid by quickly passing one pose. The current push-up implementation uses a deterministic rule-based state machine; any future model or language assistant explains results but does not silently change the rep count.

**Feedback:** show only the highest-priority correction during a rep; after the set, summarize recurring issues and useful next steps. Avoid a precise score unless its meaning and reliability have been validated. Test against people with different proportions, camera heights, clothing, and ability levels. Keep individual movement data private by default, retain only the minimum information needed for history and fraud checks, and let members delete account data under the final privacy policy.

## 6. Data and system boundaries

| Record/service | Required information and responsibility |
| --- | --- |
| Account | Identity, age/consent status, preferred time zone, privacy settings, optional wallet link |
| Creator/workout | Creator ID, stable workout ID, version, variation, category, instructions, moderation state, export consent, eligibility |
| Media | Original/processed video, thumbnail, in-app download license, retirement deadline |
| Weekly plan | Account, weekday, workout ID, order, optional reminders |
| Attempt | Account, workout/version, start/end, local day, accepted reps, failure reasons, mode, verification status |
| Reward ledger | Immutable earn/spend/reversal entries, idempotency key, rules version, funding source, audit trail |
| Marketplace | Partner, item, price, quantity, eligibility, expiration, redemption and fulfillment status |
| Creator support | Tips/subscriptions, payment source, settlement status, reversals and disputes |
| Moderation | Reports, review actions, takedowns, appeals, audit record |

The React Native app owns capture, live coaching UI, and offline video access. The backend owns accounts, content, permissions, completion eligibility, caps, ledger, marketplace, and fraud review. Solana, if added, is a payout/transfer layer after a server-approved ledger event; a wallet cannot create its own workout reward. The current browser project and mobile app need a shared backend contract so saves, calendar, and account history agree across devices.

## 7. Privacy, safety, and accessibility requirements

- Explicit camera permission; explain that a full body must fit in frame. Prefer on-device landmark processing; no default upload of raw practice video.
- Clear “not medical advice” language for exercise guidance, and a way to stop immediately if an exercise hurts. Do not imply that an AI assistant is a licensed coach.
- Report, block, and moderation tools for inaccurate, unsafe, or exploitative creator content. Review any credential claims before showing a verified-coach badge.
- Large live text and high-contrast form cues, spoken/haptic cue options, captions on creator videos, left/right camera support, and a non-camera practice path that does not earn rewards.
- An adult-only initial rollout. Parent-linked teen access is a separate phase with adult permission and restricted social, payment, wallet, and data features.

## 8. Example acceptance scenarios

1. A user schedules push-ups for Monday and Thursday. Monday's verified set checks off Monday; Thursday remains unchecked until Thursday. Monday's unfinished 7 reps reset at Tuesday midnight.
2. The camera sees only the upper body. The tracker explains framing and counts zero until the necessary landmarks return.
3. A user makes 9 valid push-ups and 1 shallow attempt. The count remains 9, the shallow attempt is explained, and another valid rep completes the set.
4. The user earns from the same workout twice on one day. Both completions may appear in history, but only one can pay 5 FIT.
5. The user reaches 100 FIT from one video. They may keep practicing it; later completions pay zero and do not force an advanced variation.
6. A creator retires a scheduled video Monday at 11:55 p.m. A routine availability window lasts until Wednesday 12:00 a.m. local time; an immediate safety takedown overrides it.
7. A creator does not allow external export. The video can be kept inside Downloads for allowed offline viewing, but the “Save to device” action is absent.
8. A preview completion shows the app flow and test balance; it never submits a real reward claim or becomes redeemable.

## 9. Open implementation decisions

The team still needs to validate form thresholds, rank/recommendation signals, server time-zone policy, legal age/parent design, creator credential review, reward valuation and funding, redemption partners, and the final Solana/wallet model. These are explicit decisions, not hidden assumptions in the current build.
