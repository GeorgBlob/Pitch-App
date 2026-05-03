// UI Elements
const levelDisplay = document.getElementById('level-display');
const scoreDisplay = document.getElementById('score-display');
const diffDisplay = document.getElementById('diff-display');
const retriesDisplay = document.getElementById('retries-display');
const playBtn = document.getElementById('play-btn');
const statusMessage = document.getElementById('status-message');
const actionPanel = document.getElementById('action-panel');
const btnHigher = document.getElementById('btn-higher');
const btnLower = document.getElementById('btn-lower');
const waveformSelect = document.getElementById('waveform-select');
const highScoreList = document.getElementById('high-score-list');

// Web Audio API Context
let audioCtx;

// Game State
let currentLevel = 1;
let highestLevelThisGame = 1;
let currentScore = 0;
let frequencyDiff = 30; // Starting difficulty: 30 Hz difference
let isPlaying = false;
let isWaitingForAnswer = false;
let retriesLeft = 1;
let isGameOver = false;

// High Scores
let highScores = JSON.parse(localStorage.getItem('pitchAppHighScores')) || [];

// Current round data
let baseFreq = 440;
let secondFreq = 440;
let isSecondHigher = true;

// Initialize Audio Context on first interaction to comply with browser autoplay policies
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

// Function to play a single tone
function playTone(frequency, duration) {
    return new Promise((resolve) => {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        // Get selected waveform
        oscillator.type = waveformSelect.value;
        oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);

        // Smooth fade in and out to prevent clicks
        gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.5, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime + duration - 0.1);
        gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + duration);

        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + duration);

        setTimeout(() => {
            resolve();
        }, duration * 1000);
    });
}

// Play the sequence of two tones
async function playSequence() {
    if (isPlaying) return;
    
    initAudio();
    isPlaying = true;
    isWaitingForAnswer = false;
    
    // Disable inputs
    playBtn.disabled = true;
    actionPanel.classList.add('disabled');
    
    // Calculate frequencies
    // Base frequency between 300Hz and 800Hz
    baseFreq = Math.floor(Math.random() * 500) + 300;
    
    // Determine if second is higher or lower
    isSecondHigher = Math.random() > 0.5;
    
    if (isSecondHigher) {
        secondFreq = baseFreq + frequencyDiff;
    } else {
        secondFreq = baseFreq - frequencyDiff;
    }

    statusMessage.textContent = 'Playing Tone 1...';
    statusMessage.className = 'status playing';
    
    // Play Tone 1
    await playTone(baseFreq, 1.0);
    
    // Pause
    statusMessage.textContent = '...';
    await new Promise(r => setTimeout(r, 500));
    
    // Play Tone 2
    statusMessage.textContent = 'Playing Tone 2...';
    await playTone(secondFreq, 1.0);
    
    // Await User Input
    statusMessage.textContent = 'Was the second tone higher or lower?';
    statusMessage.className = 'status';
    
    isPlaying = false;
    isWaitingForAnswer = true;
    playBtn.disabled = false;
    playBtn.innerHTML = '<span class="icon">↺</span> Replay Tones';
    actionPanel.classList.remove('disabled');
}

function handleGuess(guessedHigher) {
    if (!isWaitingForAnswer) return;
    
    isWaitingForAnswer = false;
    actionPanel.classList.add('disabled');
    
    const isCorrect = (guessedHigher === isSecondHigher);
    
    if (isCorrect) {
        playBtn.innerHTML = '<span class="icon">▶</span> Next Level';
        // Correct guess
        statusMessage.textContent = 'Correct! Great ear.';
        statusMessage.className = 'status correct';
        currentScore += 10 * currentLevel;
        currentLevel++;
        if (currentLevel > highestLevelThisGame) {
            highestLevelThisGame = currentLevel;
        }
        
        // Increase difficulty (decrease frequency difference)
        // Multiply by 0.85, minimum 0.2 Hz
        frequencyDiff = Math.max(0.2, frequencyDiff * 0.85);
        
    } else {
        // Incorrect guess
        if (retriesLeft > 0) {
            retriesLeft--;
            playBtn.innerHTML = '<span class="icon">▶</span> Next Level';
            currentLevel = Math.max(1, currentLevel - 3);
            statusMessage.textContent = `Incorrect! It was ${isSecondHigher ? 'Higher' : 'Lower'}. Reverted to Level ${currentLevel}.`;
            statusMessage.className = 'status incorrect';
            
            // Recalculate difficulty for the new level
            frequencyDiff = Math.max(0.2, 30 * Math.pow(0.85, currentLevel - 1));
        } else {
            // Game Over
            retriesLeft--;
            isGameOver = true;
            statusMessage.textContent = `Game Over! It was ${isSecondHigher ? 'Higher' : 'Lower'}.`;
            statusMessage.className = 'status incorrect';
            playBtn.innerHTML = '<span class="icon">▶</span> Play Again';
            saveHighScore();
        }
    }
    
    updateDisplay();
}

function updateDisplay() {
    levelDisplay.textContent = currentLevel;
    scoreDisplay.textContent = currentScore;
    retriesDisplay.textContent = Math.max(0, retriesLeft);
    
    // Format difficulty display
    if (frequencyDiff >= 1) {
        diffDisplay.textContent = frequencyDiff.toFixed(1) + ' Hz';
    } else {
        diffDisplay.textContent = frequencyDiff.toFixed(2) + ' Hz';
    }
}

function resetGame() {
    currentLevel = 1;
    highestLevelThisGame = 1;
    currentScore = 0;
    frequencyDiff = 30;
    retriesLeft = 1;
    isGameOver = false;
    updateDisplay();
}

function saveHighScore() {
    if (currentScore === 0 && highestLevelThisGame === 1) return;
    const now = new Date();
    const scoreEntry = {
        score: currentScore,
        level: highestLevelThisGame,
        date: now.toLocaleDateString(),
        time: now.toLocaleTimeString()
    };
    highScores.push(scoreEntry);
    highScores.sort((a, b) => {
        if (b.score === a.score) {
            return b.level - a.level;
        }
        return b.score - a.score;
    });
    highScores = highScores.slice(0, 5); // keep top 5
    localStorage.setItem('pitchAppHighScores', JSON.stringify(highScores));
    renderHighScores();
}

function renderHighScores() {
    if (!highScoreList) return;
    highScoreList.innerHTML = '';
    if (highScores.length === 0) {
        highScoreList.innerHTML = '<li class="status">No high scores yet.</li>';
        return;
    }
    highScores.forEach((entry, index) => {
        const li = document.createElement('li');
        li.className = 'high-score-item';
        li.innerHTML = `
            <div class="score-details">
                <strong>#${index + 1} - Score: ${entry.score}</strong>
                <span>Max Level: ${entry.level}</span>
            </div>
            <div class="score-date">
                <span>${entry.date}</span><br>
                <span>${entry.time}</span>
            </div>
        `;
        highScoreList.appendChild(li);
    });
}

// Event Listeners
playBtn.addEventListener('click', () => {
    if (isGameOver) {
        resetGame();
    }
    if (!isPlaying) {
        playSequence();
    }
});

btnHigher.addEventListener('click', () => {
    handleGuess(true);
});

btnLower.addEventListener('click', () => {
    handleGuess(false);
});

// Initialize Display
updateDisplay();
renderHighScores();
