import {
        Math as CesiumMath,
    Terrain,
    Viewer,
    Cesium3DTileset, // 1. Changed this line to import the custom tileset tool
    Ion,
    ScreenSpaceEventHandler,
    ScreenSpaceEventType,
    Color,
    Cartographic,
    Matrix4,
    HeadingPitchRange,
    WebMapServiceImageryProvider //

} from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";
import "./style.css";

// Cesium Ion token is read from the environment (see .env.local).
Ion.defaultAccessToken = import.meta.env.VITE_CESIUM_ION_TOKEN;

// Initialize the Cesium Viewer with World Terrain.
const viewer = new Viewer("cesiumContainer", {
    terrain: Terrain.fromWorldTerrain(),
});
// --- ADDED FOR OPTION A ---
viewer.shadows = true;
viewer.scene.globe.enableLighting = true;
const publicWmsBasemap = new WebMapServiceImageryProvider({
    url: "https://sgx.geodatenzentrum.de/wms_topplus_open",
    layers: "web",
    parameters: {
        format: "image/png",
    }
});
viewer.imageryLayers.addImageryProvider(publicWmsBasemap);
// 2. Load your custom 3D Tileset using your unique Asset ID
// !!! REPLACE THE NUMBER BELOW WITH YOUR ACTUAL ASSET ID !!!
let buildingCenterPoint = null;
Cesium3DTileset.fromIonAssetId(4903467)
    .then((buildingTileset) => {
        // Add your buildings to the map
        viewer.scene.primitives.add(buildingTileset);

        // 3. Automatically fly the camera directly to your data location
        viewer.zoomTo(buildingTileset);
        buildingCenterPoint = buildingTileset.boundingSphere.center;
    })
    .catch((error) => {
        console.error("Error loading 3D tileset:", error);
    });
// --- TASK 7b: INTERACTIVE BUILDING SELECTION (OPTION B) ---
// Keeps track of whichever building is currently highlighted
let highlightedFeature = null;

// Initialize a handler to listen for mouse actions on the map canvas
const clickHandler = new ScreenSpaceEventHandler(viewer.scene.canvas);

clickHandler.setInputAction((movement) => {
    // 1. If a building is already highlighted, reset it back to its original white color
    if (highlightedFeature) {
        highlightedFeature.color = Color.WHITE;
        highlightedFeature = null;
    }

    // 2. Scan the 3D scene at the exact pixel coordinate where the user clicked
    const pickedObject = viewer.scene.pick(movement.position);

    // 3. Verify that the user clicked an actual 3D building feature
    if (pickedObject && pickedObject.color) {
        highlightedFeature = pickedObject;
        highlightedFeature.color = Color.RED; // Changes the clicked building to yellow
    }
}, ScreenSpaceEventType.LEFT_CLICK);
// --- OPTION C: MOUSE COORDINATE TRACKER ---
// Create a small visual UI panel box floating on the top left corner
const coordDisplayBox = document.createElement("div");
coordDisplayBox.style.position = "absolute";
coordDisplayBox.style.top = "10px";      // Pushes it down slightly from the very top edge
coordDisplayBox.style.left = "10px";     // Aligns it flush with the left edge
coordDisplayBox.style.background = "rgba(30, 30, 30, 0.85)";
coordDisplayBox.style.padding = "10px";
coordDisplayBox.style.color = "#00ff00"; // Classic matrix-green text
coordDisplayBox.style.fontFamily = "monospace";
coordDisplayBox.style.borderRadius = "5px";
coordDisplayBox.style.border = "1px solid #555";
coordDisplayBox.style.zIndex = "1000";
coordDisplayBox.innerHTML = "Hover mouse over map...";
document.body.appendChild(coordDisplayBox);

// Set up a listener that reads coordinates whenever the mouse moves
const mouseHandler = new ScreenSpaceEventHandler(viewer.scene.canvas);
mouseHandler.setInputAction((movement) => {
    // Pick the 3D position based on terrain and buildings
    const rayPosition = viewer.scene.pickPosition(movement.endPosition);

    if (rayPosition) {
        // Convert 3D Cartesian coordinates back into geographic spatial terms
        const cartographic = Cartographic.fromCartesian(rayPosition);
        const longitude = CesiumMath.toDegrees(cartographic.longitude).toFixed(5);
        const latitude = CesiumMath.toDegrees(cartographic.latitude).toFixed(5);
        const elevation = cartographic.height.toFixed(1);

        // Update the floating panel box text dynamically
        coordDisplayBox.innerHTML = `<strong>Lat:</strong> ${latitude}°<br><strong>Lon:</strong> ${longitude}°<br><strong>Elev:</strong> ${elevation} m`;
    } else {
        coordDisplayBox.innerHTML = "Hover mouse over map...";
    }
}, ScreenSpaceEventType.MOUSE_MOVE);
// --- OPTION D: CINEMATIC DRONE SURVEY TOUR ---
// Create a toggle button UI element positioned below our coordinate box
const tourButton = document.createElement("button");
tourButton.style.position = "absolute";
tourButton.style.top = "95px";
tourButton.style.left = "10px";
tourButton.style.padding = "10px 15px";
tourButton.style.background = "rgba(0, 150, 255, 0.85)"; // Tech blue
tourButton.style.color = "#ffffff";
tourButton.style.fontFamily = "sans-serif";
tourButton.style.fontWeight = "bold";
tourButton.style.border = "1px solid #0055ff";
tourButton.style.borderRadius = "5px";
tourButton.style.cursor = "pointer";
tourButton.style.zIndex = "1000";
tourButton.style.transition = "all 0.3s ease";
tourButton.innerHTML = "▶ Start Drone Survey Tour";
document.body.appendChild(tourButton);

let isTourActive = false;
let currentOrbitAngle = 0;

// Handle button toggle states
tourButton.addEventListener("click", () => {
    isTourActive = !isTourActive;
    if (isTourActive) {
        tourButton.innerHTML = "■ Stop Drone Tour";
        tourButton.style.background = "rgba(255, 50, 50, 0.85)"; // Change button to red
    } else {
        tourButton.innerHTML = "▶ Start Drone Survey Tour";
        tourButton.style.background = "rgba(0, 150, 255, 0.85)";
        viewer.camera.lookAtTransform(Matrix4.IDENTITY); // Free the camera smoothly
    }
});

// Render loop listener driving camera movement frame-by-frame
viewer.clock.onTick.addEventListener((clock) => {
    if (isTourActive && buildingCenterPoint) {
        currentOrbitAngle += 0.003; // Orbit speed step
        viewer.camera.lookAt(
            buildingCenterPoint,
            new HeadingPitchRange(
                currentOrbitAngle,         // Heading orientation angle
                CesiumMath.toRadians(-25), // Look down at a 25-degree pitch tilt
                450                        // Fixed zoom range in meters
            )
        );
    }
});
