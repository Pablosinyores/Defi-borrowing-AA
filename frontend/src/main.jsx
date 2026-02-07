import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { PrivyProvider } from "@privy-io/react-auth";
import { Toaster } from "react-hot-toast";
import "./index.css";
import App from "./App.jsx";

const privyAppId = import.meta.env.VITE_PRIVY_APP_ID;

function MissingConfig() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950 px-4">
      <div className="max-w-md w-full bg-gray-900 border border-gray-800 rounded-2xl p-8 text-center">
        <h1 className="text-3xl font-bold text-white mb-4">DeFi Borrow</h1>
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-4">
          <p className="text-red-400 text-sm font-medium">Privy App ID not configured</p>
          <p className="text-gray-400 text-xs mt-2">
            Set <code className="bg-gray-800 px-1 rounded">VITE_PRIVY_APP_ID</code> in
            your <code className="bg-gray-800 px-1 rounded">.env</code> file and restart the dev server.
          </p>
        </div>
        <p className="text-gray-500 text-xs">
          Get your App ID from{" "}
          <a href="https://dashboard.privy.io" target="_blank" rel="noopener noreferrer" className="text-indigo-400 underline">
            dashboard.privy.io
          </a>
        </p>
      </div>
    </div>
  );
}

function Root() {
  if (!privyAppId) {
    return <MissingConfig />;
  }

  return (
    <PrivyProvider
      appId={privyAppId}
      config={{
        loginMethods: ["email"],
        appearance: {
          theme: "dark",
          accentColor: "#6366f1",
        },
        embeddedWallets: {
          createOnLogin: "users-without-wallets",
        },
      }}
    >
      <App />
    </PrivyProvider>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: "#1e293b", color: "#f1f5f9", border: "1px solid #334155" },
        }}
      />
      <Root />
    </BrowserRouter>
  </StrictMode>
);
