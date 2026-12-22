# DP-R2 Polish: Honest Header Mute, Responsive Sound Cards & Keyboard Focus

Dark Phaedrus Round 2 scored https://manaburn.mistystep.io **8.0/10** and called out one High trust defect: the Craft header says "Sound is off" while the embedded game frame still plays audio even after you mute the header yourself. Fix these live on manaburn.mistystep.io:

1. **Header mute tells the truth (HIGH)**:
   - An explicit mute on `/craft/`'s header speaker must silence the embedded game frame too, and both speaker icons must agree. (Or, if they genuinely must be separate, move and relabel the header control next to the five sound samples so it never falsely implies the whole page is muted.)
   - Note that reduced-motion devices start silent where "Games start with sound on" is explained.
2. **Sound cards respond when muted (MEDIUM)**:
   - Clicking any of the five sound cards while muted (default) currently produces zero feedback. Make clicking either unmute & play or give unmistakable visual feedback ("Turn sound on").
3. **Preserve keyboard focus after Ship/Hold (MEDIUM)**:
   - Pressing Enter on Ship (and check Hold) currently drops `activeElement` to `BODY`. Move focus cleanly to the next row's action or the status message.
4. **First-fold clarity & minor finish**:
   - Put one plain line near the top of `/craft/` saying what Manaburn is and its version (e.g., "Misty Step's design system. v0.11.0.").
   - Surface the install step under "Use it" instead of importing `@misty-step/manaburn` with no install command.
   - On narrow phone viewports, hide Desktop demo preview mode or clearly label it as a scaled preview (since scaled targets drop to 12px).
   - Add `aria-valuetext` with units on motion sliders, explain briefly why sliders show no visual motion under `prefers-reduced-motion`, and match the 6 palettes consistently across letters and cards.

Verification: fresh isolated blind review confirming Web Audio mute truth (0 starts when muted), responsive card clicks, preserved keyboard focus after Ship/Hold, Light/Dark desktop & mobile screenshots, and live deploy.
