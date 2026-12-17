import CafeView from "./CafeView";

// The /cafe route. The page itself is a server component; the 3D part loads only in the browser.
export default function CafePage() {
  return (
    <main style={{ height: "100vh", background: "#f4efe6" }}>
      <CafeView />
    </main>
  );
}
