# Table behaviors

Start with a semantic `<table class="mb-table">` inside `.mb-table-wrap > .mb-table-scroll`. Call `mountTable(table)` from the package root. Mark sortable headers with `data-sort-key`, supply optional `data-min-width` / `data-max-width` bounds, pair expandable rows with `tr.mb-table-detail-row[data-detail-for]`, and check Arrow keys, Space, Shift+Click, column divider drags, and reduced motion in Light and Dark. Call `destroy()` on teardown.
