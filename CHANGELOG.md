# Changelog

All notable changes to `@roastnest/react` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),  
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.1] - 2026-12-22

### Fixed
- Screenshots drew a grey 3px border around every element on sites with a `border: 0 solid` reset, which includes every site using Tailwind CSS.
- Paragraphs, lists and headings were spaced wrongly in screenshots when their font size wasn't the default, and borders the color of default text took the color of their own text.
- The feedback modal's button and the referral button no longer overlap in their default places.

## [2.0.0] - 2026-12-22

### Changed (breaking)
- `RoastnestProvider` needs to know your RoastNest server in cloud mode: `site="https://feedback.example.com/SITECODE"`, or `apiUrl` and `projectId`. There is no default server any more, so nothing is ever sent anywhere you didn't choose.
- New look. The default color is near-black instead of brown; set `theme.primaryColor` to keep yours. Default labels are shorter ("Feedback", "Copy", "Your link").
- Widget buttons are real `<button>` elements, not `<div>`s. Custom CSS that targeted `div` needs updating.
- Self-hosted referral links no longer contain the referrer's email and phone number (`refEmail`, `refPhone`), since those links are posted in public.
- "Reward link expires in 24 hours" only appears when you set `expiryHours` and `showExpiry`. Nothing enforced the old default.
- The built-in hints no longer promise discounts or claim user counts.

### Added
- One-line install for any website: `<script src="https://your-server/widget.js" data-site="SITECODE" defer></script>`. No npm, no React.
- Works when imported from Next.js server components (`"use client"` is included).
- Text on buttons switches to black when `primaryColor` is light.
- `setUser({ id })` is enough for `ReferralWidget` too; `referrerIdentity` is optional.
- `onFormSubmit` receives the visitor's `email`.

### Changed
- Redesigned referral popup, floating buttons, feedback form and messages, for phones and dark themes too.
- Every button now has clear hover, pressed, disabled and sending states, and is finger-sized on touch screens.
- The feedback modal asks for the message first and the email last. On phones the attachment buttons share one row.
- Inline ratings show the submit button once something is picked.
- Error, success and placeholder text is readable on dark themes.
- Errors and warnings are kept in the published build. A wrong setup used to fail silently.
- Screenshots use a built-in engine instead of `html2canvas-pro` (about 5 KB instead of 52 KB gzipped, loaded on first use). The browser draws the picture itself, so gradients, background images, web fonts, filters, shadow DOM, sticky headers and scrolled areas come out as they look on screen.
- An element screenshot shows what is really behind the element instead of a guessed background color.
- Text typed into fields now appears in screenshots. Passwords, card fields and one-time codes are masked.
- Hide something from screenshots with `data-roastnest-ignore`. `data-html2canvas-ignore` still works.

### Fixed
- `ReferralWidget` asked the server for a link, and logged an error, when nobody was signed in. It now waits for a user.
- An identity set as soon as the page loaded was dropped.
- `ReferralWidget` reloaded, and its popup closed, whenever the parent re-rendered with an inline `referrerIdentity`.
- `ReferralWidget` ignored the provider's `theme`, `popupWidth` and `backdropColor`.
- Feedback sent before the screenshots were ready failed or lost them. Sending now waits, and feedback is no longer lost when a page can't be captured.
- Picking an element could also press it. Disabled buttons can be picked too, touch screens can scroll while picking, and Esc cancels.
- A failed self-hosted submission left the form without any message, or stuck on "Submitting…".
- Someone else's saved identity could be sent on a shared computer after `setUser`.
- Copying the referral link works on `http://` pages.
- Every popup closes with Esc, keeps keyboard focus inside and returns it afterwards. The 1–10 rating popup no longer looks as if "1" was chosen.
- The invisible message area no longer blocks clicks in a corner of the page.
- Referral events queued while others were being resent were lost, and rejected ones were resent for no reason.
- The screen stayed shared when a recording failed to start.
- A page's own `button` styles no longer break the floating buttons.
- Referral codes in the URL (`?ref=CODE`) are picked up on every page under `RoastnestProvider` in cloud mode. Before, they were lost unless `ReferralWidget` was on the landing page and had a signed-in user.
- `useReferral()` updates once referral data is ready, instead of only reading it on mount.

### Known limits
- Cross-origin images without CORS headers, and iframes, appear as grey boxes.
- A `Content-Security-Policy` must allow `img-src data:` and `connect-src` to your server.

## [1.3.0] - 2026-09-13

### Added
- **Rating widget.** Collect `stars`, `range` (1–10), `emotion` or `thumbs` ratings with an optional comment, in three ways that share one engine:
  - `<Rating ratingKey subject />` inline, e.g. under each AI response (`layout="compact"` for a single row).
  - `useRating().requestRating({...})` opens a popup after an action and resolves with the result, or `null` if dismissed or already rated. `ratingController.request()` does the same outside React.
  - `<RatingTrigger ratingKey />` floating button, plus `autoTriggers` rules (pages, visits, time on page) that open the popup on their own.
- Popup options via `popup`: `position` (center, top, bottom, or any corner), `backdrop` (`dim`, `blur`, or `none` for a non-modal prompt that leaves the page usable), `autoHideMs` (pauses on hover, stops once a value is picked), and `closeOnBackdropClick`. Configurable per key on the dashboard or per `requestRating` call.
- **Feedback modal** (`<FeedbackModal>`, `useFeedbackModal`, `feedbackModalController`): a simple form with message, optional email and optional attachments - pick an element (same picker and screenshots as `FeedbackWidget`), take a full-page screenshot, or record the screen (with a floating Stop bar, up to 2 minutes by default). Cloud and self-hosted modes; closing keeps the draft. Position, background and close-on-background-click can be set on the dashboard or with the `popup` prop.
- Screen recordings upload through `POST /api/widget/v1/upload-recording` (WebM/MP4, 25 MB) and are stored with the feedback as `type: "screen-recording"` next to screenshots.
- **Every widget can be opened from your own button and have its trigger hidden**, the same way:
  - `ReferralWidget`: new `hideTriggerButton` prop, `useReferralPopup()` hook and `referralController`.
  - `FeedbackWidget`: `useFeedback()` now works anywhere in the app (not only inside the widget) and gains `openFeedback` / `closeFeedback`; new `feedbackController`.
  - `FeedbackModal`: `useFeedbackModal()` and `feedbackModalController` gain `toggle` and `setTriggerButtonVisibility`.
- Feedback now records which widget sent it (`source`: `"element-picker"` or `"modal"`), shown as a badge and filterable in the dashboard, and included in the `feedback.created` webhook.
- Ratings identify the rater by `setUser`'s `id` alone - an email is no longer needed to avoid showing as anonymous. `User.email` is now optional, and `useRoastnest` (which provides `setUser`) is now exported.
- **Custom icons in every widget** through an `icons` prop. Each slot takes any React node (SVG, `<img>`, emoji); unset keeps the built-in icon and `null` hides it.
  - `FeedbackWidget`: `trigger`, `triggerActive`, `success`, `notification.*`, `toast.*`.
  - `ReferralWidget`: `button`, `close`, `copy`, `share`.
  - `RatingProvider` / `<Rating>` / `requestRating`: `star`, `thumbUp`, `thumbDown`, `emotions`, `close`, `trigger`.
- `RatingProvider` (mount once) loads per-key configs from `/v1/config`, keeps one popup open at a time (`queuePolicy`), and accepts `mode="self-hosted"` with `onSubmit`.
- `useRatingState` exposes the headless engine for custom UIs.
- Each rating key can be configured on the dashboard; local props still override it per spot.
- A rating is final once submitted. Each visitor rates a subject once (remembered in `localStorage` and enforced by the server); ratings without a subject use `cooldownDays`. Retries reuse a `clientRatingId`, so a flaky network never saves a rating twice.
- Keyboard and screen reader support: radio-group semantics with arrow/Home/End keys, a focus-trapped popup that returns focus on close, and live-region success messages.

### Changed
- `FeedbackWidget` screenshots are taken by a shared helper (`shared/utils/screenshot.ts`) that the feedback modal uses too. Same output; widget UI marked `rrn-global-avoid-element` is now also left out of the full-page shot.
- The rating popup and the feedback modal share one `Dialog` component (placement, backdrop, focus trap). No change to the rating popup's options.
- `ReferralWidget`'s `buttonIcon={null}` now hides the button icon instead of falling back to the default one (consistent with the new `icons` slots).
- Device/page metadata for submissions is built by one shared helper (`shared/utils/metadata.ts`) used by both feedback and ratings. The feedback payload is unchanged.

### Fixed
- **Feedback failed for apps whose `setUser` id isn't a UUID.** The widget sent the host app's user id as `user.id`, which the API reserves for RoastNest's own person id (a UUID), so validation rejected the whole submission. It is now sent as `userId`.
- **`FeedbackWidget` crashed when its trigger was hidden and then shown again** (`useFeedback().setTriggerButtonVisibility`): the notification bubble returned before its hooks ran, React threw "Rendered more hooks than expected", and the error boundary hid the whole widget UI.

## [1.1.13] - 2026-08-27

### Changed
- **Screenshot uploads now run concurrently.** `sendFeedback()` awaited each upload inside a sequential `for...of` loop, so every screenshot waited out the previous one's full round trip. They are independent requests, so they now go out together via `Promise.all` (order preserved). Measured against a latency-simulating harness with two screenshots: **988ms → 677ms at 300ms RTT**, 565ms → 365ms at 150ms, 221ms → 161ms at 50ms.

### Fixed
- **A malformed screenshot no longer orphans an already-uploaded one.** Blob validation ran inside the upload loop, so an invalid or empty second screenshot threw only after the first had already been stored in S3, leaving it in the bucket with nothing referencing it. All blobs are validated before any upload starts.

## [1.1.12] - 2026-08-27

### Fixed
- **Critical: screenshot uploads failed on any site with a strict Content-Security-Policy.** The widget PUT the image directly to a presigned `*.s3.amazonaws.com` URL, which is a second origin the embedding site must list in its CSP `connect-src` - and one no integrator could anticipate, since it appears nowhere in the install snippet and only materializes inside a signed URL at runtime. Browsers blocked the upload (`Refused to connect because it violates the document's Content Security Policy`), and because the feedback flow uploads screenshots *before* submitting, this failed the entire submission - including plain-text feedback - with a generic "Failed to submit message". The widget now POSTs the image to `POST /api/widget/v1/upload-screenshot` and the backend forwards it to S3, so all traffic stays on the API origin integrators already allow. `getPreSignedUrl()`/`uploadImageToS3()` are gone; the two requests per screenshot (plus a CORS preflight) are now one.

### Changed
- **4xx responses are no longer retried.** `retry()` treated every failure as transient and slept 3s between 3 attempts, so a deterministic rejection (bad site code, oversized image) left the user watching a spinner for ~6 seconds before the error toast. Deterministic failures now surface immediately; 5xx and network faults still retry.

## [1.1.10] - 2026-08-02

### Fixed
- **Critical: 1.1.9 was published pointing at a local ngrok tunnel instead of production** (same failure mode as 1.1.7). Added a `prepublishOnly` script that always runs `build-pro` and a new `scripts/assert-prod-build.js` check before `npm publish` can proceed, regardless of what `dist/` already contained - this class of mistake can no longer reach npm.
- **`FeedbackWidget` blanked out the host's entire page while cloud config was loading or on a config error**: it wraps `children` (the host's actual page content), but returned `null` before ever reaching the `children`-rendering branch during the `/v1/config` fetch, a missing `projectId`, or a missing `onFormSubmit` in self-hosted mode. `children` now always renders unconditionally; only the widget's own trigger button/popper/notification UI is gated on those checks.

## [1.1.9] - 2026-08-02

### Changed
- **Corrected default `primaryColor` to `#5e2f1d`** (1.1.8 shipped `#9a5151` in error), matching the frontend Customize page's default and the backend's `projects.theme_primary_color` column default.

## [1.1.8] - 2026-08-02

### Fixed
- **Theme `primaryColor` not reaching trigger/primary buttons**: `buildThemeVars` mapped the `--rrn-clr-600` CSS variable to `mutedTextColor` instead of `primaryColor`, but `WidgetTriggerButton`, `ReferralButton` (they share the same CSS class), and `FeedbackForm`'s submit button all read `--rrn-clr-600` directly for their background. Any `primaryColor` change - from the Customize page or a local `theme` prop - silently had no visual effect on those buttons. Fixed to map `--rrn-clr-600` to `primaryColor`.

### Changed
- **Default `primaryColor` is now `#9a5151`** (was `#111111`), matching the frontend Customize page's default and the backend's new `projects.theme_primary_color` column default.

### Added
- **Development-only logging**: API responses (`/v1/config`, `/v1/referrals/link`, `/v1/referrals/events`, feedback submission, upload URL) and key actions (widget open/close, link copied, share triggered, referral detected, conversion tracked, identity set, feedback submitted) are now logged to the console as `[Roastnest][API]` / `[Roastnest][Action]`. Dead-code-eliminated from production builds - verified zero occurrences in the `yarn build-pro` output.

### Changed
- **Dev builds point at a local tunnel instead of production**: `yarn build-dev` now bundles a configurable local/ngrok URL instead of `api.roastnest.com`, so local widget testing hits a local backend without hand-editing `config.ts`. `yarn build-pro` is unaffected.

## [1.1.6] - 2026-08-01

### Changed
- **API routes consolidated under `/api/widget/`**: the widget now calls `POST /api/widget/v1/config`, `/v1/referrals/link`, `/v1/referrals/events`, `/v1/submit-feedback`, `/v2/submit-feedback`, and `/v1/get-upload-url` instead of the old `/api/webhook/...` paths. `getWidgetConfig()`/`getReferralSetup()` are renamed to `getConfig()`/`getReferralLink()`.
- **Fewer network calls**: `FeedbackWidget` and `ReferralWidget` now share a single `/v1/config` request (feedback customization + referral customization + theme merged server-side) instead of each widget fetching its own config separately. Requests are deduplicated per `siteId`, so mounting both widgets together still triggers only one config call. `ReferralWidget`'s cloud mode now fetches the personalized code/link via a separate, slimmer `/v1/referrals/link` call.

## [1.1.5] - 2026-08-01

### Fixed
- **ReferralWidget (cloud mode) - critical**: fixed a Rules of Hooks violation that made the widget silently disappear in cloud mode. `useReferralWidget()` and a mount `useEffect` were called after early returns for the missing-projectId/loading/error states; since cloud mode is the only path with an async loading transition, the first render (loading) called fewer hooks than the loaded render, and React's hook-count-mismatch error caused the widget to be silently hidden by the error boundary. Self-hosted mode never had this problem, since it has no loading state. All hooks now run unconditionally on every render.

## [1.1.4] - 2026-08-01

### Fixed
- **ReferralWidget (self-hosted mode)**: `referralLink`'s absolute-URL validation only ran when `window` existed, so a bare path like `/invite` silently passed through unvalidated during SSR instead of failing loudly. It now runs unconditionally.
- **ReferralWidget (self-hosted mode)**: `referralLink` values that already included a reserved query param (`ref`, `refId`, `refName`, `refEmail`, `refPhone`) were silently overwritten with no warning. Now rejected with a clear error, since those params are exclusively managed by the widget.

## [1.1.3] - 2026-08-01

### Added
- **Fault isolation**: `FeedbackWidget` and `ReferralWidget` are now wrapped in an internal error boundary. A crash inside the widget's own UI is contained and renders nothing instead of taking down the host page. For `FeedbackWidget`, the boundary wraps only the widget's own UI - `children` (the host site's actual content) is unaffected even if the widget fails entirely.

### Fixed
- **Cloud mode customization**: server-provided config (`customize` for `FeedbackWidget`, `theme` for `ReferralWidget`) was merged with a shallow spread, so a partial server config (e.g. only `form.errorMessage` set) would silently wipe out sibling fields configured locally in code (e.g. `form.submitButton.label`). Now deep-merged so local and server config combine instead of one replacing the other wholesale.

## [1.1.2] - 2026-08-01

### Added
- **ReferrerIdentity.hash**: `ReferralWidget`'s cloud mode now accepts a signed `hash` on `referrerIdentity`, verified server-side before a referral link is created or fetched. Prevents a visitor from claiming someone else's email to hijack their referral link.

### Fixed
- **ReferralWidget (cloud mode)**: `hash` was being sent both inside `identity` and as `identityHash`, and the backend's `identity` schema rejects unknown fields - this caused every cloud-mode referral setup request to fail with a 400. `hash` is now only sent via `identityHash`.

## [1.1.1] - 2026-07-31

### Fixed
- **FeedbackWidget**: Added support for `children` prop to correctly wrap the application and expose the `useFeedback` context.

## [1.1.0] - 2026-07-31

### Added
- **WidgetTriggerButton**: Added styles for WidgetTriggerButton component with multi-placement support.
- **Configurable Rewards**: Implemented referral and feedback widgets with configurable reward splits and UI components.

## [1.0.0] - 2026-07-12

### Added
- **Unified Provider**: Introduced `<RoastnestProvider>` which wraps the React application and allows switching between `self-hosted` and `cloud` modes.
- **Feedback & Bug Reporting**: Added `<FeedbackWidget />`, `<FeedbackProvider>`, and the `useFeedback` hook. Includes element selection, auto screenshots (full page and selected element), email input/validation, and custom form submission handler.
- **Client-Side Notifications**: Integrated customizable hint/offer/info periodic notice bubble cycles with support for permanent user dismissals.
- **Referral Widget & Cards**: Added `<ReferralWidget />` containing a fully responsive referral program board with clipboard copy hooks and native sharing integrations.
- **Auto-Generated Referrals**: Built client-side referral code generation and persistent storage via `localStorage` for `self-hosted` mode, and direct fetch from Roastnest cloud API for `cloud` mode.
- **Validation**: Enforced hostname verification checks comparing the website owner's `referralLink` to `window.location.hostname` to guarantee referral loop sanity (active for `self-hosted` mode only).
- **Cloud Restriction Types**: Restricted widget properties so that passing layout customizations, themes, content, and submission callbacks in `cloud` mode is strictly forbidden at compile-time (typed as `never`), guaranteeing configurations are managed exclusively on the Roastnest dashboard.
- **Graceful Error Handling**: Configured widget components to gracefully fall back and return `null` instead of throwing fatal errors on setup discrepancies.
- **Headless Tracking APIs**: Exposed `useReferral` hook and the `ReferralAPI` singleton to allow programmatically firing conversion tracking events (`trackConversion`) and queuing offline-first conversion events.
- **Lifecycle Simulator**: Exported `<ReferralLifecycle />` and the `useReferralLifecycle` hook to visually trace the stages of a referral conversion.
