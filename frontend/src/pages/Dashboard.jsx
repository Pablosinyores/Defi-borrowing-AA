import { useState, useEffect, useCallback } from "react";
import { getBalances, activateAccount, depositUsdt, transferUsdt } from "../services/api";
import Card, { StatCard } from "../components/Card";
import { SEPOLIA } from "../config/constants";
import toast from "react-hot-toast";

export default function Dashboard({ auth }) {
  const [balances, setBalances] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchBalances = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getBalances().catch(() => null);
      if (res?.data) setBalances(res.data.balances);
    } catch (err) {
      console.error("Balance fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (auth.backendUser) {
      fetchBalances();
    } else {
      setLoading(false);
    }
  }, [auth.backendUser, fetchBalances]);

  // Activate account flow
  const [activating, setActivating] = useState(false);

  const handleActivateAccount = async () => {
    setActivating(true);
    try {
      await activateAccount();
      toast.success("Smart account activated!");
      auth.refresh();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || "Activation failed");
    } finally {
      setActivating(false);
    }
  };

  // Deposit flow
  const [depositFrom, setDepositFrom] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositResult, setDepositResult] = useState(null);

  const handleDeposit = async () => {
    if (!depositFrom || !depositAmount) {
      toast.error("Enter source address and amount");
      return;
    }
    setDepositLoading(true);
    setDepositResult(null);
    try {
      const { data } = await depositUsdt(depositFrom, depositAmount);
      setDepositResult(data);
      toast.success(`Deposited ${depositAmount} USDT!`);
      fetchBalances();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || "Deposit failed");
    } finally {
      setDepositLoading(false);
    }
  };

  // Transfer USDT flow
  const [sendTo, setSendTo] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [sendLoading, setSendLoading] = useState(false);
  const [sendResult, setSendResult] = useState(null);

  const handleTransferUsdt = async () => {
    if (!sendTo || !sendAmount) {
      toast.error("Enter recipient address and amount");
      return;
    }
    setSendLoading(true);
    setSendResult(null);
    try {
      const { data } = await transferUsdt(sendTo, sendAmount);
      setSendResult(data);
      toast.success(`Sent ${sendAmount} USDT!`);
      fetchBalances();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || "Transfer failed");
    } finally {
      setSendLoading(false);
    }
  };

  const walletAddr = auth.backendUser?.smartWalletAddress;
  const isActive = auth.backendUser?.sessionKeyActive;
  const explorerLink = walletAddr
    ? `${SEPOLIA.explorer}/address/${walletAddr}`
    : null;

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500 bg-gray-800 px-2 py-1 rounded">Sepolia Testnet</span>
          <button
            onClick={fetchBalances}
            className="px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 rounded-lg text-gray-300 transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Step 1: Activate Smart Account */}
      <Card title="1. Smart Account">
        {walletAddr ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm px-3 py-1 rounded-full bg-green-500/20 text-green-400">
                Active
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-gray-400">SA Address:</span>
              <code className="text-sm text-indigo-400 bg-gray-800 px-2 py-1 rounded break-all">
                {walletAddr}
              </code>
              {explorerLink && (
                <a
                  href={explorerLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-indigo-400 hover:text-indigo-300"
                >
                  View on Etherscan
                </a>
              )}
            </div>
            <p className="text-xs text-gray-500">
              EOA: {auth.backendUser?.eoaAddress || "N/A"}
            </p>
            <p className="text-xs text-gray-500">
              Signer key encrypted (AES-256-GCM) and stored server-side. Gas sponsored by Alchemy Gas Manager.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-gray-400">
              Activate your Alchemy Modular Account V2 on Sepolia. This generates an encrypted signer key and computes your smart account address.
            </p>
            <p className="text-xs text-gray-500">
              EOA: {auth.backendUser?.eoaAddress || "N/A"}
            </p>
            <button
              onClick={handleActivateAccount}
              disabled={activating}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-white font-medium transition-colors"
            >
              {activating ? "Activating..." : "Activate Smart Account"}
            </button>
          </div>
        )}
      </Card>

      {/* USDT Balance */}
      {walletAddr && (
        <StatCard
          label="USDT Balance"
          value={balances?.USDT ? `$${Number(balances.USDT).toFixed(2)}` : "$0.00"}
          sub="Test USDT on Sepolia"
        />
      )}

      {/* Step 2: Deposit USDT */}
      <Card title="2. Deposit USDT (Pull from Address)">
        {isActive ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-400">
              Pull USDT from an external address into your Smart Account. The source address must have already approved your SA to spend their USDT.
            </p>
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
              <p className="text-xs text-yellow-400">
                Prerequisite: The source address owner must call <code className="bg-gray-800 px-1 rounded">approve({walletAddr}, amount)</code> on the USDT contract before depositing.
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Source Address (has USDT + approved your SA)</label>
                <input
                  type="text"
                  value={depositFrom}
                  onChange={(e) => setDepositFrom(e.target.value)}
                  placeholder="0x... (address that approved your SA)"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-600 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Amount (USDT)</label>
                <input
                  type="text"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder="10.00"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-600 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                onClick={handleDeposit}
                disabled={depositLoading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors"
              >
                {depositLoading ? "Pulling USDT..." : "Deposit USDT"}
              </button>
            </div>
            {depositResult && (
              <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 space-y-2">
                <p className="text-green-400 text-sm font-medium">{depositResult.message}</p>
                <div className="text-xs space-y-1 text-gray-400">
                  <p>From: <code className="text-indigo-400">{depositResult.from}</code></p>
                  <p>To SA: <code className="text-indigo-400">{depositResult.to}</code></p>
                  <p>Amount: {depositResult.amount} USDT</p>
                </div>
                <a
                  href={`${SEPOLIA.explorer}/tx/${depositResult.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-sm text-indigo-400 hover:text-indigo-300 break-all"
                >
                  View on Etherscan
                </a>
              </div>
            )}
          </div>
        ) : (
          <p className="text-gray-500 text-sm">
            Activate your Smart Account first (Step 1).
          </p>
        )}
      </Card>

      {/* Step 3: Transfer USDT */}
      <Card title="3. Transfer USDT">
        {isActive ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-400">
              Send USDT from your Smart Account to any address. Your SA must have a USDT balance (use Deposit first).
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Recipient Address</label>
                <input
                  type="text"
                  value={sendTo}
                  onChange={(e) => setSendTo(e.target.value)}
                  placeholder="0x..."
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-600 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Amount (USDT)</label>
                <input
                  type="text"
                  value={sendAmount}
                  onChange={(e) => setSendAmount(e.target.value)}
                  placeholder="5.00"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-600 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                onClick={handleTransferUsdt}
                disabled={sendLoading}
                className="w-full py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors"
              >
                {sendLoading ? "Sending USDT..." : "Transfer USDT"}
              </button>
            </div>
            {sendResult && (
              <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 space-y-2">
                <p className="text-green-400 text-sm font-medium">{sendResult.message}</p>
                <div className="text-xs space-y-1 text-gray-400">
                  <p>From SA: <code className="text-indigo-400">{sendResult.from}</code></p>
                  <p>To: <code className="text-indigo-400">{sendResult.to}</code></p>
                  <p>Amount: {sendResult.amount} USDT</p>
                </div>
                <a
                  href={`${SEPOLIA.explorer}/tx/${sendResult.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-sm text-indigo-400 hover:text-indigo-300 break-all"
                >
                  View on Etherscan
                </a>
              </div>
            )}
          </div>
        ) : (
          <p className="text-gray-500 text-sm">
            Activate your Smart Account first (Step 1).
          </p>
        )}
      </Card>
    </div>
  );
}
