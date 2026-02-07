import { useState, useEffect } from "react";
import { getBalances, swapUsdtToBtcb } from "../services/api";
import Card from "../components/Card";
import { BSC_TESTNET } from "../config/constants";
import toast from "react-hot-toast";

export default function Deposit({ auth }) {
  const [balances, setBalances] = useState(null);
  const [swapAmount, setSwapAmount] = useState("");
  const [swapping, setSwapping] = useState(false);

  const fetchBalances = async () => {
    try {
      const { data } = await getBalances();
      setBalances(data.balances);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (auth.backendUser) fetchBalances();
  }, [auth.backendUser]);

  const walletAddr = auth.backendUser?.smartWalletAddress;

  const handleSwap = async () => {
    if (!swapAmount || parseFloat(swapAmount) <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    setSwapping(true);
    try {
      const { data } = await swapUsdtToBtcb(swapAmount);
      toast.success(`Swap successful! TX: ${data.txHash?.slice(0, 10)}...`);
      setSwapAmount("");
      fetchBalances();
    } catch (err) {
      toast.error(err.response?.data?.error || "Swap failed");
    } finally {
      setSwapping(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Deposit & Swap</h1>

      {/* Step 1: Deposit USDT */}
      <Card title="Step 1: Deposit USDT to Smart Wallet">
        <div className="space-y-4">
          <p className="text-sm text-gray-400">
            Send USDT (BSC Testnet) to your smart wallet address. You can get testnet USDT from the
            Venus Testnet Faucet.
          </p>
          {walletAddr && (
            <div className="bg-gray-800/50 p-4 rounded-lg">
              <p className="text-xs text-gray-400 mb-1">Your Smart Wallet Address:</p>
              <div className="flex items-center gap-2">
                <code className="text-sm text-indigo-400 break-all">{walletAddr}</code>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(walletAddr);
                    toast.success("Address copied!");
                  }}
                  className="px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
                >
                  Copy
                </button>
              </div>
            </div>
          )}
          <div className="flex items-center gap-3 text-sm">
            <a
              href="https://testnet.venus.io/#/faucet"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-400 hover:text-indigo-300 underline"
            >
              Venus Testnet Faucet
            </a>
            {walletAddr && (
              <a
                href={`${BSC_TESTNET.explorer}/address/${walletAddr}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-400 hover:text-indigo-300 underline"
              >
                View on Explorer
              </a>
            )}
          </div>
          <div className="flex items-center gap-4 pt-2">
            <div className="bg-gray-800/50 px-4 py-3 rounded-lg">
              <p className="text-xs text-gray-400">USDT Balance</p>
              <p className="text-xl font-bold text-white">
                ${balances?.USDT ? Number(balances.USDT).toFixed(2) : "0.00"}
              </p>
            </div>
            <div className="bg-gray-800/50 px-4 py-3 rounded-lg">
              <p className="text-xs text-gray-400">BTCB Balance</p>
              <p className="text-xl font-bold text-white">
                {balances?.BTCB ? Number(balances.BTCB).toFixed(6) : "0.000000"}
              </p>
            </div>
            <button
              onClick={fetchBalances}
              className="px-3 py-2 text-sm bg-gray-800 hover:bg-gray-700 rounded-lg text-gray-300"
            >
              Refresh
            </button>
          </div>
        </div>
      </Card>

      {/* Step 2: Swap USDT → BTCB */}
      <Card title="Step 2: Swap USDT to BTCB (Collateral)">
        <div className="space-y-4">
          <p className="text-sm text-gray-400">
            Swap USDT to BTCB via PancakeSwap V3. This is executed by the backend (gasless for you).
          </p>
          <div>
            <label className="block text-sm text-gray-400 mb-1">USDT Amount to Swap</label>
            <div className="flex gap-3">
              <input
                type="number"
                value={swapAmount}
                onChange={(e) => setSwapAmount(e.target.value)}
                placeholder="100.00"
                className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={() =>
                  setSwapAmount(balances?.USDT ? Number(balances.USDT).toFixed(2) : "0")
                }
                className="px-3 py-2 text-sm bg-gray-700 hover:bg-gray-600 rounded-lg text-gray-300"
              >
                Max
              </button>
            </div>
          </div>
          <button
            onClick={handleSwap}
            disabled={swapping || !auth.backendUser?.sessionKeyActive}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors"
          >
            {swapping ? "Swapping..." : "Swap USDT → BTCB"}
          </button>
          {!auth.backendUser?.sessionKeyActive && (
            <p className="text-xs text-yellow-400">
              Please enable backend operations (session key) on the Dashboard first.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
