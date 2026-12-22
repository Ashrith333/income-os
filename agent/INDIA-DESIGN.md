# Income OS India · implementation decisions

22 December 2026 · Android first · Private pilot · No new permissions enabled by this design

**Help the worker choose the best use of the next hour and the next investment in earning power.** Keep the current Capacitor, plain JavaScript and Android native split, CareAhead navy and peach, and the Income OS placeholder. The clickable preview uses fictional examples. Reuse the production calculations and permission checks when integrating it. Do not package the example as a source of live offers.

## What to ship

| Priority | Surface | Behaviour and acceptance |
|---|---|---|
| P0 | My apps | Start as a guest. Choose language, vehicle, running costs, target ₹/hour and available time. Select existing work apps and approved job types. Registration, online status, system access and verified source coverage are four separate facts. Zero platforms opens Skill Up. Denial leaves manual entry available. |
| P0 | Offers | One large estimated net ₹/hour, take-home rupees, total km and minutes including unpaid pickup, one reason, check-by time, and next best eligible offer. Expand the maths or edit. Separate below goal, missing, expired and conflicting offers. The original platform owns every decision. |
| P0 | Next stop | Show likely wait at destination only with sufficient comparable history. Separate a forecast from a real timed offer. Lock an active commitment, suppress prompts in motion and recompute after confirmed drop and safe availability. Show the next job only if still valid. |
| P0 | Earnings | Keep estimates out of actuals. Distinguish completed, received in cash or UPI, and outstanding. Reconcile later settlement once. Deduct empty travel, maintenance, fuel or charging, tolls and daily rent or pass once. Use distinct elapsed shift hours including waiting across apps. |
| P1 | Skill Up | Show work reachable now, then what a skill or vehicle would unlock. Give each pathway a checklist, verified official registration route, missing equipment, training and cheaper trial options. Unknown local intake stays unknown. No paid placements in the ranking. |
| P2 | Evidence and upgrade planning | Show verified hourly benchmarks and payback scenarios only where evidence supports them. Keep self-entered scenarios visibly separate. Defer finance until a separate review and recipient-specific consent. |

## Native intake and data flow

1. **Today** keep offline manual, paste and explicit Android text sharing. Validate untrusted shared data, let the worker correct it and require confirmation. The guest experience needs no cloud login. Retain the current local data controls. Keep API credentials, raw alerts, filenames, addresses, OTPs and screenshots out of logs and exports.
2. **Android experiment after R05 approval only** use the existing native listener in an explicitly started shift. Android notification access can be broad. Explain it before Settings. Check session, lock state and verified package identity against the selected allowlist before reading text. Treat permission to post a result separately. Keep external adapters off until each source passes coverage tests. No Accessibility service, notification actions, overlay, screen capture or automatic acceptance in the pilot.
3. **Normalise locally** in the existing offer-event pipeline. Carry source, provenance, event identity and revision, observed and expiry times, payout basis in paise, paid and pickup metres, seconds per leg, expected wait, costs, destination area, pickup window and confidence by field. Unknown values remain null. Deduplicate replacement events. Invalidate on withdrawal, timeout, clock uncertainty, pause, revocation or disconnection. Never extend an expired deadline on repost.
4. **Compare** with the existing economics and decisions modules. One consistent time basis across candidates. Use comparable trip-only rates if destination wait is unknown for any candidate and label that basis. Exclude unknown mandatory times, unverified freshness and missing material costs from live ranking. No network wait for scoring. The native background fixture and JS must agree on the same decision cases. Publish one redacted result via permitted notification or widget. Never show sensitive data on the lock screen.
5. **Measure** monotonic time from eligible complete callback to first visible result. Propose median ≤500 ms and p95 ≤1 second. Track provider-to-device delay and missing events separately. Do not poll the screen. Suppress late results even when fast locally. A widget update request alone cannot establish time to visibility.
6. **iPhone later** provide an explicit Share extension for selected text or an image. Extract locally, discard the image and confirm fields. A late import is for review only. Defer broadcast experiments. Keep shared logic in the existing web layer. Use opt-in Supabase sync only for reviewed fields with tested owner isolation. No schema changes or Production operation for this design.

## Tests the design must pass

- ₹180 − ₹30 over 30 min = ₹150 at ₹300/hour. ₹250 − ₹60 over 70 min = ₹190 at about ₹163/hour. The smaller fare wins on rate. The larger yields ₹40 more cash. With only one eligible option, describe it as one option. A stale offer or unknown trip duration cannot win.
- A drops at 10∶25 IST. Three minutes to finish, six minutes to travel 1 km and four minutes of buffer yield 10∶38. Check the decision deadline of 10∶40 separately from the 10∶45–10∶48 pickup window. Add 12 minutes to miss pickup. Withdraw B on expiry, cancellation or a conflict. Until confirmed, B can be replaced after drop. An accepted job must survive restart. Pair net is ₹150 + ₹175 − ₹35 − ₹10 = ₹280 in 65 elapsed minutes, about ₹258/hour. A’s hypothetical wait is replaced. A pair can add cash and reduce hourly rate.
- Skill Up has four starter paths for cycle delivery, AC servicing, security and home cleaning. Each needs skills, equipment owned or missing, documents, time and cost to qualify, location, source and date. Confirm actual local provider requirements. Do not promise a job. A source offering registration supplies no earnings evidence.
- For each city, role, experience, vehicle and time band, divide total confirmed net by distinct online hours per worker summed across workers. Include waiting. Show median and spread across workers too, with period, workers, hours and shifts. Proposed starting floor is 20 consenting workers and 100 hours over 28 days, subject to validation. Suppress stale, biased or incomplete groups even above the floor.
- Example only. A personal ₹5,400 in 30 hours gives ₹180/hour. AC work at ₹6,000 over 25 hours yields ₹240/hour. Training ₹1,200 and tools ₹4,800 take 100 replacement hours at a ₹60 lift. Losing two paid hours to training raises that to 106. Round recovery hours up. At ₹165/hour there is no recovery. Compare borrowing, renting and supervised work before buying. No loan or lender transfer. Future sharing requires a named recipient, field preview, stated purpose, expiry and revocation.
- Use Indian grouping, ₹, km, minutes, local time and cash or UPI. The preview contains English, ಕನ್ನಡ, తెలుగు and हिन्दी. Keep source language independent from display language. Require native review of costs, denial and expiry, large text and code-switching. Extend locale packs to all 22 scheduled languages plus English, with script variants, right-to-left support and visible fallback. Preview copy is draft.

## Reproduce the preview

Run from the repository root. Tests use a local Playwright installation and CHROMIUM_PATH when supplied. The preview makes no automatic network request and contains no native bridge.

```sh
node agent/india-design/build.cjs > /tmp/Income-OS-India.html
node agent/india-design/navigation.cjs
node agent/india-design/skill-up.cjs
```

P0 gates remain independent. Use the Android test plan for an actual normal launch, offline relaunch, system Share sheet, review, denial and revocation, and a background result from a synthetic event. Test R14 drop rechecks after R11. Use the same signed APK for R16 evidence. For a later approved R05 study, count all independently confirmed offers including silent ones. Report timely complete coverage by provider, language and device, missed offers, stale recommendations and battery impact. No assisted capture or live provider access is authorised here.

## Why these choices

[Android tutorial at 2m25s](https://youtu.be/F_UgKuj1CPM?t=145) shows the Accessibility setup chapter. [The later demo](https://youtu.be/F_UgKuj1CPM?t=218) shows a compact result. Only storyboard previews and chapters were available for Android. [The iPhone demo](https://help.gigu.app/videos/ios-how-it-works.mp4?externo=true#t=14.333) shows a system broadcast sheet followed by a compact banner and expanded detail. The banner is an output. Neither walkthrough proves Indian provider notification coverage or latency. Keep the quick verdict, expanded explanation and history. Omit camera recording, miles, passenger ratings, stored routes and automatic screenshots.

[Android notification listener](https://developer.android.com/reference/android/service/notification/NotificationListenerService) · [MediaProjection](https://developer.android.com/media/grow/media-projection) · [Play Accessibility policy](https://support.google.com/googleplay/android-developer/answer/10964491?hl=en) · [Apple notifications](https://developer.apple.com/documentation/usernotifications) · [Broadcast picker](https://developer.apple.com/documentation/replaykit/rpsystembroadcastpickerview) · [App Review](https://developer.apple.com/app-store/review/guidelines/) · [Swiggy](https://ride.swiggy.com/) · [National Career Service](https://www.ncs.gov.in/)

## Integrated layout refinements (16:17 IST)

The actual app, not the standalone design preview, now uses equal-width compact form controls with aligned paired amounts/time fields, full-width date-time inputs, smaller shift controls, a collapsed-by-default remaining-day form, and six evenly sized bottom navigation controls with at least 44 px target height. The existing safety/disclosure text and ₹/km/time calculations are unchanged, including the prominent fictional offer marker. Browser acceptance checks actual Home, Compare (including ₹300/hour fictional winner), Discover and Profile at 320, 360, 390, 430 and 1024 px; no horizontal overflow or network calls. This remains responsive-browser evidence, not native WebView or source-coverage proof.
