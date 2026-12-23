"use strict";

const pegNames = ["A", "B", "C"];

const pegElements = Object.fromEntries(
  pegNames.map((name) => [
    name,
    document.querySelector(`#peg-${name.toLowerCase()}`)
  ])
);
const nextLevelButton = document.querySelector("#next-level-button");
const summaryPuzzlesElement = document.querySelector("#summary-puzzles");
const summaryDifficultiesElement =
  document.querySelector("#summary-difficulties");
const summaryTotalMovesElement =
  document.querySelector("#summary-total-moves");
const summaryHintsElement = document.querySelector("#summary-hints");
const difficultySelect = document.querySelector("#difficulty");
const startButton = document.querySelector("#start-button");
const moveCountElement = document.querySelector("#move-count");
const minimumMovesElement = document.querySelector("#minimum-moves");
const gameMessage = document.querySelector("#game-message");
const moveHistoryElement = document.querySelector("#move-history");
const undoButton = document.querySelector("#undo-button");
const hintButton = document.querySelector("#hint-button");
const restartButton = document.querySelector("#restart-button");
const timerElement = document.querySelector("#timer");
const timeoutModal = document.querySelector("#timeout-modal");
const summaryMovesElement = document.querySelector("#summary-moves");
const closeSummaryButton = document.querySelector("#close-summary-button");
const learningStatus = document.querySelector("#learning-status");
const learningStartButton = document.querySelector("#learning-start");
const learningPreviousButton = document.querySelector("#learning-previous");
const learningNextButton = document.querySelector("#learning-next");
const learningAutoplayButton = document.querySelector("#learning-autoplay");
const learningPauseButton = document.querySelector("#learning-pause");
const learningExitButton = document.querySelector("#learning-exit");

let numberOfDisks = Number(difficultySelect.value);
let pegs = {};
let moveCount = 0;
let moveHistory = [];
let undoHistory = [];
let selectedPeg = null;
let gameStarted = false;
let puzzleCompleted = false;
let remainingSeconds = 20 * 60;
let timerInterval = null;
let hintsUsed = 0;
let learningMoves = [];
let learningStepIndex = 0;
let learningIsActive = false;
let learningInterval = null;
let savedChallengeState = null;
let puzzlesCompleted = 0;
let totalMovesExecuted = 0;
const difficultiesCleared = new Set();

function updateTimerDisplay() {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  timerElement.textContent =
    `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  timerElement.classList.toggle(
    "timer-warning",
    remainingSeconds <= 5 * 60
  );

  timerElement.classList.toggle(
    "timer-critical",
    remainingSeconds <= 60
  );
}

function finishChallenge() {
    if (learningIsActive) {
  exitLearningMode();
}
  window.clearInterval(timerInterval);
  timerInterval = null;
  gameStarted = false;

  startButton.disabled = true;
  difficultySelect.disabled = true;
  undoButton.disabled = true;
  restartButton.disabled = true;

  summaryMovesElement.textContent = moveCount;
  summaryPuzzlesElement.textContent = puzzlesCompleted;

summaryDifficultiesElement.textContent =
  difficultiesCleared.size > 0
    ? [...difficultiesCleared]
        .sort()
        .map((level) => `${level} Disks`)
        .join(", ")
    : "None";

summaryTotalMovesElement.textContent = totalMovesExecuted;
summaryHintsElement.textContent = hintsUsed;
  timeoutModal.classList.remove("hidden");
  gameMessage.textContent = "The challenge has ended.";
}

function startChallenge() {
  if (timerInterval !== null || remainingSeconds <= 0) {
    return;
  }

  gameStarted = true;
  startButton.disabled = true;
  gameMessage.textContent = "Challenge started. Select a source peg.";

  timerInterval = window.setInterval(() => {
    remainingSeconds -= 1;
    updateTimerDisplay();

    if (remainingSeconds === 5 * 60) {
      gameMessage.textContent = "Warning: 5 minutes remaining!";
    } else if (remainingSeconds === 60) {
      gameMessage.textContent = "Final warning: 1 minute remaining!";
    }

    if (remainingSeconds <= 0) {
      finishChallenge();
    }
  }, 1000);
}

function resetPuzzle(started = false) {
  numberOfDisks = Number(difficultySelect.value);

  // Each array is a stack. The last item is the top disk.
  pegs = {
    A: Array.from(
      { length: numberOfDisks },
      (_, index) => numberOfDisks - index
    ),
    B: [],
    C: []
  };

  moveCount = 0;
  moveHistory = [];
  undoHistory = [];
  selectedPeg = null;
  gameStarted = started;
  puzzleCompleted = false;
  nextLevelButton.classList.add("hidden");

  updateStats();
  updateMoveHistory();
  renderBoard();
}

function updateStats() {
  moveCountElement.textContent = moveCount;
  minimumMovesElement.textContent = 2 ** numberOfDisks - 1;
}

function updateMoveHistory() {
  moveHistoryElement.innerHTML = "";

  if (moveHistory.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.textContent = "Your moves will appear here.";
    moveHistoryElement.appendChild(emptyItem);
    return;
  }

  moveHistory.forEach((move) => {
    const item = document.createElement("li");
    item.textContent = move;
    moveHistoryElement.appendChild(item);
  });
}

function renderBoard() {
  pegNames.forEach((pegName) => {
    const pegElement = pegElements[pegName];
    const stackElement = pegElement.querySelector(".disk-stack");

    pegElement.classList.toggle("selected", selectedPeg === pegName);
    stackElement.innerHTML = "";

    pegs[pegName].forEach((diskSize) => {
      const diskElement = document.createElement("div");
      diskElement.className = `disk disk-${diskSize}`;
      diskElement.dataset.size = diskSize;
      diskElement.setAttribute("aria-label", `Disk ${diskSize}`);
      stackElement.appendChild(diskElement);
    });
  });
}

function generateRecursiveSolution(diskCount, source, target, spare) {
  const moves = [];

  function solve(count, from, to, auxiliary) {
    if (count === 0) {
      return;
    }

    solve(count - 1, from, auxiliary, to);

    moves.push({
      disk: count,
      from: from,
      to: to
    });

    solve(count - 1, auxiliary, to, from);
  }

  solve(diskCount, source, target, spare);
  return moves;
}

function renderLearningStep() {
  const startPegs = {
    A: Array.from(
      { length: numberOfDisks },
      (_, index) => numberOfDisks - index
    ),
    B: [],
    C: []
  };

  pegs = startPegs;

  for (let index = 0; index < learningStepIndex; index += 1) {
    const move = learningMoves[index];
    pegs[move.from].pop();
    pegs[move.to].push(move.disk);
  }

  moveCount = learningStepIndex;
  moveHistory = learningMoves.slice(0, learningStepIndex).map(
    (move, index) =>
      `Step ${index + 1}: Disk ${move.disk} from Peg ${move.from} to Peg ${move.to}`
  );
  selectedPeg = null;

  updateStats();
  updateMoveHistory();
  renderBoard();

  if (learningStepIndex === 0) {
    learningStatus.textContent =
      `Starting position. The optimal solution needs ${learningMoves.length} moves.`;
  } else {
    const move = learningMoves[learningStepIndex - 1];
    learningStatus.textContent =
      `Step ${learningStepIndex} of ${learningMoves.length}: Move Disk ${move.disk} from Peg ${move.from} to Peg ${move.to}.`;
  }
}

function updateLearningButtons() {
  learningPreviousButton.disabled =
    !learningIsActive || learningStepIndex === 0;

  learningNextButton.disabled =
    !learningIsActive || learningStepIndex >= learningMoves.length;

  learningAutoplayButton.disabled =
    !learningIsActive || learningInterval !== null;

  learningPauseButton.disabled =
    !learningIsActive || learningInterval === null;

  learningExitButton.disabled = !learningIsActive;
}

function startLearningMode() {
  if (learningIsActive) {
    return;
  }

  savedChallengeState = {
    pegs: Object.fromEntries(
      pegNames.map((name) => [name, [...pegs[name]]])
    ),
    moveCount: moveCount,
    moveHistory: [...moveHistory],
    undoHistory: [...undoHistory],
    selectedPeg: selectedPeg,
    puzzleCompleted: puzzleCompleted
  };

  learningMoves = generateRecursiveSolution(numberOfDisks, "A", "C", "B");
  learningStepIndex = 0;
  learningIsActive = true;

  renderLearningStep();
  updateLearningButtons();
}

function moveToNextLearningStep() {
  if (!learningIsActive || learningStepIndex >= learningMoves.length) {
    return;
  }

  learningStepIndex += 1;
  renderLearningStep();
  updateLearningButtons();
}

function moveToPreviousLearningStep() {
  if (!learningIsActive || learningStepIndex === 0) {
    return;
  }

  learningStepIndex -= 1;
  renderLearningStep();
  updateLearningButtons();
}

function startLearningAutoplay() {
  if (!learningIsActive || learningInterval !== null) {
    return;
  }

  learningInterval = window.setInterval(() => {
    if (learningStepIndex >= learningMoves.length) {
      pauseLearningAutoplay();
      learningStatus.textContent =
        `Walkthrough complete. The solution used ${learningMoves.length} moves.`;
      return;
    }

    moveToNextLearningStep();
  }, 1000);

  updateLearningButtons();
}

function pauseLearningAutoplay() {
  window.clearInterval(learningInterval);
  learningInterval = null;
  updateLearningButtons();
}

function exitLearningMode() {
  if (!learningIsActive || savedChallengeState === null) {
    return;
  }

  pauseLearningAutoplay();

  pegs = savedChallengeState.pegs;
  moveCount = savedChallengeState.moveCount;
  moveHistory = savedChallengeState.moveHistory;
  undoHistory = savedChallengeState.undoHistory;
  selectedPeg = savedChallengeState.selectedPeg;
  puzzleCompleted = savedChallengeState.puzzleCompleted;

  learningIsActive = false;
  savedChallengeState = null;

  updateStats();
  updateMoveHistory();
  renderBoard();
  updateLearningButtons();

  learningStatus.textContent = "Learning mode closed.";
}

function encodeState(state) {
  return pegNames.map((name) => state[name].join(",")).join("|");
}

function findShortestPathToGoal() {
  const startState = Object.fromEntries(
    pegNames.map((name) => [name, [...pegs[name]]])
  );

  const goalState = {
    A: [],
    B: [],
    C: Array.from(
      { length: numberOfDisks },
      (_, index) => numberOfDisks - index
    )
  };

  const startKey = encodeState(startState);
  const goalKey = encodeState(goalState);

  if (startKey === goalKey) {
    return [];
  }

  const queue = [startState];
  const queueKeys = [startKey];
  const visited = new Map([
    [startKey, { previousKey: null, move: null }]
  ]);

  for (let head = 0; head < queue.length; head += 1) {
    const currentState = queue[head];
    const currentKey = queueKeys[head];

    for (const sourcePeg of pegNames) {
      const sourceStack = currentState[sourcePeg];

      if (sourceStack.length === 0) {
        continue;
      }

      const disk = sourceStack[sourceStack.length - 1];

      for (const targetPeg of pegNames) {
        if (sourcePeg === targetPeg) {
          continue;
        }

        const targetStack = currentState[targetPeg];
        const targetTop = targetStack[targetStack.length - 1];

        if (targetTop !== undefined && disk > targetTop) {
          continue;
        }

        const nextState = Object.fromEntries(
          pegNames.map((name) => [name, [...currentState[name]]])
        );

        nextState[sourcePeg].pop();
        nextState[targetPeg].push(disk);

        const nextKey = encodeState(nextState);

        if (visited.has(nextKey)) {
          continue;
        }

        visited.set(nextKey, {
          previousKey: currentKey,
          move: {
            disk: disk,
            from: sourcePeg,
            to: targetPeg
          }
        });

        queue.push(nextState);
        queueKeys.push(nextKey);

        if (nextKey === goalKey) {
          const path = [];
          let pathKey = goalKey;

          while (pathKey !== startKey) {
            const step = visited.get(pathKey);
            path.unshift(step.move);
            pathKey = step.previousKey;
          }

          return path;
        }
      }
    }
  }

  return null;
}

function showHint() {
  if (!gameStarted) {
    gameMessage.textContent = "Click Start Challenge before requesting a hint.";
    return;
  }

  if (puzzleCompleted) {
    gameMessage.textContent = "This puzzle is already complete.";
    return;
  }

  const solution = findShortestPathToGoal();

  if (solution === null) {
    gameMessage.textContent = "No solution was found for the current board.";
    return;
  }

  if (solution.length === 0) {
    gameMessage.textContent = "The puzzle is already solved.";
    return;
  }

  const nextMove = solution[0];
  hintsUsed += 1;

  gameMessage.textContent =
    `Hint: Move Disk ${nextMove.disk} from Peg ${nextMove.from} to Peg ${nextMove.to}.`;

  pegElements[nextMove.from].classList.add("hint-source");
  pegElements[nextMove.to].classList.add("hint-target");

  window.setTimeout(() => {
    pegElements[nextMove.from].classList.remove("hint-source");
    pegElements[nextMove.to].classList.remove("hint-target");
  }, 3500);
}

function handlePegClick(targetPeg) {
    if (learningIsActive) {
  gameMessage.textContent =
    "Exit learning mode before making challenge moves.";
  return;
}
  if (!gameStarted) {
    gameMessage.textContent = "Click Start Challenge before moving disks.";
    return;
  }

  if (puzzleCompleted) {
    gameMessage.textContent = "Puzzle completed. Restart the puzzle to play again.";
    return;
  }

  // First click: select a source peg.
  if (selectedPeg === null) {
    if (pegs[targetPeg].length === 0) {
      gameMessage.textContent =
        `Peg ${targetPeg} is empty. Select a peg that has a disk.`;
      return;
    }

    selectedPeg = targetPeg;
    gameMessage.textContent =
      `Peg ${targetPeg} selected. Now choose a target peg.`;
    renderBoard();
    return;
  }

  // Clicking the selected peg again cancels the selection.
  if (selectedPeg === targetPeg) {
    selectedPeg = null;
    gameMessage.textContent = "Selection cancelled. Choose a source peg.";
    renderBoard();
    return;
  }

  const sourcePeg = selectedPeg;
  const movingDisk = pegs[sourcePeg][pegs[sourcePeg].length - 1];
  const targetStack = pegs[targetPeg];
  const targetTop = targetStack[targetStack.length - 1];

  // A larger disk cannot be placed on top of a smaller disk.
  if (targetTop !== undefined && movingDisk > targetTop) {
    gameMessage.textContent =
      "Invalid move: a larger disk cannot be placed on a smaller disk.";
    return;
  }

  // Move the top disk from one stack to another.
undoHistory.push({
  pegs: Object.fromEntries(
    pegNames.map((name) => [name, [...pegs[name]]])
  ),
  moveCount: moveCount,
  moveHistory: [...moveHistory]
});

pegs[sourcePeg].pop();
pegs[targetPeg].push(movingDisk);
  moveCount += 1;
  totalMovesExecuted += 1;

  moveHistory.push(
    `Move ${moveCount}: Disk ${movingDisk} from Peg ${sourcePeg} to Peg ${targetPeg}`
  );

  selectedPeg = null;
  updateStats();
  updateMoveHistory();
  renderBoard();

    if (pegs.C.length === numberOfDisks) {
    puzzleCompleted = true;
    puzzlesCompleted += 1;
    difficultiesCleared.add(numberOfDisks);

    if (numberOfDisks < 5) {
      nextLevelButton.classList.remove("hidden");
      gameMessage.textContent =
        `Puzzle completed in ${moveCount} moves. Click Next Level to continue.`;
    } else {
      gameMessage.textContent =
        "Puzzle completed. You have cleared all difficulty levels.";
    }
  } else {
    gameMessage.textContent =
      `Disk ${movingDisk} moved from Peg ${sourcePeg} to Peg ${targetPeg}.`;
  }
}

function undoLastMove() {
  if (undoHistory.length === 0) {
    gameMessage.textContent = "There is no move to undo.";
    return;
  }

  const previousState = undoHistory.pop();

  pegs = previousState.pegs;
  moveCount = previousState.moveCount;
  moveHistory = previousState.moveHistory;
  selectedPeg = null;
  puzzleCompleted = false;
  nextLevelButton.classList.add("hidden");

  updateStats();
  updateMoveHistory();
  renderBoard();

  gameMessage.textContent = "The last move has been undone.";
}

pegNames.forEach((pegName) => {
  pegElements[pegName].addEventListener("click", () => {
    handlePegClick(pegName);
  });
});

startButton.addEventListener("click", startChallenge);

undoButton.addEventListener("click", undoLastMove);

hintButton.addEventListener("click", showHint);
learningStartButton.addEventListener("click", startLearningMode);
learningPreviousButton.addEventListener("click", moveToPreviousLearningStep);
learningNextButton.addEventListener("click", moveToNextLearningStep);
learningAutoplayButton.addEventListener("click", startLearningAutoplay);
learningPauseButton.addEventListener("click", pauseLearningAutoplay);
learningExitButton.addEventListener("click", exitLearningMode);


restartButton.addEventListener("click", () => {
  const wasStarted = gameStarted;

  resetPuzzle(wasStarted);

  gameMessage.textContent = wasStarted
    ? "Puzzle restarted."
    : "Puzzle reset. Click Start Challenge to begin.";
});

difficultySelect.addEventListener("change", () => {
  if (timerInterval !== null) {
    difficultySelect.value = String(numberOfDisks);
    gameMessage.textContent =
      "Difficulty cannot be changed during the active challenge.";
    return;
  }

  resetPuzzle(false);
  gameMessage.textContent =
    "Difficulty changed. Click Start Challenge to begin.";
});

closeSummaryButton.addEventListener("click", () => {
  timeoutModal.classList.add("hidden");
});
nextLevelButton.addEventListener("click", () => {
  if (!puzzleCompleted || numberOfDisks >= 5 || remainingSeconds <= 0) {
    return;
  }

  const nextDifficulty = numberOfDisks + 1;
  difficultySelect.value = String(nextDifficulty);

  resetPuzzle(true);
  gameMessage.textContent =
    `Level advanced to ${nextDifficulty} disks. The global timer continues.`;
});
resetPuzzle();
updateTimerDisplay();
updateLearningButtons();