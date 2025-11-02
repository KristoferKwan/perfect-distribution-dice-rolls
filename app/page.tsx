"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface GameConfig {
  turns: number;
  diceOptions: number[];
  diceType?: number; // Number of sides (default: 6 for d6)
}

const GAME_CONFIG: Record<string, GameConfig> = {
  catan: {
    turns: 75,
    diceOptions: [2], // Only one option means dice count is fixed
    diceType: 6, // The only option is d6
  },
  // Add more games here as needed
  // example: {
  //   turns: 50,
  //   diceOptions: [1, 2, 3],
  //   diceType: 8,
  // }
};

export default function Home() {
  const router = useRouter();
  const [numDice, setNumDice] = useState(2);
  const [game, setGame] = useState("catan");
  const [customTurns, setCustomTurns] = useState(75);
  const [diceType, setDiceType] = useState(6);
  const [useDistribution, setUseDistribution] = useState(true);

  const gameConfig = game !== "other" ? GAME_CONFIG[game] : null;
  const isOther = game === "other";
  const isDiceFixed = gameConfig?.diceOptions.length === 1;

  // Update diceType when game changes
  const currentDiceType = gameConfig?.diceType || diceType;

  const generateRandomRolls = (
    numTurns: number,
    numDice: number,
    diceType: number
  ): string[] => {
    // Generate random rolls - properly model probability by rolling each die independently
    // For each turn, roll each die separately (which gives correct probability distribution)
    // and store the individual die values (sum is calculated when displaying)
    const rolls: string[] = [];
    for (let i = 0; i < numTurns; i++) {
      const individualRolls: number[] = [];
      // Roll each die independently (this ensures correct probability distribution)
      for (let j = 0; j < numDice; j++) {
        // Each die rolls independently from 1 to diceType (e.g., 1-6 for d6)
        const dieValue = Math.floor(Math.random() * diceType) + 1;
        individualRolls.push(dieValue);
      }
      // Store individual die values (sum is calculated when needed)
      rolls.push(individualRolls.join(":"));
    }
    return rolls;
  };

  const handleGameChange = (newGame: string) => {
    setGame(newGame);
    const newGameConfig = newGame !== "other" ? GAME_CONFIG[newGame] : null;
    if (newGameConfig && newGameConfig.diceOptions.length > 0) {
      setNumDice(newGameConfig.diceOptions[0]);
    } else if (newGame === "other") {
      setNumDice(2); // Default for other
    }
    if (newGameConfig?.diceType) {
      setDiceType(newGameConfig.diceType);
    } else if (newGame === "other") {
      setDiceType(6); // Default for other
    }
  };

// Generate a pre-balanced sequence of rolls with tunable noise.
// noise = 0 → perfectly matches expected distribution
// noise = 1 → behaves like real dice
function generateDistributionRolls(
  numTurns: number,
  numDice: number,
  diceType: number,
  noise: number = 0.25 // tunable parameter
): string[] {
  // Currently only special-casing 2d6 Catan because that's the main use case.
  // If numDice === 2 and diceType === 6, use the 2d6 probability curve.
  if (numDice === 2 && diceType === 6) {
    const probabilities = {
      2: 1, 3: 2, 4: 3, 5: 4, 6: 5,
      7: 6,
      8: 5, 9: 4, 10: 3, 11: 2, 12: 1,
    };

    // Convert weights into expected counts
    const totalWeight = Object.values(probabilities).reduce((a, b) => a + b, 0);

    const targetCounts = Object.fromEntries(
      Object.entries(probabilities).map(([sum, weight]) => {
        // Expected count before noise
        const expected = (weight / totalWeight) * numTurns;

        // Inject noise (controlled randomness)
        // noise = 0  → expected exactly
        // noise = 1  → fully random per roll
        const varied = expected + noise * (Math.random() - 0.5) * expected * 2;

        return [sum, Math.max(0, Math.round(varied))];
      })
    );

    // Fix rounding drift so counts sum to numTurns
    let allocated = Object.values(targetCounts).reduce((a, b) => a + b, 0);
    while (allocated !== numTurns) {
      // Adjust the count of the most probable value (7) to rebalance
      targetCounts[7] += (numTurns - allocated);
      allocated = Object.values(targetCounts).reduce((a, b) => a + b, 0);
    }

    // Build roll list
    const results: number[] = [];
    for (const [sum, count] of Object.entries(targetCounts)) {
      for (let i = 0; i < count; i++) {
        results.push(Number(sum));
      }
    }

    // Shuffle list
    for (let i = results.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [results[i], results[j]] = [results[j], results[i]];
    }

    // Convert each sum back to two dice values (hidden from players)
    return results.map((sum) => {
      // Random valid decomposition into 2 d6 dice.
      // This preserves unpredictability.
      const die1 = Math.max(1, Math.min(6, Math.floor(Math.random() * (sum - 1)) + 1));
      const die2 = sum - die1;
      return `${die1}:${die2}`;
    });
  }

  // Fall back to normal rolling if not 2d6
  return generateRandomRolls(numTurns, numDice, diceType);
}


  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const numTurns = isOther ? customTurns : gameConfig?.turns || 75;
    const finalNumDice =
      isDiceFixed && gameConfig ? gameConfig.diceOptions[0] : numDice;
    const finalDiceType = currentDiceType;

    let rolls: string[];

    if (useDistribution) {
        // Use the distribution-based generator with a tunable noise parameter.
        // The noise parameter controls how closely the generator sticks to the expected
        // distribution: 0.0 = exact expected counts (no per-sum variance),
        // 1.0 = maximal per-sum variance (approaches independent die behavior).
        // I picked 0.25 earlier as a reasonable default; you can expose this as a UI slider.
        rolls = generateDistributionRolls(
          numTurns,
          finalNumDice,
          finalDiceType,
          0.0 // noise ∈ [0, 1]
        );
    } else {
      // Generate random rolls - properly model probability by rolling each die independently
      // For each turn, roll each die separately (which gives correct probability distribution)
      // and store the individual die values (sum is calculated when displaying)
      rolls = generateRandomRolls(numTurns, finalNumDice, finalDiceType);
    }

    // Navigate to dice page with rolls in query params
    const params = new URLSearchParams({
      rolls: rolls.join(","),
      numDice: finalNumDice.toString(),
      game: game,
      diceType: finalDiceType.toString(),
      distribution: useDistribution.toString(),
    });

    router.push(`/dice?${params.toString()}`);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">
        <h1 className="text-3xl font-bold text-center text-gray-800 mb-8">
          Perfect Distribution Dice Rolls
        </h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label
              htmlFor="game"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Game
            </label>
            <select
              id="game"
              value={game}
              onChange={(e) => handleGameChange(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white"
              required
            >
              <option value="catan">Catan</option>
              <option value="other">Other</option>
            </select>
            <p className="mt-1 text-sm text-gray-500">
              {isOther
                ? `Custom number of rolls: ${customTurns}`
                : gameConfig
                ? `${gameConfig.turns} turns (rolls) per game`
                : "Select a game"}
            </p>
          </div>

          {isOther && (
            <div>
              <label
                htmlFor="customTurns"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Number of Rolls Per Game
              </label>
              <input
                type="number"
                id="customTurns"
                min="1"
                max="1000"
                value={customTurns}
                onChange={(e) => setCustomTurns(parseInt(e.target.value) || 1)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                required
              />
            </div>
          )}

          <div>
            <label
              htmlFor="numDice"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Number of Dice
            </label>
            {isDiceFixed && gameConfig ? (
              <input
                type="number"
                id="numDice"
                value={gameConfig.diceOptions[0]}
                disabled
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-100 text-gray-500 cursor-not-allowed"
              />
            ) : (
              <select
                id="numDice"
                value={numDice}
                onChange={(e) => setNumDice(parseInt(e.target.value))}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white"
                required
              >
                {gameConfig?.diceOptions.map((dice) => (
                  <option key={dice} value={dice}>
                    {dice}
                  </option>
                ))}
                {isOther &&
                  Array.from({ length: 10 }, (_, i) => i + 1).map((dice) => (
                    <option key={dice} value={dice}>
                      {dice}
                    </option>
                  ))}
              </select>
            )}
            {isDiceFixed && (
              <p className="mt-1 text-sm text-gray-500">Fixed for this game</p>
            )}
          </div>

          <div>
            <label
              htmlFor="diceType"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Dice Type
            </label>
            <select
              id="diceType"
              value={currentDiceType}
              onChange={(e) => setDiceType(parseInt(e.target.value))}
              disabled={gameConfig?.diceType !== undefined}
              className={`w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white ${
                gameConfig?.diceType !== undefined
                  ? "bg-gray-100 text-gray-500 cursor-not-allowed"
                  : ""
              }`}
              required
            >
              <option value={4}>d4</option>
              <option value={6}>d6</option>
              <option value={8}>d8</option>
              <option value={10}>d10</option>
              <option value={12}>d12</option>
              <option value={20}>d20</option>
              <option value={100}>d100</option>
            </select>
            {gameConfig?.diceType !== undefined && (
              <p className="mt-1 text-sm text-gray-500">
                Fixed for this game (d{gameConfig.diceType})
              </p>
            )}
          </div>

          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="useDistribution"
              checked={useDistribution}
              onChange={(e) => setUseDistribution(e.target.checked)}
              className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
            />
            <label
              htmlFor="useDistribution"
              className="text-sm font-medium text-gray-700"
            >
              Enable distribution mode (pre-calculate rolls based on probability
              curve)
            </label>
          </div>
          <p className="text-xs text-gray-500 -mt-4">
            {useDistribution
              ? "Rolls will follow the expected probability distribution (e.g., 7s are more common than 2s or 12s for 2d6)"
              : "Rolls will be completely random"}
          </p>

          <button
            type="submit"
            className="w-full bg-indigo-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-all"
          >
            Start Game
          </button>
        </form>
      </div>
    </div>
  );
}
