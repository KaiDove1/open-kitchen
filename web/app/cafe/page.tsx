import type { Metadata } from "next";
import CafeView from "./CafeView";

export const metadata: Metadata = { title: "The cafe · Open Kitchen" };

// The /cafe route. The page itself is a server component; the 3D part loads only in the browser.
export default function CafePage() {
  return (
    <main style={{ height: "100vh", background: "#f4efe6" }}>
      <CafeView />
    </main>
  );
}
