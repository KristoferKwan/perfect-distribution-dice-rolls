"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";

function StatsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [showExpectedOverlay, setShowExpectedOverlay] = useState(false);

  // Get params directly
  const generatedRollsParam = searchParams.get("generatedRolls");
  const actualRollsParam = searchParams.get("actualRolls");
  const rollsParam = searchParams.get("rolls"); // Backwards compatibility
  const numDiceParam = searchParams.get("numDice");
  const gameParam = searchParams.get("game");
  const diceTypeParam = searchParams.get("diceType");

  const numDice = numDiceParam ? parseInt(numDiceParam) : 2;
  const game = gameParam || "catan";
  const diceType = diceTypeParam ? parseInt(diceTypeParam) : 6;

  // Helper function to calculate stats from rolls
  const calculateStats = (rolls: number[][]) => {
    if (rolls.length === 0) return null;

    // Calculate statistics
    const sumDistribution: { [sum: number]: number } = {};
    let totalSum = 0;

    rolls.forEach((roll) => {
      const sum = roll.reduce((a, b) => a + b, 0);
      sumDistribution[sum] = (sumDistribution[sum] || 0) + 1;
      totalSum += sum;
    });

    const totalRolls = rolls.length;
    const averageSum = totalSum / totalRolls;

    // Find most and least common sums
    let mostCommonSum = 0;
    let mostCommonCount = 0;
    let leastCommonSum = Infinity;
    let leastCommonCount = Infinity;

    Object.entries(sumDistribution).forEach(([sum, count]) => {
      const sumNum = parseInt(sum);
      if (count > mostCommonCount) {
        mostCommonCount = count;
        mostCommonSum = sumNum;
      }
      if (count < leastCommonCount) {
        leastCommonCount = count;
        leastCommonSum = sumNum;
      }
    });

    return {
      totalRolls,
      sumDistribution,
      mostCommonSum,
      leastCommonSum,
      averageSum,
      allRolls: rolls,
    };
  };

  // Parse rolls from params
  const generatedRolls = useMemo(() => {
    const param = generatedRollsParam || rollsParam; // Fallback for backwards compatibility
    if (!param) return [];
    return param.split(",").map((roll) => roll.split(":").map(Number));
  }, [generatedRollsParam, rollsParam]);

  const actualRolls = useMemo(() => {
    if (!actualRollsParam) return [];
    return actualRollsParam
      .split(",")
      .map((roll) => roll.split(":").map(Number));
  }, [actualRollsParam]);

  // Calculate stats for both sets
  const actualRollStats = useMemo(
    () => calculateStats(actualRolls),
    [actualRolls]
  );

  const generatedRollStats = useMemo(
    () => calculateStats(generatedRolls),
    [generatedRolls]
  );

  // Determine default tab based on available data
  const defaultTab: "actual" | "generated" =
    actualRolls.length > 0 ? "actual" : "generated";

  const [activeTab, setActiveTab] = useState<"actual" | "generated">(
    defaultTab
  );

  // Use actual stats as default, fallback to generated for backwards compatibility
  const currentRollStats =
    activeTab === "actual" && actualRollStats
      ? actualRollStats
      : generatedRollStats;

  // Redirect if no valid params
  useEffect(() => {
    if ((!generatedRollsParam && !rollsParam) || !numDiceParam) {
      router.push("/");
    }
  }, [generatedRollsParam, rollsParam, numDiceParam, router]);

  // Calculate expected distribution for comparison
  const expectedDistribution = useMemo(() => {
    const frequencies: { [sum: number]: number } = {};
    const minSum = numDice;
    const maxSum = numDice * diceType;

    const calculateFrequencies = (
      remainingDice: number,
      currentSum: number
    ): void => {
      if (remainingDice === 0) {
        frequencies[currentSum] = (frequencies[currentSum] || 0) + 1;
        return;
      }
      for (let i = 1; i <= diceType; i++) {
        calculateFrequencies(remainingDice - 1, currentSum + i);
      }
    };
    calculateFrequencies(numDice, 0);

    const totalOutcomes = Math.pow(diceType, numDice);
    const probabilities: { [sum: number]: number } = {};

    for (let sum = minSum; sum <= maxSum; sum++) {
      probabilities[sum] = (frequencies[sum] || 0) / totalOutcomes;
    }

    return probabilities;
  }, [numDice, diceType]);

  if (!currentRollStats) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-lg">Loading statistics...</div>
      </div>
    );
  }

  const minSum = numDice;
  const maxSum = numDice * diceType;
  const sums = Array.from(
    { length: maxSum - minSum + 1 },
    (_, i) => minSum + i
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl p-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            {game.charAt(0).toUpperCase() + game.slice(1)} - Game Statistics
          </h1>
          <button
            onClick={() => router.push("/")}
            className="px-4 py-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
          >
            New Game
          </button>
        </div>

        {/* Tabs */}
        {(actualRolls.length > 0 || generatedRolls.length > 0) && (
          <div className="flex gap-2 mb-6 border-b border-gray-200">
            {actualRolls.length > 0 && (
              <button
                onClick={() => setActiveTab("actual")}
                className={`px-4 py-2 font-medium transition-colors ${
                  activeTab === "actual"
                    ? "text-indigo-600 border-b-2 border-indigo-600"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Actual Game ({actualRolls.length} rolls)
              </button>
            )}
            {generatedRolls.length > 0 && (
              <button
                onClick={() => setActiveTab("generated")}
                className={`px-4 py-2 font-medium transition-colors ${
                  activeTab === "generated"
                    ? "text-indigo-600 border-b-2 border-indigo-600"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Generated Rolls ({generatedRolls.length} rolls)
              </button>
            )}
          </div>
        )}

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-indigo-50 rounded-lg p-4">
            <p className="text-sm text-indigo-600 font-medium mb-1">
              Total Rolls
            </p>
            <p className="text-2xl font-bold text-indigo-800">
              {currentRollStats.totalRolls}
            </p>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <p className="text-sm text-green-600 font-medium mb-1">
              Average Sum
            </p>
            <p className="text-2xl font-bold text-green-800">
              {currentRollStats.averageSum.toFixed(2)}
            </p>
          </div>
          <div className="bg-purple-50 rounded-lg p-4">
            <p className="text-sm text-purple-600 font-medium mb-1">
              Most Common
            </p>
            <p className="text-2xl font-bold text-purple-800">
              {currentRollStats.mostCommonSum}
            </p>
          </div>
          <div className="bg-orange-50 rounded-lg p-4">
            <p className="text-sm text-orange-600 font-medium mb-1">
              Least Common
            </p>
            <p className="text-2xl font-bold text-orange-800">
              {currentRollStats.leastCommonSum}
            </p>
          </div>
        </div>

        {/* Distribution Chart */}
        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-800 mb-4">
            Sum Distribution
          </h2>
          <div className="space-y-2">
            {sums.map((sum) => {
              const actualCount = currentRollStats.sumDistribution[sum] || 0;
              const actualPercentage =
                (actualCount / currentRollStats.totalRolls) * 100;
              const expectedPercentage = (expectedDistribution[sum] || 0) * 100;

              return (
                <div key={sum} className="flex items-center gap-4">
                  <div className="w-12 text-sm font-medium text-gray-700">
                    {sum}
                  </div>
                  <div className="flex-1 relative h-8 overflow-hidden rounded">
                    {/* Actual distribution (background) */}
                    <div
                      className="absolute bg-indigo-500 rounded h-full transition-all animate-slide-in-left"
                      style={{
                        width: `${actualPercentage}%`,
                        animationDelay: `${sum * 50}ms`,
                        animationFillMode: "both",
                      }}
                      title={`${actualCount} rolls (${actualPercentage.toFixed(
                        1
                      )}%)`}
                    />
                    {/* Expected distribution on top with lighter opacity - toggleable */}
                    {showExpectedOverlay && (
                      <div
                        className="absolute bg-indigo-200 rounded h-full transition-all opacity-80 animate-slide-in-left"
                        style={{
                          width: `${expectedPercentage}%`,
                          animationDelay: `${sum * 50 + 100}ms`,
                          animationFillMode: "both",
                        }}
                        title={`Expected: ${expectedPercentage.toFixed(1)}%`}
                      />
                    )}
                  </div>
                  <div className="text-sm text-gray-600 text-right">
                    {actualCount} ({actualPercentage.toFixed(1)}%)
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex gap-4 items-center text-sm text-gray-500">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-indigo-500 rounded"></div>
              <span>Actual</span>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showExpectedOverlay}
                onChange={(e) => setShowExpectedOverlay(e.target.checked)}
                className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
              />
              <div className="w-4 h-4 bg-indigo-200 rounded opacity-100"></div>
              <span>Expected (click to toggle)</span>
            </label>
          </div>
        </div>

        {/* Detailed breakdown */}
        <div className="border-t pt-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">Roll History</h2>
          <div className="max-h-64 overflow-y-auto">
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {currentRollStats.allRolls.map((roll, index) => {
                const sum = roll.reduce((a, b) => a + b, 0);
                return (
                  <div
                    key={index}
                    className="bg-gray-50 rounded p-2 text-center text-sm"
                  >
                    <div className="font-medium">{roll.join(", ")}</div>
                    <div className="text-gray-500">= {sum}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StatsPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-lg">Loading...</div>
      </div>
    }>
      <StatsContent />
    </Suspense>
  );
}
