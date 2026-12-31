# Spatial route shell

Call const shell = mountRouteShell(panel) from the package root. After the router chooses a destination, call shell.show(() => render(destination), direction). Use -1 for back and 1 for forward. Render synchronously and keep focus outside outgoing content or move it to the new heading. Mount one active shell per document. The latest choice wins. Browsers without View Transitions use a short entrance. Reduced motion swaps immediately. Call shell.destroy() on teardown.
