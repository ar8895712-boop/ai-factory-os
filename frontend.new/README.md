# AI Factory OS

AI Factory OS is a six-view predictive maintenance dashboard. It opens in a local demo replay with six assets, four unresolved incidents, and configurable costs in Indian rupees. Use the transport controls to play, pause, step, change speed, or reset the replay. A machine’s **Jump to Cycle** action moves that asset to a near-failure checkpoint; **Inspect** opens its telemetry and diagnostics.

## Telemetry integration

To display an existing WebSocket feed, set `VITE_TELEMETRY_WS=/ws/live` for a same-origin endpoint, or set it to a full `wss://` URL. The app expects text frames like:

```json
{
  "assets": [{ "id": 3, "cycle": 177, "health": 24, "rul": 18, "anomaly": 0.84, "risk": 0.86 }]
}
```

Asset IDs run from 1 to 6. `health` is a percentage from 0 to 100; `anomaly` and `risk` range from 0 to 1. Frames can update a subset of assets. Assets without a live reading continue to show a local sample. Machine Detail keeps the last 40 distinct streamed cycles per asset. Replay controls switch to a local what-if replay without sending commands to the telemetry server. **Return to Live** resumes following the stream.

## Demo boundaries

- Local readings, sensor values, and feature attributions are illustrative profiles, not NASA or UCI dataset records or trained model outputs.
- Financial exposure and simulation results are computed in-browser. The simulator uses a local discrete-step model, not a SimPy service.
- Incident resolutions, saved scenario inputs and summaries, and business settings use browser storage. They do not write to SQLite or a server `config.yaml`.
- Factory GPT selects from local engineering functions and displays their JSON results. Incident search ranks keyword overlap; it does not call an LLM, generate embeddings, or use FAISS.

Use `pnpm run build` for the production build.
