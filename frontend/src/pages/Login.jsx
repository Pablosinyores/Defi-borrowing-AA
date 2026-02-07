import { useState } from "react";

export default function Login({ auth }) {
  const [loggingIn, setLoggingIn] = useState(false);

  const handleLogin = () => {
    setLoggingIn(true);
    auth.login();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950 px-4 relative">
      {/* Blur overlay while Privy modal is open */}
      {loggingIn && (
        <div className="fixed inset-0 z-40 bg-gray-950/80 backdrop-blur-sm" />
      )}

      <div className={`max-w-md w-full relative z-30 ${loggingIn ? "blur-sm pointer-events-none" : ""}`}>
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">DeFi Borrow</h1>
          <p className="text-gray-400">
            Deposit stablecoins, swap to collateral, and borrow against it.
            <br />
            Fully gasless. No seed phrases.
          </p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 text-center">
          <h2 className="text-xl font-semibold text-white mb-2">Get Started</h2>
          <p className="text-gray-400 text-sm mb-6">
            Sign in with your email. A smart wallet will be created for you automatically.
          </p>
          <button
            onClick={handleLogin}
            disabled={!auth.ready || loggingIn}
            className="w-full py-3 px-6 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors"
          >
            {!auth.ready ? "Loading..." : loggingIn ? "Waiting for verification..." : "Sign in with Email"}
          </button>
          <div className="mt-6 flex items-center gap-4 text-xs text-gray-500">
            <div className="flex-1 border-t border-gray-800" />
            <span>Powered by Sepolia Testnet</span>
            <div className="flex-1 border-t border-gray-800" />
          </div>
        </div>
      </div>
    </div>
  );
}
