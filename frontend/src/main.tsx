// main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { ClerkProvider } from "@clerk/clerk-react";
import { BrowserRouter } from "react-router-dom";
import AuthProvider from "./providers/AuthProvider.tsx";
import ServiceWorkerRegistration from "./components/ServiceWorkerRegistration";
import RequestNotificationPermission from "@/components/RequestNotificationPermission";
import Colors from "@/constants/Colors";

const hexToRgbTriplet = (hex: string) => {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
};

const bgRgb = hexToRgbTriplet(Colors.background);
const surfaceRgb = hexToRgbTriplet(Colors.surface);
if (bgRgb) document.documentElement.style.setProperty("--vibra-bg-rgb", bgRgb);
if (surfaceRgb) document.documentElement.style.setProperty("--vibra-surface-rgb", surfaceRgb);

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
  throw new Error("Missing Publishable Key");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/">
      <AuthProvider>
        <BrowserRouter>
          <ServiceWorkerRegistration />
          <RequestNotificationPermission />
          <App />
        </BrowserRouter>
      </AuthProvider>
    </ClerkProvider>
  </StrictMode>
);