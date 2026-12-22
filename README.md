# @roastnest/react

The official React SDK for [Roastnest](https://roastnest.com). A unified, lightweight, and customizable client-side package that includes an interactive **Feedback/Bug Reporting Widget**, a **Referral Program Widget**, and **Conversion Tracking APIs**.

---

## Table of Contents

- [Features](#features)
- [Installation](#installation)
- [Getting Started](#getting-started)
- [Modes](#modes)
  - [Self-Hosted Mode](#self-hosted-mode)
  - [Cloud Mode](#cloud-mode)
- [Feedback Widget](#feedback-widget)
  - [Basic Setup](#basic-setup)
  - [useFeedback Hook](#usefeedback-hook)
  - [Feedback Customization Props](#feedback-customization-props)
- [Referral Widget](#referral-widget)
  - [Basic Setup](#basic-setup-1)
  - [Auto-generated Referral Links & Validation](#auto-generated-referral-links--validation)
  - [Who the link belongs to](#who-the-link-belongs-to)
  - [useReferral Hook & Conversion Tracking](#usereferral-hook--conversion-tracking)
  - [Referral Lifecycle Visualizer](#referral-lifecycle-visualizer)
- [Feedback Modal](#feedback-modal)
- [Rating Widget](#rating-widget)
  - [Setup](#setup)
  - [Inline ratings](#inline-ratings)
  - [Asking after an action](#asking-after-an-action)
  - [Floating button & auto popup](#floating-button--auto-popup)
  - [Rating configuration](#rating-configuration)
  - [Custom UI with useRatingState](#custom-ui-with-useratingstate)
- [Controlling Widgets](#controlling-widgets)
- [Theming](#theming)
- [Upgrading from 1.x](#upgrading-from-1x)
- [Custom Icons](#custom-icons)
- [License](#license)

---

## Features

- 🖱️ **Visual Element Selector**: Highlight and select any DOM element to provide contextual feedback.
- 📸 **Auto Screenshots**: Capture an element or the full page as it really looks, with a small built-in engine.
- 🤝 **Referral & Rewards Widget**: Modern invite cards with clipboard-copying and Web Share API integration.
- 🔗 **Auto-Generated Referrals**: Client-side referral code generation and persistence via `localStorage`.
- ⭐ **Ratings**: Stars, 1–10, emotion or thumbs ratings with an optional comment - inline next to any item (like an AI answer), in a popup after an action, or from a floating button.
- 🛡️ **Hostname Validation**: Automatically validates `referralLink` domain matching to avoid broken referral loops.
- 🔌 **Graceful Degradation**: Catches configuration issues internally and degrades safely without crashing your React tree.
- ⚙️ **Dual Modes**: Support for complete control under **Self-Hosted** (callbacks) or **Cloud** (your RoastNest server, set with `site`).

---

## Installation

Not using React? Skip npm and paste one line, served by your own RoastNest server:

```html
<script src="https://feedback.example.com/widget.js" data-site="YOUR_SITE_CODE" defer></script>
```

`data-widgets` picks the widgets: any of `feedback` (default), `modal` and `referral`. After the `roastnest:ready` event, `window.RoastNest` has `setUser`, `track`, `hasReferral`, `feedback`, `feedbackModal` and `referral`.

For React apps:

```sh
npm install @roastnest/react@2
```

or

```sh
yarn add @roastnest/react@2
```

### Content Security Policy

If your site sends a `Content-Security-Policy` header, allow your RoastNest server in `connect-src`, and `data:` in `img-src` for screenshots — the widget cannot reach it otherwise, and feedback submission will fail:

```
connect-src 'self' https://feedback.example.com;
img-src 'self' data:;
```

That single origin covers everything the widget does, including screenshot uploads. No S3 or CDN origin is required.

---

## Getting Started

To initialize the SDK, wrap your application inside the `RoastnestProvider` component.

### Compile-time Mandatory Props by Mode

You can enforce compile-time typings on both `<FeedbackWidget>` and `<ReferralWidget>` by passing the `mode` prop directly to them. This ensures you do not miss mandatory props:

- **Self-Hosted Mode**:
  - `<FeedbackWidget>` requires `onFormSubmit` (custom form handler) and optionally accepts `customize`.
  - `<ReferralWidget>` requires `referralLink` (absolute URL matching your hostname) and `onEvent` (custom event tracking callback). It accepts all custom content, theme, buttons, and copying props.
- **Cloud Mode**:
  - All content, customization, and submission/event callbacks are loaded directly from your RoastNest server.
  - Specifying customization props (`customize`, `onFormSubmit` for feedback; or `appName`, `theme`, `referralLink`, `onEvent`, etc. for referrals) is strictly **forbidden** at compile-time to prevent configurations from conflicting with the server-defined settings. Only advanced state controls (like `visible`, `defaultOpen`, `closeOnBackdropClick`) are allowed. 

```tsx
import React from "react";
import { RoastnestProvider } from "@roastnest/react";

export default function App() {
  return (
    <RoastnestProvider mode="self-hosted" projectId="your_project_id">
      <YourMainApp />
    </RoastnestProvider>
  );
}
```

---

## Modes

`@roastnest/react` operates in two modes:

### Self-Hosted Mode
Provides full offline capabilities, allowing you to handle submit and event callbacks in your own code, with no RoastNest server at all.
- **Provider setup**: `<RoastnestProvider mode="self-hosted" />`

### Cloud Mode
Hooks directly into Roastnest servers, automatically syncing feedback, uploads, screenshots, and referral conversions to your dashboard.
- **Provider setup**: `<RoastnestProvider site="https://feedback.example.com/YOUR_SITE_CODE" />`

`site` is your server and site code in one, copied from the site's **Instructions** page. `apiUrl` and `projectId` do the same as two props.

---

## Feedback Widget

The feedback widget adds a floating action button on your page that triggers element selection, email collection, and feedback reporting.

### Basic Setup

Simply place the `<FeedbackWidget />` anywhere under the provider:

```tsx
import { FeedbackWidget } from "@roastnest/react";

function Layout() {
  return (
    <div>
      <FeedbackWidget />
    </div>
  );
}
```

### useFeedback Hook
Control the feedback overlay programmatically from any component.

```tsx
import { useFeedback } from "@roastnest/react";

function CustomButton() {
  const { isFeedbackOpen, toggleFeedback, avoidElementClassName } = useFeedback();

  return (
    <button onClick={toggleFeedback} className={avoidElementClassName}>
      {isFeedbackOpen ? "Close Feedback" : "Submit Bug / Feedback"}
    </button>
  );
}
```

### Feedback Customization Props
Pass the `customize` object to customize the feedback form and notification bubbles.

| Property | Type | Description |
|---|---|---|
| `form.messageInput.placeholder` | `string` | Placeholder for the text area |
| `form.submitButton.label` | `string` | Submit button label |
| `notifications.enable` | `boolean` | Enable or disable periodic bottom notifications |
| `notifications.messages` | `Array` | List of notification messages and types |

---

## Referral Widget

The referral widget renders a sleek dashboard to refer friends and invite others using clipboard copy options or native share actions.

### Basic Setup

```tsx
import { ReferralWidget } from "@roastnest/react";

function InvitePage() {
  return (
    <ReferralWidget
      referralLink="https://myapp.com/invite"
      appName="My Awesome App"
      referrerRewardAmount="$20"
      refereeRewardAmount="$10"
      onEvent={(payload) => console.log("Referral Event:", payload)}
    />
  );
}
```

### Auto-generated Referral Links & Validation

- **Auto-Generated Referrals**: In `self-hosted` mode, the SDK automatically generates a secure unique referral code for each user and stores it persistently in the browser's `localStorage` (e.g. `roastnest_my_referral_code`). In `cloud` mode, both the referral code and referral link are fetched directly from the Roastnest cloud server on mount.
- **Auto-Appending Parameter**: In `self-hosted` mode, when you provide `referralLink="https://myapp.com/invite"`, the SDK will automatically append the generated referral code as a query param (e.g., `https://myapp.com/invite?ref=AYUSH123`).
- **Domain Matching**: For safety in `self-hosted` mode, the domain of the `referralLink` must match `window.location.hostname`. If they do not match, the widget will log a `console.error` and degrade gracefully by returning `null` to avoid breaking the user's webpage. Domain matching is not required in `cloud` mode since configurations are pre-validated on your Roastnest dashboard.

### Who the link belongs to

In cloud mode the widget needs to know who is signed in, and stays hidden until it does. Your own user id is enough:

```tsx
import { useRoastnest } from "@roastnest/react";

const { setUser } = useRoastnest();
setUser({ id: user.id, name: user.name });
```

Or pass `referrerIdentity={{ id: user.id }}` to `ReferralWidget`.

### useReferral Hook & Conversion Tracking
To track successful referral conversions (e.g., a friend signed up, subscribed, or performed an action), use the headless hook `useReferral`:

```tsx
import React, { useEffect } from "react";
import { useReferral } from "@roastnest/react";

export function SignupSuccessPage() {
  const { track, referralCode, hasReferral } = useReferral();

  useEffect(() => {
    if (hasReferral) {
      // Type-safe conversion tracking
      track.signup();
    }
  }, [hasReferral]);

  return <h1>Thank you for signing up! (Referral Code Detected: {referralCode})</h1>;
}
```

The `track` namespace provides built-in methods for common events:

| Method | Description |
|---|---|
| `track.signup()` | Friend creates an account |
| `track.purchase({ value, currency })` | Friend makes a purchase |
| `track.subscription()` | Friend subscribes to a plan |
| `track.trial_started()` | Friend starts a free trial |
| `track.custom(name, opts?)` | Escape hatch for custom event names |

### Referral Lifecycle Visualizer
The SDK contains a built-in visualizer to simulate and test your referral lifecycle stages (Shared -> Clicked -> Saved -> Action -> Attributed -> Reward Approved).

```tsx
import { ReferralLifecycle } from "@roastnest/react";

function DebugPanel() {
  return (
    <div style={{ padding: 20, border: "1px dashed gray" }}>
      <h3>Test Referral Stages Simulator</h3>
      <ReferralLifecycle />
    </div>
  );
}
```

---

## Feedback Modal

A simpler alternative to the element-picker `FeedbackWidget`: a button opens a form with a message, optional attachments, and an optional email.

- **Select area**: works like the element-picker `FeedbackWidget` - hover highlights an element, click picks it. Attaches the element and the full page with it outlined.
- **Screenshot**: attaches the full page.
- **Record screen**: records the screen (up to 2 minutes by default) while the user reproduces the problem, with a floating Stop bar. Hidden automatically where the browser can't record (e.g. iOS).

```tsx
import { FeedbackModal, useFeedbackModal } from "@roastnest/react";

// Cloud: stored in RoastNest, attachments included.
<FeedbackModal />

// Self-hosted: you get the message and the attachment Blobs.
<FeedbackModal
  mode="self-hosted"
  onSubmit={async ({ message, email, attachments, metadata }) => {
    const form = new FormData();
    form.append("message", message);
    attachments.forEach((a) => form.append(a.type, a.blob));
    await fetch("/api/feedback", { method: "POST", body: form });
    return true; // false shows the error state
  }}
/>

// Open it from your own button (or `feedbackModalController.open()` outside React).
function HelpMenu() {
  const { open } = useFeedbackModal();
  return <button onClick={open}>Report a problem</button>;
}
```

| Prop | Default | Description |
|---|---|---|
| `title`, `description` | "Send feedback", … | Modal heading |
| `email` | `"optional"` | `"optional"`, `"required"` or `"hidden"`. Never asked when the user is already known (`setUser` or a previous submission). |
| `message` | required | `{ placeholder, required, maxLength }` |
| `attachments` | all on | `{ area?: boolean, screenshot?: boolean, recording?: boolean | { maxDurationSec, audio }, max?: number }` (max 5 attachments by default) |
| `hideTriggerButton` | `false` | Use only `useFeedbackModal()` to open it |
| `triggerButton` | right-bottom | `{ label, placement, mode: "default" | "icon" }` |
| `popup` | center, dim | `{ position, backdrop, closeOnBackdropClick }`. Also set on the dashboard (Customize → Feedback Widget → Feedback Modal); props override it field by field. |
| `submitLabel`, `cancelLabel`, `successMessage`, `errorMessage` | | Copy |
| `theme`, `icons` | | See [Custom Icons](#custom-icons): `trigger`, `area`, `screenshot`, `recording`, `stop`, `remove`, `close`, `success` |
| `onOpen`, `onClose`, `onSubmitted` | | `onSubmitted({ trackingUrl })` - the URL is set in cloud mode |

Notes:
- Both screenshot buttons use the same capture code as `FeedbackWidget`, so reports look the same from either widget.
- Closing the modal keeps the draft (message and attachments); it's cleared after a successful send.
- Recordings are WebM (MP4 on Safari), capped at 25 MB. The recorder uses a modest bitrate so 2 minutes stays well under that.
- If your site sends a Content-Security-Policy, recordings upload to the same `https://feedback.example.com` origin as screenshots - nothing else to allow.

---

## Rating Widget

Collect ratings anywhere in your app. Each place you collect ratings has a **`ratingKey`** (e.g. `"ai-response"`, `"export-result"`, `"app-overall"`), and a rating can be about a specific **`subject`** - the AI message, search result or order being rated.

| Variant | Values | Good for |
|---|---|---|
| `thumbs` | 👍 `1` / 👎 `0` | AI answers, quick yes/no |
| `stars` | `1`–`N` (N = 3–10), optional half stars | content, products |
| `range` | `1`–`10` | "how likely…" questions |
| `emotion` | 3 or 5 faces | experiences, onboarding |

A rating is final once submitted: each visitor rates a subject once, and ratings without a subject follow `cooldownDays`.

In cloud mode, a rating is linked to a person when the visitor is identified: `setUser({ id })` is enough (email optional), or a person RoastNest already knows from earlier feedback. Otherwise it shows as anonymous on the dashboard.

### Setup

Mount `RatingProvider` once, inside `RoastnestProvider`:

```tsx
import { RoastnestProvider, RatingProvider } from "@roastnest/react";

// Cloud: configs come from the dashboard, ratings are stored in RoastNest.
<RoastnestProvider site="https://feedback.example.com/YOUR_SITE_CODE">
  <RatingProvider>
    <App />
  </RatingProvider>
</RoastnestProvider>

// Self-hosted: you store ratings; configure keys locally.
<RoastnestProvider mode="self-hosted">
  <RatingProvider
    mode="self-hosted"
    onSubmit={async (rating) => {
      await fetch("/api/ratings", { method: "POST", body: JSON.stringify(rating) });
      return true; // false shows the error state
    }}
    ratings={{
      "ai-response": { variant: "thumbs", comment: { mode: "belowThreshold" } },
    }}
  >
    <App />
  </RatingProvider>
</RoastnestProvider>
```

`onSubmit` receives `{ clientRatingId, ratingKey, variant, value, scale: { min, max }, subject, comment, trigger, visitorId, metadata, submittedAt }`. Always store `scale` with `value` - it's what makes a 4/5 comparable with a 7/10.

### Inline ratings

```tsx
import { Rating } from "@roastnest/react";

function Message({ message }) {
  return (
    <div>
      <p>{message.text}</p>
      <Rating
        ratingKey="ai-response"
        subject={{ type: "ai_response", id: message.id, metadata: { model: message.model } }}
        variant="thumbs"
        layout="compact"
        size="sm"
      />
    </div>
  );
}
```

- `layout="full"` (default) shows the question and input. The Submit button appears once something is picked, and the comment box follows `comment.mode`.
- `layout="compact"` shows just the input and reveals the rest after a value is picked. With `comment: { mode: "never" }`, a compact rating is saved as soon as it's clicked.
- An already-rated subject renders read-only with the value it was given.
- Inline ratings inherit your page's text color; only theme values you set are applied.

### Asking after an action

```tsx
import { useRating } from "@roastnest/react";

function ExportButton() {
  const { requestRating } = useRating();

  const onExport = async () => {
    const job = await exportReport();
    const result = await requestRating({
      ratingKey: "export-result",
      subject: { type: "export", id: job.id },
      variant: "emotion",
      question: "How was the export?",
      delayMs: 500,
    });
    // result: RatingResult, or null if dismissed / already rated / another popup was open
  };

  return <button onClick={onExport}>Export</button>;
}
```

Only one popup shows at a time. Extra requests wait (`queuePolicy="queue"`, up to 3) or resolve `null` straight away (`queuePolicy="drop"`). Esc closes it.

#### Popup position, background & auto-hide

```tsx
requestRating({
  ratingKey: "export-result",
  popup: {
    position: "bottom-right", // center (default) | top | bottom | top-left | top-right | bottom-left | bottom-right
    backdrop: "none",         // dim (default) | blur | none
    autoHideMs: 8000,         // close by itself after 8s if not rated
    closeOnBackdropClick: true,
  },
});
```

- `dim` and `blur` are modal: focus moves into the popup and stays there until it closes.
- `none` leaves the page usable: no overlay, no focus change. Good for a corner prompt that shouldn't interrupt.
- `autoHideMs` counts down only until the visitor picks a value, and pauses while the popup is hovered. Values under 3s are raised to 3s. An auto-hidden popup resolves `null`.
- On phones every position becomes a full-width sheet at the top or bottom.

`popup` works anywhere config does: per key on the dashboard, in the `ratings` prop, or per `requestRating` call.

Outside React (Redux thunks, API interceptors), use the same thing through `ratingController`:

```ts
import { ratingController } from "@roastnest/react";

ratingController.request({ ratingKey: "export-result", subject: { type: "export", id } });
```

### Floating button & auto popup

```tsx
import { RatingTrigger } from "@roastnest/react";

<RatingTrigger ratingKey="app-overall" placement="right-center" label="Rate us" />
```

The button hides once the visitor has rated (until `cooldownDays` pass). To open the popup without a click, add rules - locally, or from the dashboard per key:

```tsx
<RatingProvider
  autoTriggers={[
    { ratingKey: "app-overall", pages: ["/dashboard/*"], after: { sessions: 3, timeOnPageSec: 60 } },
  ]}
>
```

Each rule fires at most once per browser session and never for a visitor who already rated.

### Rating configuration

Every field below can be set on the dashboard (per key), in `RatingProvider`'s `ratings` prop, on `<Rating>` as props, or in `requestRating(...)`. Later ones win: **defaults ← dashboard ← `ratings` prop ← component props / request options**.

| Option | Description |
|---|---|
| `variant` | `"stars" \| "range" \| "emotion" \| "thumbs"` |
| `question`, `description` | Heading text |
| `starCount`, `allowHalf` | Stars: 3–10 (default 5), half-star values |
| `emotionCount`, `emotions` | Emotion: 3 or 5 faces, or your own `{ value, emoji, label }[]` |
| `labels` | `{ low, high }` end labels for stars and range |
| `comment.mode` | `"belowThreshold"` (default), `"afterRating"`, `"always"`, `"never"` |
| `comment.threshold` | Values ≤ this are low. Defaults: thumbs 0, range 4, stars 2, emotion 2 (1 with 3 faces) |
| `comment.required`, `placeholder`, `lowPlaceholder`, `maxLength` | Comment box behaviour |
| `submitLabel`, `skipLabel`, `successMessage`, `errorMessage` | Copy |
| `cooldownDays` | For ratings without a subject: days before asking again (unset = once) |
| `popup` | `{ position, backdrop, autoHideMs, closeOnBackdropClick }` - see [popup options](#popup-position-background--auto-hide) |
| `triggerButton` | `{ label, placement, mode }` defaults for `<RatingTrigger>` |

`<Rating>` also takes `layout`, `size` (`"sm" \| "md" \| "lg"`), `className`, `style`, `onChange` and `onSubmitted`. `RatingProvider` takes `theme` and an app-wide `onSubmitted`.

### Custom UI with useRatingState

Build your own look on the same engine (dedupe, comment rules, submission):

```tsx
import { useRatingState } from "@roastnest/react";

function MyThumbs({ messageId }) {
  const r = useRatingState({ ratingKey: "ai-response", subject: { type: "ai_response", id: messageId } });

  if (r.status === "loading") return null;
  if (r.status === "success") return <span>Thanks!</span>;

  return (
    <>
      <button onClick={() => r.setValue(1)}>👍</button>
      <button onClick={() => r.setValue(0)}>👎</button>
      {r.showComment && <textarea value={r.comment} onChange={(e) => r.setComment(e.target.value)} />}
      <button disabled={!r.canSubmit} onClick={() => r.submit()}>Send</button>
    </>
  );
}
```

---

## Controlling Widgets

Every widget can hide its own trigger button and be opened from your own button, from any component or from plain code. The hooks work anywhere under `RoastnestProvider`; they don't have to be inside the widget.

| Widget | Hook | Outside React | Hide the default trigger |
|---|---|---|---|
| `FeedbackWidget` (element picker) | `useFeedback()` | `feedbackController` | `hideTriggerButton` |
| `FeedbackModal` | `useFeedbackModal()` | `feedbackModalController` | `hideTriggerButton` |
| `ReferralWidget` | `useReferralPopup()` | `referralController` | `hideTriggerButton` (or `renderTrigger`) |
| Ratings | `useRating()` → `requestRating()` | `ratingController` | the button is its own `<RatingTrigger>` - leave it out |

`useFeedbackModal()` and `useReferralPopup()` return `{ isOpen, open, close, toggle, setTriggerButtonVisibility }`. `useFeedback()` keeps its existing names: `{ isFeedbackOpen, toggleFeedback, openFeedback, closeFeedback, setTriggerButtonVisibility, avoidElementClassName }`. Controllers have `open()`, `close()`, `toggle()`, `isOpen()` and `setTriggerButtonVisibility(visible)`.

```tsx
import { ReferralWidget, FeedbackModal, useReferralPopup, useFeedbackModal } from "@roastnest/react";

// Mount the widgets once, without their floating buttons…
<ReferralWidget hideTriggerButton />
<FeedbackModal hideTriggerButton />

// …and open them from your own UI, anywhere in the app.
function AccountMenu() {
  const referral = useReferralPopup();
  const feedback = useFeedbackModal();
  return (
    <>
      <MenuItem onClick={referral.open}>Invite friends</MenuItem>
      <MenuItem onClick={feedback.open}>Send feedback</MenuItem>
    </>
  );
}

// Outside React, e.g. after an API error:
import { feedbackModalController } from "@roastnest/react";
feedbackModalController.open();
```

Notes:
- The widget has to be mounted somewhere for `open()` to work; otherwise it logs an error and does nothing.
- `setTriggerButtonVisibility()` overrides the `hideTriggerButton` prop until the page reloads.
- A `ReferralWidget` with a controlled `visible` prop stays controlled by it.
- `useReferralWidget` is the widget's internal state hook (it needs all the widget's props). Use `useReferralPopup` to open or close the popup.

---

## Theming

Set `theme` once on the provider and every widget follows it:

```tsx
<RoastnestProvider
  site="https://feedback.example.com/YOUR_SITE_CODE"
  theme={{
    primaryColor: "#818cf8",
    backgroundColor: "#18181b",
    textColor: "#f4f4f5",
    mutedTextColor: "#a1a1aa",
    borderColor: "#3f3f46",
    codeBoxColor: "#27272a",
  }}
>
```

The default `primaryColor` is near-black (`#18181b`), so set one for dark backgrounds. With a hex color, button text turns black or white, whichever is readable. `borderRadius`, `fontFamily`, `accentColor` and `successColor` can be set too.

---

## Upgrading from 1.x

- Replace `projectId="CODE"` with `site="https://your-server/CODE"`. There is no default server any more.
- The default color changed from brown to near-black. Set `theme.primaryColor` to keep yours.
- Floating buttons are now `<button>` elements. Update custom CSS that targeted `div`.

Everything else is in the [changelog](https://github.com/RoastNestHQ/react-widget/blob/main/CHANGELOG.md).

---

## Custom Icons

Every widget takes an `icons` prop. Each slot accepts any React node - an SVG component, an `<img>`, or an emoji string.

- **Not set** → the built-in icon.
- **`null`** → no icon (close buttons always keep one).
- SVGs that use `currentColor` pick up the widget's theme colors automatically.

Icons are local only; they are never loaded from the dashboard.

```tsx
import { Heart, Bug, Target, Link2, Gift, X } from "lucide-react"; // any icon set works

<FeedbackWidget
  icons={{
    trigger: <Bug />,          // trigger button in customize.triggerButton.mode = "icon"
    triggerActive: <Target />, // …while feedback mode is on
    success: "🎉",
    notification: { hint: "✨", offer: <Gift /> },
    toast: { success: "✅", error: "⚠️" },
  }}
/>

<ReferralWidget
  icons={{
    button: <Gift />,   // same as the older buttonIcon prop (icons.button wins)
    copy: <Link2 />,
    share: null,        // hide the share icon
    close: <X />,
  }}
/>

// Ratings: set once on the provider, override per <Rating> or requestRating().
<RatingProvider icons={{ star: <Heart />, thumbUp: "🔥", thumbDown: "🧊", close: <X />, trigger: <Heart /> }}>
  <Rating ratingKey="recipe" variant="stars" icons={{ star: "🍕" }} />
</RatingProvider>

requestRating({ ratingKey: "export-result", variant: "emotion", icons: { emotions: { 1: <img src="/sad.png" alt="" />, 5: <img src="/happy.png" alt="" /> } } });
```

| Widget | Slots |
|---|---|
| `FeedbackWidget` / `FeedbackProvider` | `trigger`, `triggerActive`, `success`, `notification.{info,hint,offer,reward,social,urgent}`, `toast.{success,error,info}` |
| `ReferralWidget` | `button`, `close`, `copy`, `share` (plus the existing `appIcon` prop) |
| `RatingProvider`, `<Rating>`, `requestRating` | `star`, `thumbUp`, `thumbDown`, `emotions[value]`, `close`, `trigger` |
| `<RatingTrigger>` | `icon` prop (falls back to the provider's `icons.trigger`) |

Notes for ratings:
- A custom `star` is drawn twice: faded for empty, clipped for filled (half stars keep working). An SVG using `currentColor` is tinted the star color when filled.
- Without `thumbDown`, the thumbs-down button shows `thumbUp` flipped.
- Emotion faces can also be changed as plain data (emoji + label) with the `emotions` config, which works from the dashboard too.

---

## License

MIT © [RoastNest](../README.md)
