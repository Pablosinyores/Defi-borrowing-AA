import { useEffect, useState, useCallback, useRef } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { setAuthToken, setTokenGetter, registerUser, getMe } from "../services/api";

export default function useAuth() {
  const { ready, authenticated, user, login, logout, getAccessToken, createWallet } = usePrivy();
  const [backendUser, setBackendUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const didSyncRef = useRef(false);

  // Keep axios token fresh — Privy caches internally, no extra network calls
  useEffect(() => {
    if (authenticated) {
      setTokenGetter(() => getAccessToken());
    } else {
      setTokenGetter(null);
    }
  }, [authenticated, getAccessToken]);

  // Single sync function — called ONCE after login
  const syncWithBackend = useCallback(async () => {
    if (!authenticated || !user) {
      setBackendUser(null);
      setLoading(false);
      return;
    }

    try {
      const token = await getAccessToken();
      if (!token) { setLoading(false); return; }
      setAuthToken(token);

      // Get email from Privy user object
      const email = user.email?.address
        || user.linkedAccounts?.find((a) => a.type === "email")?.address;

      // Get EOA from user object (NOT from useWallets hook — that causes re-renders)
      let eoaAddress = user.wallet?.address
        || user.linkedAccounts?.find((a) => a.type === "wallet")?.address
        || null;

      // If no embedded wallet yet, create one (Privy email login doesn't auto-create)
      if (!eoaAddress) {
        try {
          const wallet = await createWallet();
          eoaAddress = wallet.address;
        } catch (err) {
          // "already has an embedded wallet" — it exists but user object hasn't refreshed
          if (!err.message?.includes("already")) {
            console.error("[useAuth] createWallet error:", err.message);
          }
        }
      }

      // Check if user already registered
      try {
        const { data } = await getMe();
        setBackendUser(data.user);

        // If registered but missing EOA, update it
        if (!data.user.eoaAddress && eoaAddress && email) {
          const { data: updated } = await registerUser(email, eoaAddress);
          setBackendUser(updated.user);
        }
      } catch (err) {
        // 404 = not registered yet — register now
        if (err.response?.status === 404 && email) {
          try {
            const { data } = await registerUser(email, eoaAddress || "");
            setBackendUser(data.user);
          } catch (regErr) {
            console.error("Registration error:", regErr.response?.data || regErr.message);
          }
        }
      }
    } catch (error) {
      console.error("Backend sync error:", error);
    } finally {
      setLoading(false);
    }
  }, [authenticated, user, getAccessToken, createWallet]);

  // Run sync ONCE when user authenticates — no wallets dependency
  useEffect(() => {
    if (!ready) return;
    if (authenticated && !didSyncRef.current) {
      didSyncRef.current = true;
      syncWithBackend();
    } else if (!authenticated) {
      didSyncRef.current = false;
      setBackendUser(null);
      setLoading(false);
    }
  }, [ready, authenticated]);

  const handleLogout = async () => {
    await logout();
    didSyncRef.current = false;
    setAuthToken(null);
    setTokenGetter(null);
    setBackendUser(null);
  };

  return {
    ready,
    authenticated,
    privyUser: user,
    backendUser,
    loading,
    login,
    logout: handleLogout,
    refresh: syncWithBackend,
  };
}
