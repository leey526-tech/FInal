const $ = selector => document.querySelector(selector);

const DAY = 86400000;
const LIFE = 7 * DAY;
const KEY = "unsent-model404-v1";


let data = {
    messages: [],
    released: 0,
    total: 0,
    draft: null
};

try {
    const saved = localStorage.getItem(KEY);

    if (saved) {
        data = JSON.parse(saved);
    }
} catch (error) {
    console.warn(error);
}

function save() {
    try {
        localStorage.setItem(KEY, JSON.stringify(data));
        return true;
    } catch (error) {
        alert("Local memory is unavailable or full.");
        return false;
    }
}

function expire() {

    const oldLength = data.messages.length;

    data.messages = data.messages.filter(message => {
        return Date.now() - message.time < LIFE;
    });

    const removed = oldLength - data.messages.length;

    if (removed > 0) {
        data.released += removed;
        save();
    }
}

expire();


let muted = false;
let audio;
let z = 10;
let selected = null;
let busy = false;
let releasing = false;


function beep(kind = "click") {

    if (muted) return;

    try {
        audio = audio || new (
            window.AudioContext ||
            window.webkitAudioContext
        )();

        audio.resume();

        const oscillator = audio.createOscillator();
        const gain = audio.createGain();

        oscillator.type = "square";

        if (kind === "error") {
            oscillator.frequency.value = 155;
        } else if (kind === "release") {
            oscillator.frequency.value = 260;
        } else {
            oscillator.frequency.value = 620;
        }

        gain.gain.setValueAtTime(
            0.025,
            audio.currentTime
        );

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            audio.currentTime + 0.12
        );

        oscillator.connect(gain);
        gain.connect(audio.destination);

        oscillator.start();
        oscillator.stop(audio.currentTime + 0.13);

    } catch (error) {
        console.warn(error);
    }
}

$("#sound").onclick = function () {

    muted = !muted;

    this.textContent = muted ? "♪ OFF" : "♪ ON";

    beep();
};


$("#enter").onclick = function () {

    $("#login").hidden = true;
    $("#desktop").hidden = false;

    beep();
};


function updateClock() {

    const now = new Date();

    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");

    $("#clock").textContent = hours + ":" + minutes;
}

updateClock();

setInterval(updateClock, 1000);


const apps = {
    compose: ["UNSENT.exe", 570],
    archive: ["Archive", 720],
    released: ["Released.exe", 440],
    readme: ["Readme.txt — Notepad", 510],
    bin: ["Recycle Bin", 420],
    demo: ["Time Simulator", 470]
};



const drawings = [

    // UNSENT.exe

    `<rect x="4" y="7" width="34" height="26" rx="3"/>
     <rect x="9" y="11" width="24" height="13" fill="#aab69a"/>
     <path d="M10 29h22"/>`,

    // Archive

    `<path d="M3 10h14l5 6h17v20H3z"/>
     <path d="M3 18h36"/>`,

    // Released

    `<path d="M8 3h18l8 8v28H8z"/>
     <path d="M13 16h16M13 22h16M13 28h12"/>`,

    // Readme

    `<path d="M8 3h18l8 8v28H8z"/>
     <path d="M13 16h16M13 21h16M13 26h16M13 31h10"/>`,

    // Recycle Bin

    `<path d="M9 12h24l-4 26H13z
              M6 12h30
              M15 6h12
              M17 17v15
              M25 17v15"/>`
];

Object.keys(apps).slice(0, 5).forEach((id, i) => {

    const button = document.createElement("button");

    button.className = "icon";

    let name = apps[id][0];

    if (id === "readme") name = "Readme.txt";
    if (id === "released") name = "Released";

    button.innerHTML = `
        <svg viewBox="0 0 42 42"
             fill="#d4d0c8"
             stroke="#35442c"
             stroke-width="2"
             shape-rendering="crispEdges">

            ${drawings[i]}

        </svg>

        <span>${name}</span>
    `;

    button.onclick = function () {

        document.querySelectorAll(".icon").forEach(icon => {
            icon.classList.remove("selected");
        });

        button.classList.add("selected");

        if (matchMedia("(pointer: coarse)").matches) {
            openApp(id);
        }
    };

    button.ondblclick = function () {
        openApp(id);
    };

    button.onkeydown = function (event) {

        if (event.key === "Enter") {
            event.preventDefault();
            openApp(id);
        }
    };

    $("#icons").append(button);
});


function dialog(title, message, choices) {

    $("#modal-title").textContent = title;
    $("#modal-text").textContent = message;
    $("#choices").replaceChildren();

    choices.forEach(choice => {

        const button = document.createElement("button");

        button.textContent = choice[0];

        button.onclick = function () {

            $("#modal").hidden = true;

            beep();

            choice[1]();
        };

        $("#choices").append(button);
    });

    $("#modal").hidden = false;
}



function focusWindow(win) {

    document.querySelectorAll(".app").forEach(window => {
        window.classList.add("inactive");
    });

    win.classList.remove("inactive");

    z++;

    win.style.zIndex = z;
}


function closeApp(id) {

    const win = $("#app-" + id);

    if (!win) return;

    if (id === "compose" && busy) return;

    function removeWindow() {

        win.remove();

        const task = $("#task-" + id);

        if (task) task.remove();

        beep();
    }

    if (id === "compose") {

        const to = $("#recipient").value;
        const body = $("#message").value;

        if (to || body) {

            dialog(
                "UNSENT.exe",
                "You have an unfinished message. Would you like to keep it?",
                [
                    [
                        "SAVE DRAFT",
                        function () {
                            data.draft = { to, body };
                            if (save()) removeWindow();
                        }
                    ],
                    [
                        "DISCARD",
                        function () {
                            data.draft = null;
                            save();
                            removeWindow();
                        }
                    ],
                    [
                        "CANCEL",
                        function () {}
                    ]
                ]
            );

            return;
        }
    }

    removeWindow();
}

function openApp(id) {

    const existing = $("#app-" + id);

    if (existing) {

        existing.hidden = false;
        focusWindow(existing);

        return;
    }

    const win = document.createElement("section");

    win.className = "window app";
    win.id = "app-" + id;

    win.style.setProperty("--w", apps[id][1] + "px");

    win.innerHTML = `
        <header>
            <span>${apps[id][0]}</span>
            <button class="minimize">_</button>
            <button class="close">×</button>
        </header>

        <div class="body"></div>
    `;

    $("#windows").append(win);

    win.style.left =
        Math.max(6, (innerWidth - win.offsetWidth) / 2) + "px";

    win.style.top = "60px";

    win.onpointerdown = function () {
        focusWindow(win);
    };

    win.querySelector(".minimize").onclick = function () {

        win.hidden = true;
        beep();
    };

    win.querySelector(".close").onclick = function () {
        closeApp(id);
    };

    const header = win.querySelector("header");

    header.onpointerdown = function (event) {

        if (event.target.closest("button")) return;

        header.setPointerCapture(event.pointerId);

        const dx = event.clientX - win.offsetLeft;
        const dy = event.clientY - win.offsetTop;

        header.onpointermove = function (move) {

            const x = Math.max(
                0,
                Math.min(
                    innerWidth - win.offsetWidth,
                    move.clientX - dx
                )
            );

            const y = Math.max(
                0,
                Math.min(
                    innerHeight - 75,
                    move.clientY - dy
                )
            );

            win.style.left = x + "px";
            win.style.top = y + "px";
        };

        header.onpointerup = function () {
            header.onpointermove = null;
        };

        header.onpointercancel = function () {
            header.onpointermove = null;
        };
    };


    const task = document.createElement("button");

    task.id = "task-" + id;
    task.textContent = apps[id][0].split(" —")[0];

    task.onclick = function () {

        win.hidden = !win.hidden;

        if (!win.hidden) {
            focusWindow(win);
        }

        beep();
    };

    $("#tasks").append(task);

    focusWindow(win);

    beep();

    render(id, win.querySelector(".body"));
}


$("#home").onclick = function () {

    document.querySelectorAll(".app").forEach(win => {
        win.hidden = true;
    });

    beep();
};

function render(id, body) {

    if (id === "compose") {

        body.innerHTML = `
            <div class="device">

                <div class="brand">
                    <strong>UNSENT</strong>
                    <small>
                        MODEL 404<br>
                        PERSONAL COMMUNICATOR
                    </small>
                </div>

                <div class="lcd">

                    <div class="top">
                        <span>▂ ▄ ▆ × NO SIGNAL</span>
                        <span>▰ BAT</span>
                    </div>

                    <div id="welcome" class="center">
                        <h2>THE UNSENT</h2>
                        <p>No signal. No recipient. No regrets.</p>
                        <button id="start">START ▸</button>
                    </div>

                    <form id="form" class="compose" hidden>

                        <label>
                            TO:
                            <input id="recipient"
                                   placeholder="Someone..."
                                   autocomplete="off"
                                   required>
                        </label>

                        <label>
                            MESSAGE:
                            <textarea id="message"
                                placeholder="Write what you never sent..."
                                required></textarea>
                        </label>

                    </form>

                    <div id="trans" class="center" hidden>

                        <h2 id="trans-title"></h2>
                        <p id="trans-text"></p>

                        <div class="meter">
                            <i id="trans-bar"></i>
                        </div>

                        <button id="ok" hidden>OK</button>

                    </div>

                </div>

                <div class="keys">
                    <button id="new">NEW</button>
                    <button id="archive-link">ARCHIVE</button>
                    <button id="back">BACK</button>
                    <button id="send">SEND ▸</button>
                </div>

                <div class="device-bottom">
                    <span>••••••••••••</span>
                    <span>OFFLINE COMMUNICATION SYSTEM</span>
                </div>

            </div>
        `;

        if (data.draft) {

            $("#recipient").value = data.draft.to;
            $("#message").value = data.draft.body;
        }

        function compose() {

            if (busy) return;

            $("#welcome").hidden = true;
            $("#trans").hidden = true;
            $("#form").hidden = false;

            $("#recipient").focus();
        }

        $("#start").onclick = compose;

        $("#new").onclick = function () {

            if (busy) return;

            function clear() {

                $("#recipient").value = "";
                $("#message").value = "";

                data.draft = null;

                save();

                compose();
            }

            if ($("#recipient").value || $("#message").value) {

                dialog(
                    "NEW MESSAGE",
                    "Discard the current draft?",
                    [
                        ["DISCARD", clear],
                        ["CANCEL", function () {}]
                    ]
                );

            } else {
                clear();
            }
        };

        $("#archive-link").onclick = function () {
            openApp("archive");
        };

        $("#back").onclick = function () {

            if (busy) return;

            $("#form").hidden = true;
            $("#trans").hidden = true;
            $("#welcome").hidden = false;
        };

        $("#send").onclick = function () {

            if (busy) return;

            if ($("#form").hidden) {
                compose();
                return;
            }

            $("#form").requestSubmit();
        };

        $("#form").onsubmit = function (event) {

            event.preventDefault();

            if (!busy) send();
        };

        $("#ok").onclick = function () {

            compose();
            openApp("archive");
        };
    }


    // ARCHIVE

    else if (id === "archive") {

        body.innerHTML = `
            <div class="toolbar">

                <span>LOCAL MEMORY / INBOX</span>

                <button id="demo-open">
                    TIME SIMULATOR
                </button>

            </div>

            <div class="split lcd">

                <div id="list"></div>
                <div id="viewer"></div>

            </div>

            <div class="status" id="archive-status"></div>
        `;

        $("#demo-open").onclick = function () {
            openApp("demo");
        };

        refreshArchive();
    }


    // RELEASED

    else if (id === "released") {

        body.innerHTML = `
            <div class="report lcd">

                <small>MODEL 404 / SYSTEM REPORT</small>

                <h2 id="count">000</h2>

                <p>MESSAGES RELEASED</p>

                <hr>

                <div id="report-lines"></div>

                <p>Some words exist only to be let go.</p>

            </div>
        `;

        refreshReport();
    }


    // README

    else if (id === "readme") {

        body.innerHTML = `
            <article class="notepad">

                <h2>THE UNSENT / VERSION 1.0</h2>

                <p>
                    A communication device designed
                    not to communicate.
                </p>

                <p>
                    Most messaging apps are designed
                    to send messages. This one is
                    intentionally made not to send them.
                </p>

                <p>
                    Not every message needs to reach someone.
                    Some words exist only to be let go.
                </p>

                <h3>[ INSTRUCTIONS ]</h3>

                <p>
                    01. Open UNSENT.exe.<br>
                    02. Enter a recipient and write a message.<br>
                    03. Press SEND.<br>
                    04. The transmission fails by design.<br>
                    05. Revisit your message in Archive.<br>
                    06. Watch it disappear over seven days.<br>
                    07. Choose LET GO to release it earlier.
                </p>

                <h3>[ LOCAL MEMORY ]</h3>

                <p>
                    Messages and saved drafts stay in this
                    browser, not on a server.
                </p>

                <p>
                    Messages are not encrypted. Anyone with
                    access to this browser may access them.
                    Expired messages are removed while the
                    application runs or on the next visit.
                </p>

                <p>
                    The time simulator uses fictional text.
                    It never changes your real messages.
                </p>

                <p>
                    NO SIGNAL.<br>
                    NO RECIPIENT.<br>
                    NO REGRETS.
                </p>

            </article>
        `;
    }


    // RECYCLE BIN

    else if (id === "bin") {

        body.innerHTML = `
            <div class="bin lcd">

                <h2>ERROR 404</h2>

                <p>
                    The memories you are looking for
                    no longer exist.
                </p>

                <small>
                    NO RECOVERABLE DATA IN THIS APP.
                </small>

            </div>

            <div class="status">
                0 object(s) / 0 KB
            </div>
        `;
    }


    // TIME SIMULATOR

    else if (id === "demo") {

        body.innerHTML = `
            <div class="demo lcd">

                <div class="toolbar">
                    <span>SIMULATION ONLY</span>
                    <span id="demo-day"></span>
                </div>

                <div class="message" id="demo-text"></div>

                <div class="meter">
                    <i id="demo-bar"></i>
                </div>

                <label for="range">
                    TIME SIMULATION
                </label>

                <input id="range"
                       type="range"
                       min="0"
                       max="7"
                       step="1"
                       value="0">

                <div class="toolbar">
                    <span>DAY 0</span>
                    <span>DAY 3</span>
                    <span>DAY 7</span>
                </div>

                <small>
                    Sample data only.
                    Your archive is unchanged.
                </small>

            </div>
        `;

        $("#range").oninput = demo;

        demo();
    }
}


// ========================================
// TRANSMISSION FAILED ANIMATION
// ========================================

function send() {

    const to = $("#recipient").value.trim();
    const body = $("#message").value;

    if (!to || !body.trim()) return;

    busy = true;

    $("#form").hidden = true;
    $("#welcome").hidden = true;
    $("#trans").hidden = false;
    $("#ok").hidden = true;

    $("#trans-title").textContent = "TRANSMITTING...";

    $("#trans-text").textContent =
        "Searching for signal...";

    $("#trans-bar").style.width = "0%";

    let progress = 0;

    const timer = setInterval(function () {

        progress += 10;

        $("#trans-bar").style.width = progress + "%";

        if (progress >= 100) {

            clearInterval(timer);

            $("#trans-title").textContent = "ERROR 404";

            $("#trans-text").textContent =
                "Recipient not found.";

            beep("error");

            setTimeout(function () {

                const message = {

                    id: Date.now() + "-" + Math.random(),

                    to: to,

                    body: body,

                    time: Date.now()
                };

                data.messages.unshift(message);

                data.total++;

                data.draft = null;

                const stored = save();

                selected = message.id;

                $("#recipient").value = "";
                $("#message").value = "";

                $("#trans-title").textContent =
                    "MESSAGE ARCHIVED";

                $("#trans-text").textContent = stored
                    ? "Your message will disappear in 7 days."
                    : "Session only: local storage failed.";

                $("#ok").hidden = false;

                busy = false;

                refreshArchive();
                refreshReport();

            }, 900);
        }

    }, 110);
}


// ========================================
// MESSAGE AGE
// ========================================

function age(message) {

    const elapsed = Date.now() - message.time;

    return Math.max(
        0,
        Math.min(1, elapsed / LIFE)
    );
}


function fade(text, progress) {

    return Array.from(text).map((letter, index) => {

        const number =
            ((index * 73 + 19) % 101) / 101;

        if (/\s/.test(letter)) {
            return letter;
        }

        if (number >= progress * 0.88) {
            return letter;
        }

        return " ";

    }).join("");
}


function remaining(message) {

    const hours = Math.max(
        0,
        Math.ceil(
            (message.time + LIFE - Date.now()) / 3600000
        )
    );

    const days = Math.floor(hours / 24);

    return days + "D " + hours % 24 + "H LEFT";
}

function refreshArchive() {

    if (!$("#list") || releasing) return;

    expire();

    const list = $("#list");
    const viewer = $("#viewer");

    list.replaceChildren();
    viewer.replaceChildren();

    if (!data.messages.some(m => m.id === selected)) {
        selected = data.messages[0]?.id;
    }

    data.messages.forEach(message => {

        const button = document.createElement("button");

        button.className = "mail";

        if (message.id === selected) {
            button.classList.add("active");
        }

        const title = document.createElement("span");

        title.textContent = fade(
            message.to,
            age(message)
        );

        title.style.opacity = 1 - age(message);

        const meta = document.createElement("small");

        meta.textContent =
            new Date(message.time).toLocaleDateString()
            + " / "
            + remaining(message);

        button.append(title, meta);

        button.onclick = function () {

            selected = message.id;

            refreshArchive();

            beep();
        };

        list.append(button);
    });

    $("#archive-status").textContent =
        data.messages.length + " MESSAGE(S) / LOCAL MEMORY";


    // EMPTY ARCHIVE

    const message = data.messages.find(
        m => m.id === selected
    );

    if (!message) {

        list.textContent = "INBOX EMPTY";

        viewer.textContent =
            "No messages waiting to be released.";

        return;
    }


    // MESSAGE VIEWER

    const heading = document.createElement("strong");

    heading.textContent =
        "TO: " + fade(message.to, age(message));

    heading.style.opacity = 1 - age(message);

    const text = document.createElement("p");

    text.className = "message";

    text.textContent = fade(
        message.body,
        age(message)
    );

    text.style.opacity = 1 - age(message);


    // REMAINING TIME BAR

    const meter = document.createElement("div");

    meter.className = "meter";

    const bar = document.createElement("i");

    bar.style.width =
        (1 - age(message)) * 100 + "%";

    meter.append(bar);

    const info = document.createElement("p");

    info.textContent = remaining(message);


    // BACK BUTTON

    const back = document.createElement("button");

    back.textContent = "BACK";

    back.onclick = function () {

        viewer.textContent = "Select a message.";
    };


    // DELETE BUTTON

    const del = document.createElement("button");

    del.textContent = "DELETE";

    del.onclick = function () {

        dialog(
            "RELEASE MESSAGE",
            "Are you ready to let this message go?",
            [
                [
                    "LET GO",

                    function () {

                        releasing = true;

                        text.classList.add("releasing");

                        heading.classList.add("releasing");

                        del.disabled = true;

                        beep("release");

                        setTimeout(function () {

                            if (data.messages.some(
                                m => m.id === message.id
                            )) {

                                data.messages =
                                    data.messages.filter(
                                        m => m.id !== message.id
                                    );

                                data.released++;

                                save();
                            }

                            releasing = false;

                            refreshArchive();
                            refreshReport();

                        }, 1800);
                    }
                ],

                [
                    "NOT YET",
                    function () {}
                ]
            ]
        );
    };

    viewer.append(
        heading,
        text,
        meter,
        info,
        back,
        del
    );
}



function refreshReport() {

    if (!$("#count")) return;

    $("#count").textContent =
        String(data.released).padStart(3, "0");

    const rows = [

        ["SYSTEM STATUS", "NORMAL"],

        ["TOTAL MESSAGES WRITTEN", data.total],

        ["CURRENTLY ARCHIVED", data.messages.length],

        ["MESSAGES RELEASED", data.released],

        ["RECOVERABLE RELEASED DATA", "0 IN APP"]
    ];

    $("#report-lines").replaceChildren();

    rows.forEach(row => {

        const line = document.createElement("div");

        line.className = "report-line";

        const label = document.createElement("span");

        const value = document.createElement("strong");

        label.textContent = row[0];

        value.textContent = row[1];

        line.append(label, value);

        $("#report-lines").append(line);
    });
}


// ========================================
// TIME SIMULATOR
// ========================================

function demo() {

    const day = Number($("#range").value);

    const progress = day / 7;

    const sample = `TO: SOMEONE

There are so many things I never got to tell you.

Maybe these words do not need to reach you.

Maybe I just need to let go.`;

    $("#demo-day").textContent =
        "DAY " + day + " / 7";

    if (day === 7) {

        $("#demo-text").textContent =
            "MESSAGE RELEASED.";

        $("#demo-text").style.opacity = 1;

    } else {

        $("#demo-text").textContent =
            fade(sample, progress);

        $("#demo-text").style.opacity =
            1 - progress;
    }

    $("#demo-bar").style.width =
        (1 - progress) * 100 + "%";
}


setInterval(function () {

    expire();

    refreshReport();

    if ($("#viewer") && !releasing) {

        const message = data.messages.find(
            m => m.id === selected
        );

        if (!message) {

            refreshArchive();

            return;
        }

        const text = $("#viewer .message");

        if (text) {

            text.textContent =
                fade(message.body, age(message));

            text.style.opacity =
                1 - age(message);

            const heading = $("#viewer strong");

            heading.textContent =
                "TO: " + fade(message.to, age(message));

            heading.style.opacity =
                1 - age(message);

            $("#viewer .meter i").style.width =
                (1 - age(message)) * 100 + "%";

            $("#viewer .meter + p").textContent =
                remaining(message);
        }

        document.querySelectorAll(".mail").forEach((row, i) => {

            const item = data.messages[i];

            if (!item) {
                refreshArchive();
                return;
            }

            row.querySelector("span").textContent =
                fade(item.to, age(item));

            row.querySelector("span").style.opacity =
                1 - age(item);

            row.querySelector("small").textContent =
                new Date(item.time).toLocaleDateString()
                + " / "
                + remaining(item);
        });

        if (document.querySelectorAll(".mail").length
            !== data.messages.length) {

            refreshArchive();
        }
    }

}, 10000);



window.addEventListener("resize", function () {

    document.querySelectorAll(".app").forEach(win => {

        win.style.left = Math.max(
            0,
            Math.min(
                win.offsetLeft,
                innerWidth - win.offsetWidth
            )
        ) + "px";

        win.style.top = Math.max(
            0,
            Math.min(
                win.offsetTop,
                innerHeight - 75
            )
        ) + "px";
    });
});
