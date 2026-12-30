# Floor controls during a map source change

Run `node --test test/floor-source.mjs` on Node 24. The fixture loads the actual component effect with local hooks and a controllable map source. No network or external map is required.

A floor list belongs to the source instance that supplied it. A style change can replace that source while keeping its ID. Ignore an old result and clicks on old buttons after replacement or removal. A click on a live source still updates the store and layer in order. Rebuilding the control for a new source remains the host's responsibility.

The fixture tests call order and state changes. It does not exercise the complete React application or a live map.

## Synchronous store subscribers

Updating the selected floor can notify a subscriber before the layer is written. A subscriber may change the floor again, replace the source, switch maps, or unmount the control. Before a click writes to the store, the map, source and starting floor must still match the rendered control. After notification the map and source must still match and the requested floor must still be selected. Leave a newer selection alone. The first store update may already have happened.

The two directions are tested separately. Both live cases still require a store update followed by a layer update. The host owns reattachment and rendering. Source mutation in place and changes that return to the original identity before the check require separate lifecycle evidence.
