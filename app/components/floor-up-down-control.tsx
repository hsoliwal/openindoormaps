import type { IControl } from "maplibre-gl";
import { useEffect } from "react";
import IndoorMapLayer from "~/layers/indoor-map-layer";
import useFloorStore from "~/stores/floor-store";
import useMapStore from "~/stores/use-map-store";

interface FloorUpDownControlProps {
  indoorMapLayer: IndoorMapLayer;
}

function floorButton(direction: "up" | "down", arrow: string) {
  const button = document.createElement("button");
  button.type = "button";
  button.className =
    "maplibregl-ctrl-icon maplibregl-ctrl-floor-" +
    direction +
    " dark:text-black";
  button.setAttribute("aria-label", "Floor " + direction);
  button.textContent = arrow;
  button.disabled = true;
  return button;
}

export function FloorUpDownControl({
  indoorMapLayer,
}: FloorUpDownControlProps) {
  const map = useMapStore((state) => state.mapInstance);
  const { currentFloor, setCurrentFloor } = useFloorStore();
  useEffect(() => {
    if (!map?.style) return;

    const container = document.createElement("div");
    container.className = "maplibregl-ctrl maplibregl-ctrl-group";
    const controller = new AbortController();
    const { signal } = controller;
    const up = floorButton("up", "↑");
    const down = floorButton("down", "↓");
    container.append(up, down);

    const loadFloors = async () => {
      // A replacement source may reuse the same ID during an async load.
      const source = map.getSource(indoorMapLayer.id);
      if (!source || signal.aborted) return;
      const isCurrent = (floor: number) =>
        !signal.aborted &&
        useMapStore.getState().mapInstance === map &&
        map.getSource(indoorMapLayer.id) === source &&
        useFloorStore.getState().currentFloor === floor;

      const selectFloor = (floor: number) => {
        if (!isCurrent(currentFloor)) return;
        setCurrentFloor(floor);
        // Subscribers run synchronously and may replace the source or selection.
        if (isCurrent(floor)) indoorMapLayer.setFloorLevel(floor);
      };
      let available: number[];
      try {
        available = await indoorMapLayer.getAvailableFloors();
      } catch {
        if (!signal.aborted) console.error("Failed to load indoor floors");
        return;
      }
      if (!isCurrent(currentFloor)) return;

      const floors = available
        .filter((floor) => floor >= 0)
        .sort((a, b) => a - b);
      const index = floors.indexOf(currentFloor);
      if (index === -1) return;

      const enable = (button: HTMLButtonElement, floor: number) => {
        button.disabled = false;
        button.addEventListener("click", () => selectFloor(floor), { signal });
      };
      if (index < floors.length - 1) enable(up, floors[index + 1]);
      if (index > 0) enable(down, floors[index - 1]);
    };

    const control: IControl = {
      onAdd: () => container,
      onRemove: () => {
        controller.abort();
        map.off("load", loadFloors);
        container.remove();
      },
    };
    map.addControl(control, "bottom-right");
    if (map.getSource(indoorMapLayer.id)) {
      void loadFloors();
    } else {
      map.once("load", loadFloors);
    }
    return () => {
      if (map.hasControl(control)) map.removeControl(control);
    };
  }, [map, currentFloor, setCurrentFloor, indoorMapLayer]);

  return null;
}
