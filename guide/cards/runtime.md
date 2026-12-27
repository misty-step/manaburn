# In-place actions and private media

## Enhance a POST form

Keep the real endpoint, CSRF fields and server validation. The same form works before the script loads and with JavaScript off.

```html
<section id="votes">
  <form method="post" action="/prints/42/toggle">
    <button aria-pressed="false" data-error="Vote unsaved. Try again.">Vote</button>
  </form>
</section>
```

In the app's client module, mount once on the smallest region that owns the actions. New forms inside it work automatically.

```js
import { mountOptimisticActions } from '@misty-step/manaburn/optimistic-action.mjs'

const unmount = mountOptimisticActions(document.querySelector('#votes'))
// Call unmount() when disposing the region.
```

The submitter flips `aria-pressed` immediately. For a one-way action, omit that attribute and style `[data-applied]`. The control carries `aria-busy="true"` while the request runs. Keep its footprint stable when styling these states. For example, with Manaburn tokens loaded, use this in the app stylesheet.

```css
#votes button:is([aria-pressed="true"], [data-applied]) {
  background: var(--mb-ink);
  color: var(--mb-canvas);
}
```

- Same-origin POSTs send the form fields, including the clicked submitter. For a script-only POST with no fields, use `<button type="button" data-action="/sync">Sync</button>`. GET, other browsing targets, plain-text forms and `data-native` stay native.
- Repeated submissions on the same form are ignored while it is busy. Other forms stay independent. The helper leaves focus, history and scrolling alone.
- Return 204 on success for the lightest response. Existing 303 redirects follow in the background. Return a failing HTTP status for errors, including sign-in expiry. A final 2xx commits the state. Failures restore it and announce a five-second alert beside the control in the DOM. Load `manaburn.css` and `controls.css` for the bottom toast.
- Pass a fetch-compatible function as the second argument to attach app-specific headers.

### Blood and plain HTML

Export a self-contained script once at build time. It mounts on the whole document. Mark navigation POSTs such as sign-in with `data-native`.

```sh
node --input-type=module -e 'import { optimisticActionScript } from "@misty-step/manaburn/optimistic-action.mjs"; process.stdout.write(optimisticActionScript)' > actions.js
```

Serve it as `<script defer src="/actions.js"></script>`. For a template with a CSP nonce, the same bytes can go inside the nonce-bearing script element. Keep user data out of the script.

## Serve private media at the Worker

Dispatch the entire media route before invoking the container or Durable Object. Bind R2 as `BUCKET`. Store each immutable object at `media/<64 lowercase hex characters>` with its verified MIME type in `httpMetadata.contentType`. Missing types become `application/octet-stream`.

```js
import { bearer, edgeMedia } from '@misty-step/manaburn/cf-edge-media.mjs'

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname.startsWith('/media/')) {
      return edgeMedia(request, env, bearer(env.MEDIA_TOKEN))
    }
    return env.APP.fetch(request)
  },
}
```

Set `MEDIA_TOKEN` as a Worker secret. Keep it out of HTML. For browser images behind Access, replace `bearer(...)` with the app's `async (request, env) => boolean` verifier. Verify the JWT signature, issuer, audience, expiry and authorization for the requested resource. Only literal `true` permits a read. Missing or throwing verifiers return 401 before storage. Pass a fourth argument for another R2 prefix, e.g. `''` for bare hashes.

GET streams the R2 body directly. HEAD reads metadata. Matching `If-None-Match` returns 304. The private, immutable one-year cache varies by authorization and cookies. Use this only for content that may remain on that device for a year. Changed bytes need a new URL.
