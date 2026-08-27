# Changelog

All notable changes to `@roastnest/react` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),  
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
