// ==========================================
// THE MANOR (Graphical Point & Click)
// ENGINE CORE
// ==========================================

// --- STATE MANAGEMENT ---
let gameState = {
    inventory: [], // Array of item IDs
    activeItem: null, // Currently selected item
    currentScene: null,
    flags: {
        foyerDoorUnlocked: false,
        basementUnlocked: false,
        stairsCleared: false,
        bedroomUnlocked: false,
        readNote: false,
        greenhouseVisited: false,
        portraitEncountered: false
    },
    audioCtx: null,
    bgmOsc: null,
    mainBgmGain: null
};

// --- DOM CACHE ---
const viewport = document.getElementById('viewport');
const sceneBg = document.getElementById('scene-bg');
const hotspotsContainer = document.getElementById('hotspots-container');
const flashlightMask = document.getElementById('flashlight-mask');
const dialogueBox = document.getElementById('dialogue-box');
const dialogueText = document.getElementById('dialogue-text');
const invSlots = document.querySelectorAll('.inv-slot');
const activeItemSpan = document.querySelector('#active-item-label span');

let dialogueTimeout;

// ==========================================
// CONTENT: ITEMS
// ==========================================
// Maps item IDs to Display Icons & Names
const ITEMS = {
    'key_rusty': { icon: '🗝️', name: 'Rusty Key' },
    'key_chamber': { icon: '<img src="item_key_chamber.png" class="inv-img">', name: 'Brass Chamber Key' },
    'flashlight': { icon: '🔦', name: 'Heavy Flashlight' },
    'note_torn': { icon: '📄', name: 'Torn Note' },
    'crowbar': { icon: '<img src="item_crowbar.png" class="inv-img">', name: 'Iron Crowbar' }
};

// ==========================================
// CONTENT: SCENES (THE WORLD TREE)
// ==========================================
const SCENES = {
    'porch': {
        cssClass: 'scene-porch', // Maps to CSS backgrounds
        isDark: false,
        ambientFreq: 150, // Audible rumble
        onEnter: () => { showDialogue("The rain is hammering down. You made it to the porch."); },
        hotspots: [
            {
                bounds: { left: '30%', top: '20%', width: '40%', height: '60%' }, // The Front Door
                cursor: 'pointer',
                evalClick: () => {
                    if (gameState.flags.foyerDoorUnlocked) {
                        changeScene('foyer');
                    } else if (gameState.activeItem === 'key_rusty') {
                        playFoley('unlock');
                        gameState.flags.foyerDoorUnlocked = true;
                        showDialogue("The rusty key turns with a harsh scrape. The door is unlocked.");
                        consumeItem('key_rusty');
                    } else {
                        playFoley('locked');
                        showDialogue("The heavy oak door is locked tight. The wood feels strangely warm to the touch.");
                    }
                }
            },
            {
                bounds: { left: '75%', top: '60%', width: '15%', height: '20%' }, // A flowerpot
                cursor: 'help',
                evalClick: () => {
                    if (!gameState.inventory.includes('key_rusty') && !gameState.flags.foyerDoorUnlocked) {
                        pickupItem('key_rusty');
                        showDialogue("You found a rusty key hidden beneath the dead soil of the flowerpot.");
                    } else {
                        showDialogue("Just a smashed terra-cotta pot filled with dead, black roots.");
                    }
                }
            }
        ]
    },
    'foyer': {
        cssClass: 'scene-foyer',
        isDark: true, // Requires flashlight mechanic
        ambientFreq: 220, // Higher dread pitch
        onEnter: () => {
            playFoley('door_slam');
            showDialogue("The door slams shut behind you. The air inside smells of copper and dust.");
        },
        hotspots: [
            {
                bounds: { left: '40%', top: '10%', width: '20%', height: '50%' }, // Staircase UP
                cursor: 'pointer',
                evalClick: () => { 
                    if (gameState.flags.stairsCleared) {
                        changeScene('hallway');
                    } else if (gameState.activeItem === 'crowbar') {
                        playFoley('door_slam');
                        gameState.flags.stairsCleared = true;
                        showDialogue("You pry the heavy debris apart with the crowbar. The path upstairs is clear.");
                    } else {
                        showDialogue("The stairs leading up are blocked by heavy, collapsed wooden beams. You need something to pry them apart."); 
                    }
                }
            },
            {
                bounds: { left: '10%', top: '30%', width: '20%', height: '60%' }, // Door Left (Kitchen)
                cursor: 'pointer',
                evalClick: () => { changeScene('kitchen'); }
            },
            {
                bounds: { left: '70%', top: '30%', width: '20%', height: '60%' }, // Door Right (Basement)
                cursor: 'pointer',
                evalClick: () => {
                    if(gameState.flags.basementUnlocked) {
                        changeScene('basement');
                    } else {
                        // Open padlock puzzle
                        document.getElementById('puzzle-padlock').classList.remove('hidden');
                    }
                }
            },
            {
                bounds: { left: '50%', top: '80%', width: '50%', height: '20%' }, // Go back outside
                cursor: 'pointer',
                evalClick: () => { showDialogue("The handle won't budge. You are locked in."); playFoley('locked'); }
            }
        ]
    },
    'kitchen': {
        cssClass: 'scene-kitchen',
        isDark: true,
        ambientFreq: 300,
        onEnter: () => { showDialogue("The kitchen. Dishes are still in the sink. The stove is somehow still slightly warm."); },
        hotspots: [
            {
                bounds: { left: '30%', top: '40%', width: '60px', height: '50px' }, // Bloody Note on table
                cursor: 'help',
                cssText: 'transform: rotate(-12deg); filter: drop-shadow(2px 2px 4px rgba(0,0,0,0.9)); transition: filter 0.3s;',
                innerHTML: `<svg viewBox="0 0 100 80" xmlns="http://www.w3.org/2000/svg">
                    <path d="M5,5 L92,8 L95,60 L75,70 L40,75 L8,65 L2,35 Z" fill="#cfc2ab" opacity="0.8"/>
                    <circle cx="30" cy="30" r="12" fill="#610202" opacity="0.9"/>
                    <circle cx="45" cy="45" r="8" fill="#610202" opacity="0.8"/>
                    <circle cx="65" cy="25" r="4" fill="#610202" opacity="0.9"/>
                    <path d="M30,30 Q45,20 50,50" stroke="#610202" stroke-width="4" fill="none" opacity="0.8"/>
                </svg>`,
                evalClick: () => {
                    gameState.flags.readNote = true;
                    document.getElementById('puzzle-note').classList.remove('hidden');
                }
            },
            {   
                bounds: { left: '10%', top: '10%', width: '15%', height: '20%' }, // Go back
                cursor: 'pointer',
                evalClick: () => { changeScene('foyer'); }
            },
            {
                bounds: { left: '80%', top: '30%', width: '15%', height: '50%' }, // Door to Greenhouse
                cursor: 'pointer',
                evalClick: () => { changeScene('greenhouse'); }
            }
        ]
    },
    'greenhouse': {
        cssClass: 'scene-greenhouse',
        isDark: false,
        ambientFreq: 250,
        onEnter: () => { 
            gameState.flags.greenhouseVisited = true;
            showDialogue("A glass greenhouse overgrown with dead, twisting vines. The moonlight is freezing."); 
        },
        hotspots: [
            {
                bounds: { left: '50%', top: '60%', width: '20%', height: '15%' }, // Crowbar
                cursor: 'help',
                evalClick: () => {
                    if (!gameState.inventory.includes('crowbar') && !gameState.flags.stairsCleared) {
                        pickupItem('crowbar');
                        showDialogue("You pick up the heavy iron crowbar. It feels like a weapon.");
                    } else {
                        showDialogue("Just some shattered terra-cotta planters and dead roots.");
                    }
                }
            },
            {   
                bounds: { left: '10%', top: '80%', width: '20%', height: '20%' }, // Go back
                cursor: 'pointer',
                evalClick: () => { changeScene('kitchen'); }
            }
        ]
    },
    'basement': {
        cssClass: 'scene-basement',
        isDark: true,
        ambientFreq: 110, // Audible low pitch
        onEnter: () => {
            playFoley('stairs_creak');
            showDialogue("It's freezing down here. And that smell...");
        },
        hotspots: [
            {
                bounds: { left: '40%', top: '30%', width: '20%', height: '40%' }, // The Dirt Pile
                cursor: 'help',
                evalClick: () => { 
                    if (!gameState.inventory.includes('key_chamber') && !gameState.flags.bedroomUnlocked) {
                        pickupItem('key_chamber');
                        showDialogue("Deep in the dirt, you unearth a heavy Brass Chamber Key. It feels icy cold.");
                    } else {
                        showDialogue("There is nothing else in the dirt. Just old bones.");
                    }
                }
            },
            {   
                bounds: { left: '40%', top: '80%', width: '20%', height: '20%' }, // Go back up
                cursor: 'pointer',
                evalClick: () => { changeScene('foyer'); }
            }
        ]
    },
    'hallway': {
        cssClass: 'scene-hallway',
        isDark: true,
        ambientFreq: 280,
        onEnter: () => { showDialogue("A long, oppressive hallway. A large portrait stares down at you."); },
        hotspots: [
            {
                bounds: { left: '35%', top: '20%', width: '20%', height: '40%' }, // Portrait
                cursor: 'help',
                evalClick: () => {
                    showDialogue("The eyes... they're following the light. The paint feels wet.");
                },
                onEnter: () => {
                    if (gameState.flags.portraitEncountered) return;
                    gameState.portraitTimer = setTimeout(() => {
                        gameState.flags.portraitEncountered = true;
                        playFoley('jumpscare');
                        showDialogue("THE PAINTING IS SCREAMING!");
                        document.body.style.filter = 'invert(1) contrast(3)';
                        
                        document.getElementById('jumpscare-layer').classList.remove('hidden');
                        document.getElementById('scare-img').classList.add('scare-zoom');

                        setTimeout(() => {
                            document.body.style.filter = '';
                            document.getElementById('jumpscare-layer').classList.add('hidden');
                            document.getElementById('scare-img').classList.remove('scare-zoom');
                        }, 500);
                    }, 2000);
                },
                onLeave: () => {
                    clearTimeout(gameState.portraitTimer);
                }
            },
            {
                bounds: { left: '70%', top: '30%', width: '20%', height: '50%' }, // Bedroom Door
                cursor: 'pointer',
                evalClick: () => {
                    if (gameState.flags.bedroomUnlocked) {
                        changeScene('bedroom');
                    } else if (gameState.activeItem === 'key_chamber') {
                        playFoley('unlock');
                        gameState.flags.bedroomUnlocked = true;
                        showDialogue("The brass key turns. The master bedroom is unlocked.");
                        consumeItem('key_chamber');
                    } else {
                        playFoley('locked');
                        showDialogue("The heavy door to the master bedroom is locked tight.");
                    }
                }
            },
            {   
                bounds: { left: '40%', top: '80%', width: '20%', height: '20%' }, // Go back down
                cursor: 'pointer',
                evalClick: () => { changeScene('foyer'); }
            }
        ]
    },
    'bedroom': {
        cssClass: 'scene-bedroom',
        isDark: true,
        ambientFreq: 150,
        onEnter: () => { 
            showDialogue("The Master Bedroom. Dust dances in the moonlight. Something is very wrong here."); 
        },
        hotspots: [
            {
                bounds: { left: '30%', top: '40%', width: '40%', height: '40%' }, // Bed / Climax
                cursor: 'help',
                evalClick: () => { triggerClimax(); }
            }
        ]
    }
};

// ==========================================
// CORE ENGINE LOGIC
// ==========================================

let introAudioCtx;

function startIntro() {
    document.getElementById('start-screen').classList.remove('active');
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('intro-screen').classList.remove('hidden');
    playIntroMusic();
}

function startGameplay() {
    if(introAudioCtx) introAudioCtx.close();
    document.getElementById('intro-screen').classList.add('hidden');
    viewport.classList.remove('hidden');
    initAudio();
    changeScene('porch');
}

function playIntroMusic() {
    introAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    // Simple melancholic piano loop (A minor)
    const notes = [440, 523.25, 659.25, 880, 659.25, 523.25];
    let noteIndex = 0;
    
    setInterval(() => {
        if(!introAudioCtx || introAudioCtx.state === 'closed') return;
        const now = introAudioCtx.currentTime;
        const osc = introAudioCtx.createOscillator();
        const gain = introAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = notes[noteIndex] * 0.5; // pitch down an octave
        
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.3, now + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 2);
        
        osc.connect(gain);
        gain.connect(introAudioCtx.destination);
        osc.start(now);
        osc.stop(now + 2.5);
        
        noteIndex = (noteIndex + 1) % notes.length;
    }, 1000);
}

function changeScene(sceneId) {
    if (!SCENES[sceneId]) return;
    const scene = SCENES[sceneId];
    gameState.currentScene = sceneId;
    
    // Clear old hotspots
    hotspotsContainer.innerHTML = '';
    
    // Set Visuals
    sceneBg.className = '';
    sceneBg.classList.add(scene.cssClass);
    
    // Handly Flashlight
    if (scene.isDark) {
        flashlightMask.classList.remove('hidden');
    } else {
        flashlightMask.classList.add('hidden');
    }
    
    // Create new hotspots
    scene.hotspots.forEach(hs => {
        const div = document.createElement('div');
        div.className = 'hotspot';
        div.style.left = hs.bounds.left;
        div.style.top = hs.bounds.top;
        div.style.width = hs.bounds.width;
        div.style.height = hs.bounds.height;
        div.style.cursor = hs.cursor;
        if (hs.cssText) div.style.cssText += hs.cssText;
        if (hs.innerHTML) div.innerHTML = hs.innerHTML;
        div.onclick = hs.evalClick;
        if (hs.onEnter) div.onmouseenter = hs.onEnter;
        if (hs.onLeave) div.onmouseleave = hs.onLeave;
        hotspotsContainer.appendChild(div);
    });
    
    // Fire entry logic
    if (scene.onEnter) scene.onEnter();

    // Shadow Follower Logic
    if (scene.isDark && Math.random() > 0.4 && sceneId !== 'bedroom') {
        spawnFollower();
    } else {
        removeFollower();
    }
}

function spawnFollower() {
    let follower = document.getElementById('the-follower');
    if (!follower) {
        follower = document.createElement('div');
        follower.id = 'the-follower';
        follower.innerHTML = `<svg viewBox="0 0 100 200" style="width:100%; height:100%;"><path d="M 50 10 C 20 10, 10 50, 30 90 C 20 140, 10 190, 40 190 C 60 190, 80 140, 70 90 C 90 50, 80 10, 50 10 Z" fill="black" opacity="0.9" filter="blur(6px)"/></svg>`;
        follower.style.position = 'absolute';
        follower.style.width = '150px';
        follower.style.height = '300px';
        follower.style.zIndex = '5';
        follower.style.pointerEvents = 'none';
        sceneBg.appendChild(follower);
        viewport.addEventListener('mousemove', checkFollowerDistance);
    }
    follower.style.left = (Math.random() > 0.5 ? '10%' : '80%');
    follower.style.top = (20 + Math.random() * 40) + '%';
    follower.classList.remove('hidden');
}

function removeFollower() {
    const follower = document.getElementById('the-follower');
    if(follower) follower.classList.add('hidden');
}

function checkFollowerDistance(e) {
    const follower = document.getElementById('the-follower');
    if (!follower || follower.classList.contains('hidden')) return;
    
    const rect = follower.getBoundingClientRect();
    const cx = rect.left + rect.width/2;
    const cy = rect.top + rect.height/2;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
    
    if (dist < 180) { // flashlight beam is roughly 120-150px radius
        follower.classList.add('hidden');
        playFoley('whip');
    }
}

function showDialogue(text) {
    dialogueBox.classList.remove('hidden');
    dialogueText.innerText = text;
    
    clearTimeout(dialogueTimeout);
    dialogueTimeout = setTimeout(() => {
        dialogueBox.classList.add('hidden');
    }, 4000);
}

// --- FLASHLIGHT MOUSE TRACKING ---
viewport.addEventListener('mousemove', (e) => {
    if (!flashlightMask.classList.contains('hidden')) {
        const rect = viewport.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        // Move the center of the radial gradient to mouse X/Y
        flashlightMask.style.background = `radial-gradient(circle 120px at ${x}px ${y}px, transparent 20%, rgba(0,0,0,0.95) 100%, black 100%)`;
    }
});

// ==========================================
// INVENTORY LOGIC
// ==========================================

function pickupItem(itemId) {
    if (gameState.inventory.length >= 5) {
        showDialogue("My pockets are full.");
        return;
    }
    gameState.inventory.push(itemId);
    playFoley('pickup');
    renderInventory();
}

function consumeItem(itemId) {
    const idx = gameState.inventory.indexOf(itemId);
    if (idx > -1) {
        gameState.inventory.splice(idx, 1);
        if (gameState.activeItem === itemId) selectItem(null); // deselect
        renderInventory();
    }
}

function renderInventory() {
    invSlots.forEach((slot, index) => {
        slot.innerHTML = '';
        slot.classList.remove('active-item', 'empty');
        slot.onclick = null;
        
        if (index < gameState.inventory.length) {
            const itemId = gameState.inventory[index];
            slot.innerHTML = ITEMS[itemId].icon;
            slot.title = ITEMS[itemId].name;
            slot.onclick = () => selectItem(itemId);
            
            if (gameState.activeItem === itemId) {
                slot.classList.add('active-item');
            }
        } else {
            slot.classList.add('empty');
        }
    });

    if (gameState.activeItem) {
        activeItemSpan.innerText = ITEMS[gameState.activeItem].name;
    } else {
        activeItemSpan.innerText = "Nothing";
    }
}

function selectItem(itemId) {
    if (gameState.activeItem === itemId) {
        gameState.activeItem = null; // deselect
    } else {
        gameState.activeItem = itemId;
    }
    renderInventory();
}

// ==========================================
// LOGIC PUZZLES (Dials)
// ==========================================
let padlockVals = [0, 0, 0, 0];
const padlockSolution = [1, 8, 9, 4]; // Clue: Death year on note

document.querySelectorAll('.dial-btn').forEach(btn => {
    btn.onclick = (e) => {
        const dialIdx = parseInt(e.target.getAttribute('data-dial'));
        let dir = e.target.classList.contains('up') ? 1 : -1;
        
        padlockVals[dialIdx] += dir;
        if (padlockVals[dialIdx] > 9) padlockVals[dialIdx] = 0;
        if (padlockVals[dialIdx] < 0) padlockVals[dialIdx] = 9;
        
        document.getElementById(`dial-${dialIdx}`).innerText = padlockVals[dialIdx];
        playFoley('click');
    };
});

document.getElementById('padlock-try').onclick = () => {
    if (padlockVals.join('') === padlockSolution.join('')) {
        playFoley('unlock');
        gameState.flags.basementUnlocked = true;
        document.getElementById('puzzle-padlock').classList.add('hidden');
        showDialogue("The heavy padlock clanks to the floor. The basement is open.");
        changeScene('basement');
    } else {
        playFoley('locked');
        showDialogue("It won't budge. Incorrect combination.");
    }
};

// Puzzle Close buttons
document.querySelectorAll('.puzzle-close').forEach(btn => {
    btn.onclick = (e) => {
        e.target.closest('.puzzle-overlay').classList.add('hidden');
    }
});

// ==========================================
// AUDIO SYSTEM (Web Audio API)
// ==========================================

function initAudio() {
    if(!gameState.audioCtx) {
        gameState.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        // Creepy Music Box Melody (E minor arpeggios, dissonance)
        const notes = [
            { f: 659.25, d: 0.5 }, // E5
            { f: 523.25, d: 0.5 }, // C5
            { f: 493.88, d: 1.0 }, // B4
            { f: 523.25, d: 0.5 }, // C5
            { f: 659.25, d: 0.5 }, // E5
            { f: 466.16, d: 1.5 }, // Bb4 (Dissonant)
            { f: 493.88, d: 2.0 }, // B4 
            { f: 0, d: 1.0 }       // Rest
        ];
        
        let noteIndex = 0;
        let nextNoteTime = gameState.audioCtx.currentTime + 0.5;
        
        function scheduleMelody() {
            // Schedule ahead by 0.1 seconds
            while (nextNoteTime < gameState.audioCtx.currentTime + 0.1) {
                const note = notes[noteIndex];
                
                if (note.f > 0) {
                    const osc = gameState.audioCtx.createOscillator();
                    const gain = gameState.audioCtx.createGain();
                    
                    osc.type = 'sine'; // Music box sound
                    osc.frequency.value = note.f;
                    
                    gain.gain.setValueAtTime(0, nextNoteTime);
                    gain.gain.linearRampToValueAtTime(0.2, nextNoteTime + 0.05); // sharp attack
                    gain.gain.exponentialRampToValueAtTime(0.001, nextNoteTime + note.d * 1.5); // long decay
                    
                    osc.connect(gain);
                    gain.connect(gameState.audioCtx.destination);
                    
                    osc.start(nextNoteTime);
                    osc.stop(nextNoteTime + note.d * 1.5);
                }
                
                nextNoteTime += note.d;
                noteIndex = (noteIndex + 1) % notes.length;
            }
            // Poll for next scheduling window
            setTimeout(scheduleMelody, 50);
        }
        
        scheduleMelody();
    }
}

function playFoley(type) {
    if(!gameState.audioCtx) return;
    const osc = gameState.audioCtx.createOscillator();
    const gainNode = gameState.audioCtx.createGain();
    const now = gameState.audioCtx.currentTime;
    
    if (type === 'unlock') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.linearRampToValueAtTime(1000, now + 0.1);
        gainNode.gain.setValueAtTime(0.5, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    } else if (type === 'locked') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        gainNode.gain.setValueAtTime(0.3, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    } else if (type === 'click') {
        // Rusty grinding metal utilizing a white noise AudioBuffer + Lowpass Filter
        const bufferSize = gameState.audioCtx.sampleRate * 0.3; // 0.3 seconds
        const buffer = gameState.audioCtx.createBuffer(1, bufferSize, gameState.audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1; // white noise
        }
        
        const noise = gameState.audioCtx.createBufferSource();
        noise.buffer = buffer;
        
        const filter = gameState.audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 600; // Muffled rust scrape
        
        gainNode.gain.setValueAtTime(2.0, now); // boost volume for rust
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        
        noise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(gameState.audioCtx.destination);
        
        noise.start(now);
        return; // Skip standard oscillator path
    } else if (type === 'pickup') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(500, now);
        osc.frequency.linearRampToValueAtTime(600, now + 0.1);
        gainNode.gain.setValueAtTime(0.3, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    } else if (type === 'stairs_creak') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.linearRampToValueAtTime(50, now + 1.5);
        gainNode.gain.setValueAtTime(0.4, now);
        gainNode.gain.linearRampToValueAtTime(0.01, now + 1.5);
    } else if (type === 'door_slam') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.exponentialRampToValueAtTime(10, now + 0.3);
        gainNode.gain.setValueAtTime(1, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
    } else if (type === 'whip') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(3000, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.15);
        gainNode.gain.setValueAtTime(0.8, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    } else if (type === 'jumpscare') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(2000, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 1.5);
        gainNode.gain.setValueAtTime(1, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 2);
    }
    
    osc.connect(gainNode);
    gainNode.connect(gameState.audioCtx.destination);
    osc.start();
    osc.stop(now + 2);
}

// ==========================================
// SCRIBE FINAL TERROR CLIMAX
// ==========================================
function triggerClimax() {
    // Lock controls
    document.getElementById('hotspots-container').style.pointerEvents = 'none';
    
    // Build tension
    if (gameState.bgmOsc) {
        gameState.bgmOsc.frequency.linearRampToValueAtTime(300, gameState.audioCtx.currentTime + 2);
    }
    showDialogue("Something is forming in the dark...");
    
    setTimeout(() => {
        playFoley('jumpscare');
        document.getElementById('jumpscare-layer').classList.remove('hidden');
        document.getElementById('scare-img').classList.add('scare-zoom');
        
        setTimeout(() => {
            // Fake crash
            document.body.innerHTML = "<h1 style='color:red; text-align:center; padding-top:20%'>YOU BELONG TO THE MANOR NOW.</h1>";
        }, 1500);

    }, 2500);
}

// Setup Event Listeners
document.getElementById('start-btn').addEventListener('click', startIntro);
document.getElementById('continue-intro-btn').addEventListener('click', startGameplay);
