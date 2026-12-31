# Morphing pill bar

Give a .mb-segment role="tablist" and an accessible name. Use direct button children with role="tab", aria-controls and aria-selected. Start inactive tabs at tabindex="-1". Call mountPillBar(bar, index => showPanel(index)) from the package root. Keep the panel labelled by the active tab. Use select(index) for programmatic changes and destroy() when removed. Test Home, End and reversing a pointer selection. Use plain links for other URLs.
