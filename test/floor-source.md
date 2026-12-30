# Floor controls during a map source change

Run `node --test test/floor-source.mjs` on Node 24. The fixture loads the actual component effect with local hooks and a controllable map source. No network or external map is required.

A floor list belongs to the source instance that supplied it. A style change can replace that source while keeping its ID. Ignore an old result and clicks on old buttons after replacement or removal. A click on a live source still updates the store and layer in order. Rebuilding the control for a new source remains the host's responsibility.

The fixture tests call order and state changes. It does not exercise the complete React application or a live map.
