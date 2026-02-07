import { useState, useEffect } from "react";
import { getBalances, getPools, supplyAndBorrow } from "../services/api";
import Card from "../components/Card";
import toast from "react-hot-toast";

export default function Borrow({ auth }) {
  const [balances, setBalances] = useState(null);
  const [pools, setPools] = useState(null);
  const [selectedPool, setSelectedPool] = useState("pool1");
  const [collateralAmount, setCollateralAmount] = useState("");
  const [borrowAmount, setBorrowAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [borrowing, setBorrowing] = useState(false);

  const fetchData = async () => {
    try {
      const [balRes, poolRes] = await Promise.all([
        getBalances().catch(() => null),
        getPools().catch(() => null),
      ]);
      if (balRes) setBalances(balRes.data.balances);
      if (poolRes) setPools(poolRes.data.pools);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (auth.backendUser) fetchData();
    else setLoading(false);
  }, [auth.backendUser]);

  const handleBorrow = async () => {
    if (!collateralAmount || !borrowAmount) {
      toast.error("Enter collateral and borrow amounts");
      return;
    }
    setBorrowing(true);
    try {
      const { data } = await supplyAndBorrow(selectedPool, collateralAmount, borrowAmount);
      toast.success(data.message);
      setCollateralAmount("");
      setBorrowAmount("");
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || "Borrow failed");
    } finally {
      setBorrowing(false);
    }
  };

  const selectedPoolData = pools?.[selectedPool];

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Borrow</h1>

      {/* Pool Selection */}
      <Card title="Select Lending Pool">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {pools &&
            Object.entries(pools).map(([key, pool]) => (
              <button
                key={key}
                onClick={() => setSelectedPool(key)}
                className={`text-left p-4 rounded-lg border transition-all ${
                  selectedPool === key
                    ? "border-indigo-500 bg-indigo-500/10"
                    : "border-gray-700 bg-gray-800/50 hover:border-gray-600"
                }`}
              >
                <p className="font-medium text-white">{pool.poolName}</p>
                <div className="mt-2 space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Borrow APR</span>
                    <span className="text-red-400">{pool.borrowAPR}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Supply APR</span>
                    <span className="text-green-400">{pool.supplyAPR}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Available</span>
                    <span className="text-white">
                      ${Number(pool.availableLiquidity || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Collateral Factor</span>
                    <span className="text-white">{pool.collateralFactor}%</span>
                  </div>
                </div>
              </button>
            ))}
        </div>
      </Card>

      {/* Borrow Form */}
      <Card title={`Supply & Borrow from ${selectedPoolData?.poolName || selectedPool}`}>
        <div className="space-y-4">
          <div className="bg-gray-800/50 p-3 rounded-lg flex items-center justify-between">
            <span className="text-sm text-gray-400">BTCB Available</span>
            <span className="text-white font-medium">
              {balances?.BTCB ? Number(balances.BTCB).toFixed(6) : "0.000000"}
            </span>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">BTCB Collateral Amount</label>
            <div className="flex gap-3">
              <input
                type="number"
                value={collateralAmount}
                onChange={(e) => setCollateralAmount(e.target.value)}
                placeholder="0.001"
                step="0.000001"
                className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={() => setCollateralAmount(balances?.BTCB || "0")}
                className="px-3 py-2 text-sm bg-gray-700 hover:bg-gray-600 rounded-lg text-gray-300"
              >
                Max
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">USDT Borrow Amount</label>
            <input
              type="number"
              value={borrowAmount}
              onChange={(e) => setBorrowAmount(e.target.value)}
              placeholder="50.00"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {selectedPoolData && (
            <div className="bg-gray-800/30 p-3 rounded-lg space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-400">Borrow APR</span>
                <span className="text-red-400">{selectedPoolData.borrowAPR}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Available Liquidity</span>
                <span className="text-white">
                  ${Number(selectedPoolData.availableLiquidity || 0).toLocaleString()} USDT
                </span>
              </div>
            </div>
          )}

          <button
            onClick={handleBorrow}
            disabled={borrowing || !auth.backendUser?.sessionKeyActive}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors"
          >
            {borrowing ? "Processing..." : "Supply BTCB & Borrow USDT"}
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
