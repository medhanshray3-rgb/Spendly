import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { MobileAuthBridgeScreen } from "@/components/auth/mobile-auth-bridge"
import { getMobileAuthBridge } from "@/lib/auth/mobile-bridge"
import "./index.css"

const root = createRoot(document.getElementById("root")!)
const bridge = getMobileAuthBridge()

if (bridge) {
  // Hand the Android OAuth result back to the app. Do not load the website
  // app, so the web Supabase client cannot use the mobile PKCE code.
  root.render(
    <StrictMode>
      <MobileAuthBridgeScreen bridge={bridge} />
    </StrictMode>
  )
} else {
  void import("./bootstrap").then(({ startApp }) => startApp(root))
}
