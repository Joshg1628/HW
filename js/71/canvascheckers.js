/* =========================================================
   Canvas Checkers Game
   File: canvascheckers.js

   Board values:
     null                         = empty square
     { color: "red",   king: false } = red piece
     { color: "black", king: false } = black piece

   Red starts at the bottom (rows 5-7) and moves UP.
   Black starts at the top (rows 0-2) and moves DOWN.
   ========================================================= */


/* ---------------- Canvas setup ---------------- */

var canvas = document.getElementById("board");
var ctx = canvas.getContext("2d");

var SIZE = 8;                     // 8 x 8 board
var TILE = canvas.width / SIZE;   // size of one square in pixels


/* ---------------- Colors ---------------- */

var LIGHT_SQUARE = "#f3dcb2";
var DARK_SQUARE = "#7a4a26";
var LAST_MOVE_COLOR = "rgba(255, 230, 80, 0.35)";
var SELECT_COLOR = "rgba(80, 200, 255, 0.45)";
var MOVE_DOT_COLOR = "rgba(60, 220, 120, 0.85)";
var JUMP_COLOR = "rgba(255, 70, 70, 0.9)";
var HINT_COLOR = "rgba(120, 255, 150, ";   // alpha is added later


/* ---------------- Game state ---------------- */

var board = [];
var turn = "red";
var selected = null;         // { row, col } of the selected piece
var selectedMoves = [];      // legal moves for the selected piece
var chainPiece = null;       // piece that must keep jumping (multi-jump)
var lastMove = null;         // for highlighting the last move
var gameOver = false;
var winnerText = "";
var reasonText = "";

var redCaptured = 0;         // black pieces taken by red
var blackCaptured = 0;       // red pieces taken by black
var moveNumber = 0;          // number of finished turns
var movesSinceAction = 0;    // turns without a capture or a man moving (draw rule)
var turnHadCapture = false;
var turnMovedMan = false;
var currentNotation = "";    // text like "c3xe5xg7"
var moveList = [];           // move history
var undoStack = [];          // saved states for undo

var animation = null;        // piece currently sliding across the board
var hoverCell = null;        // square under the mouse

var vsComputer = true;
var aiColor = "black";
var difficulty = "normal";
var aiTimer = null;

var showHints = true;
var soundOn = true;
var audioCtx = null;

var startTime = Date.now();


/* ---------------- Page elements ---------------- */

var turnEl = document.getElementById("turnText");
var messageEl = document.getElementById("message");
var redLeftEl = document.getElementById("redLeft");
var blackLeftEl = document.getElementById("blackLeft");
var redKingsEl = document.getElementById("redKings");
var blackKingsEl = document.getElementById("blackKings");
var redCapturedEl = document.getElementById("redCaptured");
var blackCapturedEl = document.getElementById("blackCaptured");
var moveCountEl = document.getElementById("moveCount");
var timerEl = document.getElementById("timer");
var historyEl = document.getElementById("history");
var newGameBtn = document.getElementById("newGameBtn");
var undoBtn = document.getElementById("undoBtn");
var modeSelect = document.getElementById("modeSelect");
var difficultySelect = document.getElementById("difficultySelect");
var hintsCheck = document.getElementById("hintsCheck");
var soundCheck = document.getElementById("soundCheck");


/* =========================================================
   BOARD HELPERS
   ========================================================= */

// Fill the board with the starting position
function createBoard() {
    board = [];
    for (var row = 0; row < SIZE; row++) {
        var line = [];
        for (var col = 0; col < SIZE; col++) {
            var isDark = (row + col) % 2 === 1;
            if (isDark && row < 3) {
                line.push({ color: "black", king: false });
            } else if (isDark && row > 4) {
                line.push({ color: "red", king: false });
            } else {
                line.push(null);
            }
        }
        board.push(line);
    }
}

// Make a full copy of a board (new piece objects too)
function copyBoard(b) {
    var copy = [];
    for (var row = 0; row < SIZE; row++) {
        var line = [];
        for (var col = 0; col < SIZE; col++) {
            var p = b[row][col];
            if (p === null) {
                line.push(null);
            } else {
                line.push({ color: p.color, king: p.king });
            }
        }
        copy.push(line);
    }
    return copy;
}

function isInside(row, col) {
    return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

function other(color) {
    if (color === "red") {
        return "black";
    }
    return "red";
}

function colorName(color) {
    var name = "Red";
    if (color === "black") {
        name = "Black";
    }
    if (vsComputer && color === aiColor) {
        name = name + " (Computer)";
    }
    return name;
}

// Turns row/col into a name like "c3"
function squareName(row, col) {
    return "abcdefgh".charAt(col) + (SIZE - row);
}

// Which directions a piece is allowed to move
function getDirections(piece) {
    if (piece.king) {
        return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    }
    if (piece.color === "red") {
        return [[-1, -1], [-1, 1]];   // red moves up
    }
    return [[1, -1], [1, 1]];         // black moves down
}

function countPieces(color) {
    var count = 0;
    for (var row = 0; row < SIZE; row++) {
        for (var col = 0; col < SIZE; col++) {
            if (board[row][col] !== null && board[row][col].color === color) {
                count++;
            }
        }
    }
    return count;
}

function countKings(color) {
    var count = 0;
    for (var row = 0; row < SIZE; row++) {
        for (var col = 0; col < SIZE; col++) {
            var p = board[row][col];
            if (p !== null && p.color === color && p.king) {
                count++;
            }
        }
    }
    return count;
}


/* =========================================================
   MOVE GENERATION
   ========================================================= */

// Simple one-square moves for the piece at row, col
function getSteps(b, row, col) {
    var piece = b[row][col];
    var moves = [];
    if (piece === null) {
        return moves;
    }
    var dirs = getDirections(piece);
    for (var i = 0; i < dirs.length; i++) {
        var r = row + dirs[i][0];
        var c = col + dirs[i][1];
        if (isInside(r, c) && b[r][c] === null) {
            moves.push({ fromRow: row, fromCol: col, toRow: r, toCol: c, jump: false });
        }
    }
    return moves;
}

// Jump (capture) moves for the piece at row, col
function getJumps(b, row, col) {
    var piece = b[row][col];
    var moves = [];
    if (piece === null) {
        return moves;
    }
    var dirs = getDirections(piece);
    for (var i = 0; i < dirs.length; i++) {
        var midRow = row + dirs[i][0];
        var midCol = col + dirs[i][1];
        var landRow = row + dirs[i][0] * 2;
        var landCol = col + dirs[i][1] * 2;
        if (isInside(landRow, landCol)) {
            var middle = b[midRow][midCol];
            if (middle !== null && middle.color !== piece.color && b[landRow][landCol] === null) {
                moves.push({
                    fromRow: row, fromCol: col,
                    toRow: landRow, toCol: landCol,
                    jump: true,
                    capRow: midRow, capCol: midCol
                });
            }
        }
    }
    return moves;
}

// All legal moves for a color. If any jump exists, only jumps are allowed.
function getAllMoves(b, color) {
    var jumps = [];
    var steps = [];
    for (var row = 0; row < SIZE; row++) {
        for (var col = 0; col < SIZE; col++) {
            var p = b[row][col];
            if (p !== null && p.color === color) {
                jumps = jumps.concat(getJumps(b, row, col));
                steps = steps.concat(getSteps(b, row, col));
            }
        }
    }
    if (jumps.length > 0) {
        return jumps;
    }
    return steps;
}

// Legal moves right now (handles the multi-jump case)
function getLegalMoves(color) {
    if (chainPiece !== null) {
        return getJumps(board, chainPiece.row, chainPiece.col);
    }
    return getAllMoves(board, color);
}

// Legal moves that start from one square
function getMovesFrom(row, col) {
    var all = getLegalMoves(turn);
    var result = [];
    for (var i = 0; i < all.length; i++) {
        if (all[i].fromRow === row && all[i].fromCol === col) {
            result.push(all[i]);
        }
    }
    return result;
}

function captureIsForced(color) {
    var moves = getLegalMoves(color);
    return moves.length > 0 && moves[0].jump;
}


/* =========================================================
   MAKING MOVES
   ========================================================= */

function makeMove(move) {
    var piece = board[move.fromRow][move.fromCol];
    var continuing = chainPiece !== null;

    // Start of a new turn: save for undo and reset turn info
    if (!continuing) {
        saveState();
        turnHadCapture = false;
        turnMovedMan = !piece.king;
        currentNotation = squareName(move.fromRow, move.fromCol);
    }

    if (move.jump) {
        currentNotation += "x" + squareName(move.toRow, move.toCol);
    } else {
        currentNotation += "-" + squareName(move.toRow, move.toCol);
    }

    // Move the piece on the board
    board[move.toRow][move.toCol] = piece;
    board[move.fromRow][move.fromCol] = null;

    // Remove a captured piece
    var captured = null;
    if (move.jump) {
        captured = { row: move.capRow, col: move.capCol, piece: board[move.capRow][move.capCol] };
        board[move.capRow][move.capCol] = null;
        turnHadCapture = true;
        if (piece.color === "red") {
            redCaptured++;
        } else {
            blackCaptured++;
        }
    }

    // Will this piece become a king?
    var crowned = false;
    if (!piece.king) {
        if (piece.color === "red" && move.toRow === 0) {
            crowned = true;
        }
        if (piece.color === "black" && move.toRow === SIZE - 1) {
            crowned = true;
        }
    }

    lastMove = { fromRow: move.fromRow, fromCol: move.fromCol, toRow: move.toRow, toCol: move.toCol };
    selected = null;
    selectedMoves = [];

    if (move.jump) {
        playSound("capture");
    } else {
        playSound("move");
    }

    // Start the slide animation. When it ends, finishMove runs.
    animation = {
        row: move.toRow,
        col: move.toCol,
        piece: piece,
        fromX: move.fromCol * TILE + TILE / 2,
        fromY: move.fromRow * TILE + TILE / 2,
        toX: move.toCol * TILE + TILE / 2,
        toY: move.toRow * TILE + TILE / 2,
        start: performance.now(),
        duration: 260,
        captured: captured,
        onDone: function () {
            finishMove(move, piece, crowned);
        }
    };

    updatePanel();
}

function finishMove(move, piece, crowned) {
    if (crowned) {
        piece.king = true;
        currentNotation += "(K)";
        playSound("king");
    }

    // Multi-jump: keep jumping with the same piece (unless just crowned)
    if (move.jump && !crowned) {
        var more = getJumps(board, move.toRow, move.toCol);
        if (more.length > 0) {
            chainPiece = { row: move.toRow, col: move.toCol };
            selected = { row: move.toRow, col: move.toCol };
            selectedMoves = more;
            setMessage(colorName(turn) + " must keep jumping with the same piece!");
            if (isAITurn()) {
                scheduleAI(400);
            }
            updatePanel();
            return;
        }
    }

    // The turn is finished
    chainPiece = null;
    moveList.push({ color: turn, text: currentNotation });
    moveNumber++;

    if (turnHadCapture || turnMovedMan) {
        movesSinceAction = 0;
    } else {
        movesSinceAction++;
    }

    switchTurn();
}

function switchTurn() {
    turn = other(turn);
    selected = null;
    selectedMoves = [];

    var moves = getLegalMoves(turn);

    if (countPieces(turn) === 0) {
        endGame(other(turn), colorName(other(turn)) + " captured every piece.");
    } else if (moves.length === 0) {
        endGame(other(turn), colorName(turn) + " has no legal moves left.");
    } else if (movesSinceAction >= 80) {
        endDraw("80 turns with no captures and no regular piece moving.");
    } else {
        if (moves[0].jump) {
            setMessage(colorName(turn) + " has a capture and must jump!");
        } else {
            setMessage(colorName(turn) + " to move.");
        }
        if (isAITurn()) {
            setMessage("Computer is thinking...");
            scheduleAI(600);
        }
    }

    updatePanel();
}

function endGame(winner, reason) {
    gameOver = true;
    winnerText = colorName(winner) + " wins!";
    reasonText = reason;
    setMessage(winnerText + " " + reason);
    playSound("win");
}

function endDraw(reason) {
    gameOver = true;
    winnerText = "Draw!";
    reasonText = reason;
    setMessage("The game is a draw. " + reason);
    playSound("win");
}


/* =========================================================
   UNDO
   ========================================================= */

function saveState() {
    undoStack.push({
        board: copyBoard(board),
        turn: turn,
        redCaptured: redCaptured,
        blackCaptured: blackCaptured,
        moveNumber: moveNumber,
        movesSinceAction: movesSinceAction,
        moveList: moveList.slice(),
        lastMove: lastMove
    });
}

function restoreState(state) {
    board = copyBoard(state.board);
    turn = state.turn;
    redCaptured = state.redCaptured;
    blackCaptured = state.blackCaptured;
    moveNumber = state.moveNumber;
    movesSinceAction = state.movesSinceAction;
    moveList = state.moveList.slice();
    lastMove = state.lastMove;
    chainPiece = null;
    selected = null;
    selectedMoves = [];
    animation = null;
    gameOver = false;
}

function undo() {
    if (undoStack.length === 0 || animation !== null) {
        return;
    }
    clearAI();

    var state = undoStack.pop();

    // Against the computer, go back to the human player's turn
    if (vsComputer) {
        while (state.turn === aiColor && undoStack.length > 0) {
            state = undoStack.pop();
        }
    }

    restoreState(state);
    setMessage("Move undone. " + colorName(turn) + " to move.");
    playSound("select");

    if (isAITurn()) {
        scheduleAI(600);
    }
    updatePanel();
}


/* =========================================================
   COMPUTER PLAYER
   ========================================================= */

function isAITurn() {
    return vsComputer && turn === aiColor && !gameOver;
}

function clearAI() {
    if (aiTimer !== null) {
        clearTimeout(aiTimer);
        aiTimer = null;
    }
}

function scheduleAI(delay) {
    clearAI();
    aiTimer = setTimeout(function () {
        aiTimer = null;
        if (!isAITurn() || animation !== null) {
            return;
        }
        var move = chooseAIMove();
        if (move !== null) {
            makeMove(move);
        }
    }, delay);
}

// Play a move on a board copy without animation. Returns true if crowned.
function applyMove(b, move) {
    var piece = b[move.fromRow][move.fromCol];
    b[move.toRow][move.toCol] = piece;
    b[move.fromRow][move.fromCol] = null;
    if (move.jump) {
        b[move.capRow][move.capCol] = null;
    }
    if (!piece.king) {
        if ((piece.color === "red" && move.toRow === 0) ||
            (piece.color === "black" && move.toRow === SIZE - 1)) {
            piece.king = true;
            return true;
        }
    }
    return false;
}

// Can the piece on row, col be captured by the other side?
function isThreatened(b, row, col) {
    var piece = b[row][col];
    if (piece === null) {
        return false;
    }
    var enemy = other(piece.color);
    for (var r = 0; r < SIZE; r++) {
        for (var c = 0; c < SIZE; c++) {
            if (b[r][c] !== null && b[r][c].color === enemy) {
                var jumps = getJumps(b, r, c);
                for (var i = 0; i < jumps.length; i++) {
                    if (jumps[i].capRow === row && jumps[i].capCol === col) {
                        return true;
                    }
                }
            }
        }
    }
    return false;
}

function countThreatened(b, color) {
    var count = 0;
    for (var r = 0; r < SIZE; r++) {
        for (var c = 0; c < SIZE; c++) {
            if (b[r][c] !== null && b[r][c].color === color && isThreatened(b, r, c)) {
                count++;
            }
        }
    }
    return count;
}

// Give a move a score. Higher is better for "color".
function scoreMove(b, move, color) {
    var sim = copyBoard(b);
    var wasKing = sim[move.fromRow][move.fromCol].king;
    var wasThreatened = isThreatened(b, move.fromRow, move.fromCol);
    var crowned = applyMove(sim, move);
    var score = 0;

    if (move.jump) {
        score += 10;                                   // capturing is good
    }
    if (crowned) {
        score += 8;                                    // becoming a king is good
    }
    if (move.jump && !crowned && getJumps(sim, move.toRow, move.toCol).length > 0) {
        score += 9;                                    // more jumps are coming
    }
    if (wasThreatened && !isThreatened(sim, move.toRow, move.toCol)) {
        score += 5;                                    // escaped danger
    }

    score -= 7 * countThreatened(sim, color);          // pieces left in danger

    if (!wasKing) {
        score += 0.6;                                  // moving forward
        var homeRow = 0;
        if (color === "red") {
            homeRow = SIZE - 1;
        }
        if (move.fromRow === homeRow) {
            score -= 2;                                // keep the back row
        }
    }
    if (move.toCol === 0 || move.toCol === SIZE - 1) {
        score += 0.4;                                  // edges are safe
    }
    if (move.toRow >= 2 && move.toRow <= 5 && move.toCol >= 2 && move.toCol <= 5) {
        score += 0.5;                                  // center control
    }

    score += Math.random() * 0.6;                      // a little variety
    return score;
}

function chooseAIMove() {
    var moves = getLegalMoves(aiColor);
    if (moves.length === 0) {
        return null;
    }

    // Easy: random legal move
    if (difficulty === "easy") {
        return moves[Math.floor(Math.random() * moves.length)];
    }

    var best = null;
    var bestScore = -Infinity;

    for (var i = 0; i < moves.length; i++) {
        var score = scoreMove(board, moves[i], aiColor);

        // Hard: also look at the opponent's best reply
        if (difficulty === "hard") {
            var sim = copyBoard(board);
            var crowned = applyMove(sim, moves[i]);
            var keepsJumping = moves[i].jump && !crowned &&
                getJumps(sim, moves[i].toRow, moves[i].toCol).length > 0;

            if (!keepsJumping) {
                var enemy = other(aiColor);
                var replies = getAllMoves(sim, enemy);
                var bestReply = 0;
                for (var j = 0; j < replies.length; j++) {
                    var replyScore = scoreMove(sim, replies[j], enemy);
                    if (replyScore > bestReply) {
                        bestReply = replyScore;
                    }
                }
                if (replies.length === 0) {
                    score += 100;            // this move wins the game
                }
                score -= 0.7 * bestReply;
            }
        }

        if (score > bestScore) {
            bestScore = score;
            best = moves[i];
        }
    }
    return best;
}


/* =========================================================
   SOUND (simple beeps, no files needed)
   ========================================================= */

function playTone(freq, duration, type, delay) {
    try {
        if (audioCtx === null) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        var t = audioCtx.currentTime + delay;
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t);
        osc.stop(t + duration);
    } catch (e) {
        // sound not supported, ignore
    }
}

function playSound(kind) {
    if (!soundOn) {
        return;
    }
    if (kind === "select") {
        playTone(660, 0.06, "sine", 0);
    } else if (kind === "move") {
        playTone(420, 0.1, "triangle", 0);
    } else if (kind === "capture") {
        playTone(220, 0.15, "square", 0);
        playTone(160, 0.15, "square", 0.08);
    } else if (kind === "king") {
        playTone(523, 0.12, "sine", 0);
        playTone(659, 0.12, "sine", 0.1);
        playTone(784, 0.2, "sine", 0.2);
    } else if (kind === "error") {
        playTone(140, 0.15, "sawtooth", 0);
    } else if (kind === "win") {
        playTone(523, 0.15, "sine", 0);
        playTone(659, 0.15, "sine", 0.15);
        playTone(784, 0.15, "sine", 0.3);
        playTone(1047, 0.4, "sine", 0.45);
    }
}


/* =========================================================
   DRAWING
   ========================================================= */

function drawBoard() {
    for (var row = 0; row < SIZE; row++) {
        for (var col = 0; col < SIZE; col++) {
            if ((row + col) % 2 === 1) {
                ctx.fillStyle = DARK_SQUARE;
            } else {
                ctx.fillStyle = LIGHT_SQUARE;
            }
            ctx.fillRect(col * TILE, row * TILE, TILE, TILE);
        }
    }

    // Coordinates: letters on the bottom row, numbers on the left column
    ctx.font = "bold 13px Arial";
    for (var i = 0; i < SIZE; i++) {
        // number (left column)
        if (i % 2 === 0) {
            ctx.fillStyle = DARK_SQUARE;
        } else {
            ctx.fillStyle = LIGHT_SQUARE;
        }
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(String(SIZE - i), 4, i * TILE + 4);

        // letter (bottom row)
        if (i % 2 === 0) {
            ctx.fillStyle = LIGHT_SQUARE;
        } else {
            ctx.fillStyle = DARK_SQUARE;
        }
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText("abcdefgh".charAt(i), (i + 1) * TILE - 4, SIZE * TILE - 3);
    }
}

function fillSquare(row, col, color) {
    ctx.fillStyle = color;
    ctx.fillRect(col * TILE, row * TILE, TILE, TILE);
}

function drawHighlights(now) {
    // Last move
    if (lastMove !== null) {
        fillSquare(lastMove.fromRow, lastMove.fromCol, LAST_MOVE_COLOR);
        fillSquare(lastMove.toRow, lastMove.toCol, LAST_MOVE_COLOR);
    }

    // Hovered dark square
    if (hoverCell !== null && !gameOver && (hoverCell.row + hoverCell.col) % 2 === 1) {
        fillSquare(hoverCell.row, hoverCell.col, "rgba(255, 255, 255, 0.12)");
    }

    // Selected piece
    if (selected !== null) {
        fillSquare(selected.row, selected.col, SELECT_COLOR);
    }

    // Glowing rings around pieces that can move
    if (showHints && !gameOver && !isAITurn() && animation === null) {
        var moves = getLegalMoves(turn);
        var alpha = 0.5 + 0.3 * Math.sin(now / 250);
        ctx.lineWidth = 3;
        ctx.strokeStyle = HINT_COLOR + alpha + ")";
        var done = {};
        for (var i = 0; i < moves.length; i++) {
            var key = moves[i].fromRow + "," + moves[i].fromCol;
            if (!done[key]) {
                done[key] = true;
                ctx.beginPath();
                ctx.arc(moves[i].fromCol * TILE + TILE / 2,
                        moves[i].fromRow * TILE + TILE / 2,
                        TILE * 0.45, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
    }
}

function drawCrown(x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x - size, y + size * 0.5);
    ctx.lineTo(x - size, y - size * 0.3);
    ctx.lineTo(x - size * 0.5, y + size * 0.1);
    ctx.lineTo(x, y - size * 0.6);
    ctx.lineTo(x + size * 0.5, y + size * 0.1);
    ctx.lineTo(x + size, y - size * 0.3);
    ctx.lineTo(x + size, y + size * 0.5);
    ctx.closePath();
    ctx.fillStyle = "#ffd700";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#b8860b";
    ctx.stroke();

    // little balls on the crown tips
    var tips = [[x - size, y - size * 0.3], [x, y - size * 0.6], [x + size, y - size * 0.3]];
    for (var i = 0; i < tips.length; i++) {
        ctx.beginPath();
        ctx.arc(tips[i][0], tips[i][1], size * 0.15, 0, Math.PI * 2);
        ctx.fillStyle = "#fff3a0";
        ctx.fill();
    }
}

function drawPiece(x, y, piece, alpha, lift) {
    var r = TILE * 0.38;
    ctx.save();
    ctx.globalAlpha = alpha;

    // shadow
    ctx.beginPath();
    ctx.arc(x + 3, y + 5 + lift, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.fill();

    y = y - lift;

    // body with a shiny gradient
    var grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    if (piece.color === "red") {
        grad.addColorStop(0, "#ff8080");
        grad.addColorStop(1, "#a50f0f");
    } else {
        grad.addColorStop(0, "#6e6e6e");
        grad.addColorStop(1, "#0d0d0d");
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2;
    if (piece.color === "red") {
        ctx.strokeStyle = "#5c0606";
    } else {
        ctx.strokeStyle = "#000000";
    }
    ctx.stroke();

    // rings on top of the checker
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";
    ctx.stroke();

    if (piece.king) {
        drawCrown(x, y, r * 0.5);
    }

    ctx.restore();
}

function drawPieces(now) {
    for (var row = 0; row < SIZE; row++) {
        for (var col = 0; col < SIZE; col++) {
            var p = board[row][col];
            if (p === null) {
                continue;
            }
            // the moving piece is drawn separately
            if (animation !== null && animation.row === row && animation.col === col) {
                continue;
            }
            var lift = 0;
            if (selected !== null && selected.row === row && selected.col === col) {
                lift = 4 + 2 * Math.sin(now / 150);
            }
            drawPiece(col * TILE + TILE / 2, row * TILE + TILE / 2, p, 1, lift);
        }
    }

    if (animation !== null) {
        var t = (now - animation.start) / animation.duration;
        if (t > 1) {
            t = 1;
        }
        var e = easeInOut(t);

        // captured piece fades away
        if (animation.captured !== null) {
            drawPiece(animation.captured.col * TILE + TILE / 2,
                      animation.captured.row * TILE + TILE / 2,
                      animation.captured.piece, 1 - t, 0);
        }

        // moving piece slides and hops a little
        var x = animation.fromX + (animation.toX - animation.fromX) * e;
        var y = animation.fromY + (animation.toY - animation.fromY) * e;
        var hop = Math.sin(t * Math.PI) * 12;
        drawPiece(x, y, animation.piece, 1, hop);
    }
}

function drawMoveMarkers(now) {
    if (animation !== null || gameOver) {
        return;
    }
    var pulse = 1 + 0.15 * Math.sin(now / 200);

    for (var i = 0; i < selectedMoves.length; i++) {
        var m = selectedMoves[i];
        var x = m.toCol * TILE + TILE / 2;
        var y = m.toRow * TILE + TILE / 2;

        if (m.jump) {
            // red ring where the piece lands
            ctx.beginPath();
            ctx.arc(x, y, TILE * 0.3 * pulse, 0, Math.PI * 2);
            ctx.lineWidth = 4;
            ctx.strokeStyle = JUMP_COLOR;
            ctx.stroke();

            // red X over the piece that will be captured
            var cx = m.capCol * TILE + TILE / 2;
            var cy = m.capRow * TILE + TILE / 2;
            var s = TILE * 0.18;
            ctx.beginPath();
            ctx.moveTo(cx - s, cy - s);
            ctx.lineTo(cx + s, cy + s);
            ctx.moveTo(cx + s, cy - s);
            ctx.lineTo(cx - s, cy + s);
            ctx.lineWidth = 5;
            ctx.strokeStyle = JUMP_COLOR;
            ctx.stroke();
        } else {
            // green dot for a normal move
            ctx.beginPath();
            ctx.arc(x, y, TILE * 0.13 * pulse, 0, Math.PI * 2);
            ctx.fillStyle = MOVE_DOT_COLOR;
            ctx.fill();
        }
    }
}

function drawGameOver() {
    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#ffd700";
    ctx.font = "bold 52px Arial";
    ctx.fillText(winnerText, canvas.width / 2, canvas.height / 2 - 40);

    ctx.fillStyle = "#ffffff";
    ctx.font = "20px Arial";
    ctx.fillText(reasonText, canvas.width / 2, canvas.height / 2 + 15);

    ctx.fillStyle = "#c9b49a";
    ctx.font = "16px Arial";
    ctx.fillText("Press New Game (or N) to play again", canvas.width / 2, canvas.height / 2 + 55);
}

function easeInOut(t) {
    if (t < 0.5) {
        return 2 * t * t;
    }
    return -1 + (4 - 2 * t) * t;
}

// Main loop: runs about 60 times a second
function loop(now) {
    // finish the animation when its time is up
    if (animation !== null && now - animation.start >= animation.duration) {
        var done = animation.onDone;
        animation = null;
        done();
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBoard();
    drawHighlights(now);
    drawPieces(now);
    drawMoveMarkers(now);
    if (gameOver) {
        drawGameOver();
    }

    requestAnimationFrame(loop);
}


/* =========================================================
   SIDE PANEL
   ========================================================= */

function setMessage(text) {
    messageEl.textContent = text;
}

function updatePanel() {
    turnEl.textContent = colorName(turn);
    turnEl.className = "turn " + turn;
    if (gameOver) {
        turnEl.textContent = "Game Over";
    }

    redLeftEl.textContent = countPieces("red");
    blackLeftEl.textContent = countPieces("black");
    redKingsEl.textContent = countKings("red");
    blackKingsEl.textContent = countKings("black");
    redCapturedEl.textContent = redCaptured;
    blackCapturedEl.textContent = blackCaptured;
    moveCountEl.textContent = moveNumber;

    // move history
    historyEl.innerHTML = "";
    for (var i = 0; i < moveList.length; i++) {
        var li = document.createElement("li");
        var name = "Red";
        if (moveList[i].color === "black") {
            name = "Black";
            li.className = "black-text";
        } else {
            li.className = "red-text";
        }
        li.textContent = name + ": " + moveList[i].text;
        historyEl.appendChild(li);
    }
    historyEl.scrollTop = historyEl.scrollHeight;

    undoBtn.disabled = undoStack.length === 0;
    difficultySelect.disabled = !vsComputer;
}

function formatTime(ms) {
    var total = Math.floor(ms / 1000);
    var min = Math.floor(total / 60);
    var sec = total % 60;
    if (min < 10) {
        min = "0" + min;
    }
    if (sec < 10) {
        sec = "0" + sec;
    }
    return min + ":" + sec;
}

setInterval(function () {
    if (!gameOver) {
        timerEl.textContent = formatTime(Date.now() - startTime);
    }
}, 500);


/* =========================================================
   MOUSE AND KEYBOARD
   ========================================================= */

// Convert a mouse position into a board square
function getCell(event) {
    var rect = canvas.getBoundingClientRect();
    var x = (event.clientX - rect.left) * (canvas.width / rect.width);
    var y = (event.clientY - rect.top) * (canvas.height / rect.height);
    var col = Math.floor(x / TILE);
    var row = Math.floor(y / TILE);
    if (!isInside(row, col)) {
        return null;
    }
    return { row: row, col: col };
}

canvas.addEventListener("click", function (event) {
    if (gameOver || animation !== null || isAITurn()) {
        return;
    }
    var cell = getCell(event);
    if (cell === null) {
        return;
    }
    var row = cell.row;
    var col = cell.col;

    // 1. Did the player click a highlighted destination?
    for (var i = 0; i < selectedMoves.length; i++) {
        if (selectedMoves[i].toRow === row && selectedMoves[i].toCol === col) {
            makeMove(selectedMoves[i]);
            return;
        }
    }

    // 2. In the middle of a multi-jump, only that piece may move
    if (chainPiece !== null) {
        setMessage("You must keep jumping with the highlighted piece!");
        playSound("error");
        return;
    }

    // 3. Did the player click one of their own pieces?
    var piece = board[row][col];
    if (piece !== null && piece.color === turn) {
        var moves = getMovesFrom(row, col);
        if (moves.length > 0) {
            selected = { row: row, col: col };
            selectedMoves = moves;
            setMessage(colorName(turn) + ": choose where to move.");
            playSound("select");
        } else {
            selected = null;
            selectedMoves = [];
            if (captureIsForced(turn)) {
                setMessage("A capture is available - you must jump!");
            } else {
                setMessage("That piece has no legal moves.");
            }
            playSound("error");
        }
        return;
    }

    // 4. Clicked somewhere else: deselect
    selected = null;
    selectedMoves = [];
});

canvas.addEventListener("mousemove", function (event) {
    hoverCell = getCell(event);
    canvas.style.cursor = "default";
    if (hoverCell === null || gameOver || isAITurn()) {
        return;
    }
    var p = board[hoverCell.row][hoverCell.col];
    if (p !== null && p.color === turn && getMovesFrom(hoverCell.row, hoverCell.col).length > 0) {
        canvas.style.cursor = "pointer";
    }
    for (var i = 0; i < selectedMoves.length; i++) {
        if (selectedMoves[i].toRow === hoverCell.row && selectedMoves[i].toCol === hoverCell.col) {
            canvas.style.cursor = "pointer";
        }
    }
});

canvas.addEventListener("mouseleave", function () {
    hoverCell = null;
});

document.addEventListener("keydown", function (event) {
    var key = event.key.toLowerCase();
    if (key === "n") {
        newGame();
    } else if (key === "u" || (event.ctrlKey && key === "z")) {
        undo();
    } else if (key === "escape" && chainPiece === null) {
        selected = null;
        selectedMoves = [];
    }
});


/* =========================================================
   BUTTONS AND SETTINGS
   ========================================================= */

newGameBtn.addEventListener("click", function () {
    newGame();
});

undoBtn.addEventListener("click", function () {
    undo();
});

modeSelect.addEventListener("change", function () {
    vsComputer = modeSelect.value === "ai";
    newGame();
});

difficultySelect.addEventListener("change", function () {
    difficulty = difficultySelect.value;
});

hintsCheck.addEventListener("change", function () {
    showHints = hintsCheck.checked;
});

soundCheck.addEventListener("change", function () {
    soundOn = soundCheck.checked;
});


/* =========================================================
   START THE GAME
   ========================================================= */

function newGame() {
    clearAI();
    createBoard();
    turn = "red";
    selected = null;
    selectedMoves = [];
    chainPiece = null;
    lastMove = null;
    gameOver = false;
    winnerText = "";
    reasonText = "";
    redCaptured = 0;
    blackCaptured = 0;
    moveNumber = 0;
    movesSinceAction = 0;
    moveList = [];
    undoStack = [];
    animation = null;
    startTime = Date.now();
    timerEl.textContent = "00:00";

    if (vsComputer) {
        setMessage("You are Red. Click a red piece to start.");
    } else {
        setMessage("Red moves first. Click a red piece.");
    }
    updatePanel();
}

newGame();
requestAnimationFrame(loop);
