import PrototypeView from "./PrototypeView";

// /cafe/prototype: one agent in the cafe corner, in Pixel retro, with the blueprint "loading" effect.
// Buttons stand in for events until the events-to-state module drives it (step 12.4).
export default function CafePrototypePage() {
  return (
    <main style={{ height: "100vh", background: "#2d1e2f" }}>
      <PrototypeView />
    </main>
  );
}
