"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";

function DiceContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [rolls, setRolls] = useState<number[][]>([]);
  const [numDice, setNumDice] = useState(2);
  const [game, setGame] = useState("catan");
  const [diceType, setDiceType] = useState(6);
  const [currentRollIndex, setCurrentRollIndex] = useState(0);
  const [diceState, setDiceState] = useState<number[]>([]);
  const [isRolling, setIsRolling] = useState(false);
  const [rollsUsed, setRollsUsed] = useState(0);
  const [actualRollsPlayed, setActualRollsPlayed] = useState<number[][]>([]);

  const [currentValues, setCurrentValues] = useState<number[]>([]);
  const [lastSum, setLastSum] = useState<number>(0);
  const [showRollHistory, setShowRollHistory] = useState(false);

  // Generate storage key for this game session
  const getStorageKey = useCallback(
    (gameName: string, diceCount: number, diceTypeVal: number) => {
      return `dice-game-${gameName}-${diceCount}-${diceTypeVal}`;
    },
    []
  );

  // Load game state from localStorage
  const loadGameState = useCallback(
    (gameName: string, diceCount: number, diceTypeVal: number) => {
      try {
        const storageKey = getStorageKey(gameName, diceCount, diceTypeVal);
        const savedState = localStorage.getItem(storageKey);
        if (savedState) {
          const parsed = JSON.parse(savedState);
          return {
            actualRollsPlayed: parsed.actualRollsPlayed || [],
            currentRollIndex: parsed.currentRollIndex || 0,
            rollsUsed: parsed.rollsUsed || 0,
          };
        }
      } catch (error) {
        console.error("Failed to load game state:", error);
      }
      return null;
    },
    [getStorageKey]
  );

  // Save game state to localStorage
  const saveGameState = useCallback(() => {
    try {
      const storageKey = getStorageKey(game, numDice, diceType);
      const state = {
        actualRollsPlayed,
        currentRollIndex,
        rollsUsed,
      };
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      console.error("Failed to save game state:", error);
    }
  }, [
    actualRollsPlayed,
    currentRollIndex,
    rollsUsed,
    getStorageKey,
    game,
    numDice,
    diceType,
  ]);

  useEffect(() => {
    const rollsParam = searchParams.get("rolls");
    const numDiceParam = searchParams.get("numDice");
    const gameParam = searchParams.get("game");
    const diceTypeParam = searchParams.get("diceType");

    if (!rollsParam || !numDiceParam) {
      router.push("/");
      return;
    }

    // Parse rolls: each roll is stored as "die1:die2:die3"
    const parsedRolls = rollsParam
      .split(",")
      .map((roll) => roll.split(":").map(Number));
    setRolls(parsedRolls);
    const parsedNumDice = parseInt(numDiceParam);
    const parsedGame = gameParam || "catan";
    const parsedDiceType = diceTypeParam ? parseInt(diceTypeParam) : 6;

    setNumDice(parsedNumDice);
    setGame(parsedGame);
    setDiceType(parsedDiceType);

    // Try to load saved game state
    const savedState = loadGameState(parsedGame, parsedNumDice, parsedDiceType);
    if (savedState && savedState.actualRollsPlayed.length > 0) {
      setActualRollsPlayed(savedState.actualRollsPlayed);
      setCurrentRollIndex(savedState.currentRollIndex);
      setRollsUsed(savedState.rollsUsed);
      // Set dice state to last roll if available
      if (savedState.actualRollsPlayed.length > 0) {
        setDiceState(
          savedState.actualRollsPlayed[savedState.actualRollsPlayed.length - 1]
        );
      }
    } else {
      // Initialize dice state with first roll
      setDiceState(new Array(parsedNumDice).fill(0));
    }
  }, [searchParams, router, loadGameState]);

  // Save game state whenever it changes
  useEffect(() => {
    if (rolls.length > 0) {
      saveGameState();
    }
  }, [
    actualRollsPlayed,
    currentRollIndex,
    rollsUsed,
    rolls.length,
    saveGameState,
  ]);

  const generateRandomRoll = useCallback(() => {
    // Generate a roll by rolling each die independently
    // This ensures correct probability distribution (not generating sum directly)
    const values = [];
    for (let i = 0; i < numDice; i++) {
      // Roll each die independently from 1 to diceType
      const dieValue = Math.floor(Math.random() * diceType) + 1;
      values.push(dieValue);
    }
    // Return individual die values (sum is calculated when displaying)
    return values;
  }, [numDice, diceType]);

  const rollDice = useCallback(() => {
    if (isRolling) return;

    setIsRolling(true);

    // Animate rolling
    let animationCount = 0;
    const maxAnimations = 15;

    const animationInterval = setInterval(() => {
      animationCount++;
      const randomValues = generateRandomRoll();
      const sum = randomValues.reduce((a, b) => a + b, 0);
      setCurrentValues(randomValues);
      setLastSum(sum);

      if (animationCount >= maxAnimations) {
        clearInterval(animationInterval);

        // Use predefined roll or generate new one
        let finalValues: number[];
        if (currentRollIndex < rolls.length) {
          finalValues = rolls[currentRollIndex];
          setCurrentRollIndex((prev) => prev + 1);
          setRollsUsed((prev) => prev + 1);
        } else {
          setRollsUsed((prev) => prev + 1);
          // Generate new random roll when we exceed the list
          finalValues = generateRandomRoll();
        }

        const finalSum = finalValues.reduce((a, b) => a + b, 0);

        // Track the actual roll that was played
        setActualRollsPlayed((prev) => [...prev, finalValues]);

        setDiceState(finalValues);
        setCurrentValues(finalValues);
        setLastSum(finalSum);
        setIsRolling(false);
      }
    }, 50);
  }, [isRolling, currentRollIndex, rolls, generateRandomRoll]);

  const finishGame = () => {
    // Pass both generated rolls and actual rolls played
    const generatedRolls = rolls;
    const actualRolls = actualRollsPlayed;

    // Build query params for stats page
    const params = new URLSearchParams({
      generatedRolls: generatedRolls.map((roll) => roll.join(":")).join(","),
      actualRolls:
        actualRolls.length > 0
          ? actualRolls.map((roll) => roll.join(":")).join(",")
          : "",
      numDice: numDice.toString(),
      game: game,
      diceType: diceType.toString(),
    });

    router.push(`/stats?${params.toString()}`);
  };

  const resetGame = () => {
    if (
      window.confirm(
        "Are you sure you want to start a new game? Your current game progress will be lost."
      )
    ) {
      // Clear saved game state
      try {
        const storageKey = getStorageKey(game, numDice, diceType);
        localStorage.removeItem(storageKey);
      } catch (error) {
        console.error("Failed to clear game state:", error);
      }
      router.push("/");
    }
  };

  // Render dice face based on value
  const renderDiceFace = (value: number) => {
    // For values > 6 or diceType > 6, show the number instead of dots
    if (value > 6 || diceType > 6) {
      return (
        <div className="flex justify-center items-center h-full">
          <span className="text-3xl font-bold text-black">{value}</span>
        </div>
      );
    }

    const dotPatterns: { [key: number]: React.ReactNode } = {
      1: (
        <div className="flex justify-center items-center h-full">
          <div className="w-4 h-4 rounded-full bg-black"></div>
        </div>
      ),
      2: (
        <div className="flex justify-between h-full p-2">
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black self-end"></div>
        </div>
      ),
      3: (
        <div className="flex justify-between h-full p-2">
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black self-center"></div>
          <div className="w-3 h-3 rounded-full bg-black self-end"></div>
        </div>
      ),
      4: (
        <div className="grid grid-cols-2 gap-8 p-4 h-full place-items-center place-content-center">
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black"></div>
        </div>
      ),
      5: (
        <div className="flex flex-col justify-between h-full p-2">
          <div className="flex justify-between">
            <div className="w-3 h-3 rounded-full bg-black"></div>
            <div className="w-3 h-3 rounded-full bg-black"></div>
          </div>
          <div className="flex justify-center">
            <div className="w-3 h-3 rounded-full bg-black"></div>
          </div>
          <div className="flex justify-between">
            <div className="w-3 h-3 rounded-full bg-black"></div>
            <div className="w-3 h-3 rounded-full bg-black"></div>
          </div>
        </div>
      ),
      6: (
        <div className="grid grid-cols-2 gap-3 p-2 h-full place-items-center place-content-center">
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black"></div>
          <div className="w-3 h-3 rounded-full bg-black"></div>
        </div>
      ),
    };

    return dotPatterns[value] || null;
  };

  const displayValues =
    isRolling && currentValues.length > 0 ? currentValues : diceState;
  const displaySum = isRolling
    ? lastSum
    : diceState.length > 0
    ? diceState.reduce((a, b) => a + b, 0)
    : 0;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl p-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            {game.charAt(0).toUpperCase() + game.slice(1)} Dice Game
          </h1>
          <div className="flex gap-3">
            <button
              onClick={finishGame}
              className="px-4 py-2 text-sm font-medium bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              Finish Game
            </button>
            <button
              onClick={resetGame}
              className="px-4 py-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
            >
              New Game
            </button>
          </div>
        </div>

        <div className="text-center mb-4">
          <h3 className="text-prose font-bold text-gray-600">
            Roll {actualRollsPlayed.length} (out of {rolls.length} predefined
            rolls)
          </h3>
          <p className="text-sm text-gray-600">
            Once all predefined rolls are used, the dice will roll randomly.
          </p>
        </div>

        <div className="flex justify-center items-center gap-6 mb-8">
          {displayValues.map((value, index) => (
            <div
              key={index}
              className={`
                w-24 h-24 rounded-xl bg-white border-2 border-gray-300
                shadow-lg cursor-pointer transition-all duration-200
                flex items-center justify-center
                ${
                  isRolling
                    ? "animate-pulse"
                    : "hover:scale-110 hover:shadow-xl"
                }
              `}
              onClick={rollDice}
            >
              {value > 0 && (
                <div className="w-full h-full">{renderDiceFace(value)}</div>
              )}
            </div>
          ))}
        </div>

        <div className="text-center mb-8">
          <div className="inline-block bg-indigo-100 rounded-lg px-6 py-3">
            <p className="text-sm text-indigo-600 font-medium mb-1">Total</p>
            <p className="text-3xl font-bold text-indigo-800">{displaySum}</p>
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={rollDice}
            disabled={isRolling}
            className={`
              px-8 py-4 rounded-lg font-medium text-lg transition-all
              ${
                isRolling
                  ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                  : "bg-indigo-600 text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              }
            `}
          >
            {isRolling ? "Rolling..." : "Roll Dice"}
          </button>

          <p className="mt-4 text-sm text-gray-500">
            Click on the dice or button to roll
          </p>
        </div>

        {/* Roll History */}
        {actualRollsPlayed.length > 0 && (
          <div className="border-t pt-6 mt-8">
            <button
              onClick={() => setShowRollHistory(!showRollHistory)}
              className="flex items-center justify-between w-full mb-4 hover:text-indigo-600 transition-colors"
            >
              <h2 className="text-xl font-bold text-gray-800">
                Roll History ({actualRollsPlayed.length} rolls)
              </h2>
              <span className="text-sm text-gray-500">
                {showRollHistory ? "▼" : "▶"}
              </span>
            </button>
            {showRollHistory && (
              <div className="max-h-64 overflow-y-auto">
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {actualRollsPlayed.map((roll, index) => {
                    const sum = roll.reduce((a, b) => a + b, 0);
                    return (
                      <div
                        key={index}
                        className="bg-gray-50 rounded p-2 text-center text-sm hover:bg-gray-100 transition-colors"
                      >
                        <div className="font-medium">{roll.join(", ")}</div>
                        <div className="text-gray-500">= {sum}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function DicePage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-lg">Loading...</div>
      </div>
    }>
      <DiceContent />
    </Suspense>
  );
}
