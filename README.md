# ApexLab — Browser-Based Race Engineering Simulator

An educational, client-side racing engineering simulator featuring a fictional team (**Solstice Racing `SR-26`**) and circuit (**Vespera Grand Prix Circuit**). Built with **React, TypeScript, Vite, Three.js, React Three Fiber, Drei, and Recharts**.

> **Note:** All data is **simulated** from a simplified teaching physics model and does not represent real Formula 1 telemetry, teams, or car designs.

## Features

- **Garage (3D Inspection):** Orbit and inspect the procedural SR-26 race car. Click the front wing, rear wing, floor, sidepods, suspension, brakes, or tires for plain-English engineering explanations and trade-offs. Wing flaps dynamically pitch as you drag setup sliders.
- **Circuit (Live Lap Simulation):** Real-time lap simulation around Vespera Grand Prix Circuit with Chase, Broadcast, Onboard, and Top cameras, pause/resume, restart, and `1x` / `2x` / `4x` simulation speeds.
- **Wind Tunnel (Aerodynamics):** Animated airflow particles colored by velocity in **Streamlines** or **Smoke** mode, 3D **Downforce** (blue) and **Drag** (red) force arrows, camera presets, wind speed slider, and live downforce/drag/aero balance/L:D ratio readouts.
- **Strategy (Pit Stop & Weather Planner):** Build and compare 3 strategies across Soft, Medium, Hard, Intermediate, and Full Wet compounds, adjust pit laps, race distance (20–70 laps), and weather timelines (`Dry`, `Light Rain`, `Mid-Race Rain`, `Wet → Dry`). Includes a lap-by-lap gap chart and 1-stop / 2-stop **Optimizer**.
- **Guided Demo:** Automated step-by-step tour switching across views and setups.
- **Persistent Setup & Telemetry Panels:** Live sliders for front/rear wing, suspension stiffness, brake balance, tire pressure, track wetness, and tire compound, paired with real-time speed, RPM, gear, pedal inputs, G-forces, tire temperatures/wear, fuel load, sector times, and throttled ~10 Hz Recharts graphs.

## Architecture

```
src/
  sim/
    types.ts           # Shared TypeScript interfaces
    constants.ts       # Tire compounds, baseline setup, car part metadata, default strategies
    track.ts           # Procedural CatmullRomCurve3 closed-loop circuit & curvature
    physics.ts         # Unified aero (v²), grip/temp/wear/rain, brake lockup & lap solver
    strategy.ts        # 3-plan simulator, weather timelines & 1/2-stop optimizer
    telemetryEngine.ts # Single requestAnimationFrame loop outside React state (~10 Hz publish)
  components/
    layout/            # Header, SetupPanel, TelemetryPanel, TelemetryCharts
    three/             # RaceCar, GarageView, CircuitView, WindTunnelView
    strategy/          # StrategyView
    demo/              # GuidedDemoOverlay
```

## Installation & Local Development

Requires **Node.js 22.12+**.

```bash
npm install
npm run dev
```

## Production Build & Preview

```bash
npm run build
npm run preview
```

## Deploy to Vercel

1. Push this repository (including `package.json` and `package-lock.json`) to GitHub.
2. Import the repository in [Vercel](https://vercel.com/).
3. Use the **Vite** framework preset:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Deploy and test all four views in a WebGL 2 enabled browser.
