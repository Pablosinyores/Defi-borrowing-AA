import { useState, useEffect } from "react";
import {
  getPositions,
  getTransactions,
  repayLoan,
  switchPosition,
} from "../services/api";
import Card from "../components/Card";
import { BSC_TESTNET } from "../config/constants";
import toast from "react-hot-toast";

export default function Positions({ auth }) {
  const [positions, setPositions] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [repayAmount, setRepayAmount] = useState("");
  const [repayPool, setRepayPool] = useState("");
  const [repaying, setRepaying] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [txPage, setTxPage] = useState(1);
  const [txPagination, setTxPagination] = useState(null);

  const fetchData = async () => {
    try {
      const [posRes, txRes] = await Promise.all([
        getPositions().catch(() => null),
        getTransactions(txPage).catch(() => null),
      ]);
      if (posRes) setPositions(posRes.data);
      if (txRes) {
        setTransactions(txRes.data.transactions);
        setTxPagination(txRes.data.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (auth.backendUser) fetchData();
    else setLoading(false);
  }, [auth.backendUser, txPage]);

  const handleRepay = async (poolKey) => {
    if (!repayAmount || parseFloat(repayAmount) <= 0) {
      toast.error("Enter a valid repay amount");
      return;
    }
    setRepaying(true);
    try {
      const { data } = await repayLoan(poolKey, repayAmount);
      toast.success(data.message);
      setRepayAmount("");
      setRepayPool("");
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || "Repay failed");
    } finally {
      setRepaying(false);
    }
  };

  const handleSwitch = async (sourcePool) => {
    const destPool = sourcePool === "pool1" ? "pool2" : "pool1";
    const pos = positions?.onChain?.[sourcePool];
    if (!pos?.hasPosition) {
      toast.error("No active position to switch");
      return;
    }
    setSwitching(true);
    try {
      const { data } = await switchPosition(
        sourcePool,
        destPool,
        pos.borrowedAmount,
        pos.collateralSupplied
      );
      toast.success(data.message);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || "Position switch failed");
    } finally {
      setSwitching(false);
    }
  };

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
        <h1 className="text-2xl font-bold text-white">Position Management</h1>
        <button
          onClick={fetchData}
          className="px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 rounded-lg text-gray-300"
        >
          Refresh
        </button>
      </div>

      {/* Active Positions */}
      <Card title="Active Positions">
        <div className="space-y-4">
          {positions?.onChain &&
            Object.entries(positions.onChain).map(([key, pos]) => {
              if (!pos?.hasPosition) return null;
              return (
                <div key={key} className="border border-gray-700 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium text-white">{pos.poolName}</h3>
                    <span className="text-xs px-2 py-0.5 bg-green-500/20 text-green-400 rounded">
                      Active
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-gray-800/50 p-3 rounded-lg">
                      <p className="text-gray-400">Collateral (BTCB)</p>
                      <p className="text-white font-medium">
                        {Number(pos.collateralSupplied).toFixed(6)}
                      </p>
                    </div>
                    <div className="bg-gray-800/50 p-3 rounded-lg">
                      <p className="text-gray-400">Borrowed (USDT)</p>
                      <p className="text-red-400 font-medium">
                        {Number(pos.borrowedAmount).toFixed(2)}
                      </p>
                    </div>
                  </div>

                  {/* Repay */}
                  <div className="flex gap-2">
                    {repayPool === key ? (
                      <>
                        <input
                          type="number"
                          value={repayAmount}
                          onChange={(e) => setRepayAmount(e.target.value)}
                          placeholder="Amount to repay"
                          className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          onClick={() => handleRepay(key)}
                          disabled={repaying}
                          className="px-4 py-2 text-sm bg-green-600 hover:bg-green-500 disabled:opacity-50 rounded-lg text-white"
                        >
                          {repaying ? "..." : "Confirm"}
                        </button>
                        <button
                          onClick={() => setRepayPool("")}
                          className="px-3 py-2 text-sm bg-gray-700 rounded-lg text-gray-300"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => setRepayPool(key)}
                          className="flex-1 py-2 text-sm bg-green-600/20 hover:bg-green-600/30 border border-green-600/30 rounded-lg text-green-400"
                        >
                          Repay Loan
                        </button>
                        <button
                          onClick={() => handleSwitch(key)}
                          disabled={switching}
                          className="flex-1 py-2 text-sm bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-600/30 rounded-lg text-indigo-400 disabled:opacity-50"
                        >
                          {switching ? "Switching..." : `Switch to ${key === "pool1" ? "Pool 2" : "Pool 1"}`}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          {(!positions?.onChain?.pool1?.hasPosition && !positions?.onChain?.pool2?.hasPosition) && (
            <p className="text-gray-500 text-sm text-center py-4">
              No active positions. Go to Borrow to create one.
            </p>
          )}
        </div>
      </Card>

      {/* Transaction History */}
      <Card title="Transaction History">
        <div className="space-y-2">
          {transactions.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-400 border-b border-gray-800">
                      <th className="text-left py-2 pr-4">Type</th>
                      <th className="text-left py-2 pr-4">Details</th>
                      <th className="text-left py-2 pr-4">Status</th>
                      <th className="text-left py-2 pr-4">TX</th>
                      <th className="text-left py-2">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => (
                      <tr key={tx._id} className="border-b border-gray-800/50">
                        <td className="py-2 pr-4">
                          <span className="px-2 py-0.5 text-xs rounded bg-gray-800 text-gray-300 capitalize">
                            {tx.type}
                          </span>
                        </td>
                        <td className="py-2 pr-4 text-gray-300 max-w-xs truncate">
                          {tx.details?.description || "-"}
                        </td>
                        <td className="py-2 pr-4">
                          <span
                            className={`text-xs ${
                              tx.status === "confirmed"
                                ? "text-green-400"
                                : tx.status === "failed"
                                  ? "text-red-400"
                                  : "text-yellow-400"
                            }`}
                          >
                            {tx.status}
                          </span>
                        </td>
                        <td className="py-2 pr-4">
                          <a
                            href={`${BSC_TESTNET.explorer}/tx/${tx.txHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-indigo-400 hover:text-indigo-300 text-xs font-mono"
                          >
                            {tx.txHash?.slice(0, 10)}...
                          </a>
                        </td>
                        <td className="py-2 text-gray-500 text-xs">
                          {new Date(tx.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {txPagination && txPagination.pages > 1 && (
                <div className="flex justify-center gap-2 pt-3">
                  <button
                    onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                    disabled={txPage === 1}
                    className="px-3 py-1 text-sm bg-gray-800 rounded text-gray-300 disabled:opacity-50"
                  >
                    Prev
                  </button>
                  <span className="px-3 py-1 text-sm text-gray-400">
                    {txPage} / {txPagination.pages}
                  </span>
                  <button
                    onClick={() => setTxPage((p) => Math.min(txPagination.pages, p + 1))}
                    disabled={txPage === txPagination.pages}
                    className="px-3 py-1 text-sm bg-gray-800 rounded text-gray-300 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="text-gray-500 text-sm text-center py-4">No transactions yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
