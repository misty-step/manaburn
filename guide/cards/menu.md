# Menus and popovers

Give a button and a panel with an id. For a menu use div.mb-menu role="menu" with button.mb-menu-item role="menuitem" rows. Call mountPopover(button, panel, { group }) from the package root, sharing one createPopoverGroup() across a row of menus so the next opens at once. Mount a submenu row with { placement: 'right-start', hover: true } and keep its panel inside the parent menu. Try a diagonal sweep into the submenu, Escape from the deepest layer, touch and reduced motion. Call destroy() on removal.
