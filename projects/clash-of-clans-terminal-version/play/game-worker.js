const runtimeUrl = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
const gameKeys = new Set('wasd jklioptyuzxcmn');
const maxQueuedKeys = 4;
let runtimePromise;
let session;

function sendState(state, detail = {}) {
  self.postMessage({ type: 'state', state, ...detail });
}

async function fetchGameFile(filename) {
  const response = await fetch(new URL(filename, self.location.href));
  if (!response.ok) {
    throw new Error(`Could not load ${filename} (${response.status}).`);
  }
  return response;
}

async function loadRuntime() {
  const [archive, entry] = await Promise.all([
    fetchGameFile('game-source.zip').then(response => response.arrayBuffer()),
    fetchGameFile('browser_game.py').then(response => response.text()),
  ]);
  if (typeof self.loadPyodide !== 'function') {
    importScripts(`${runtimeUrl}pyodide.js`);
  }
  const runtime = await self.loadPyodide({ indexURL: runtimeUrl });
  runtime.FS.mkdirTree('/game');
  runtime.unpackArchive(archive, 'zip', { extractDir: '/game' });
  runtime.FS.writeFile('/game/browser_game.py', entry);
  runtime.runPython("import sys\nsys.path.insert(0, '/game')\nfrom browser_game import play");
  return runtime;
}

function getRuntime() {
  if (!runtimePromise) {
    runtimePromise = loadRuntime().catch(error => {
      runtimePromise = undefined;
      throw error;
    });
  }
  return runtimePromise;
}

self.browserReadKey = function () {
  const game = session;
  if (!game || game.stopped) return Promise.resolve('!');
  if (game.keys.length) return Promise.resolve(game.keys.shift());

  return new Promise(resolve => {
    function finish(key) {
      clearTimeout(timer);
      game.finishInput = null;
      resolve(key);
    }
    const timer = setTimeout(() => finish(''), 1000);
    game.finishInput = finish;
  });
};

self.browserDelay = function (seconds) {
  return new Promise(resolve => setTimeout(resolve, seconds * 1000));
};

self.browserRender = function (text) {
  if (!session || session.stopped) return;
  const level = text.match(/^level_([123])\r?$/m);
  if (level) session.level = Number(level[1]);
  self.postMessage({ type: 'frame', text, level: session.level });
};

async function startGame(hero) {
  if (session || (hero !== 'k' && hero !== 'q')) return;

  const game = { keys: [], playing: false, stopped: false, finishInput: null, level: 1 };
  session = game;
  sendState('loading');
  try {
    const runtime = await getRuntime();
    if (session !== game) return;
    runtime.globals.set('browser_hero', hero);
    game.playing = true;
    sendState('playing');
    const result = await runtime.runPythonAsync('await play(browser_hero)');
    if (game.stopped || result === 'stopped') {
      sendState('stopped');
    } else if (result === 'win' || result === 'loss') {
      sendState('finished', { result });
    } else {
      throw new Error('The game ended without reporting a result.');
    }
  } catch (error) {
    if (session !== game) return;
    if (game.stopped) {
      sendState('stopped');
    } else {
      console.error(error);
      const message = String(error.message || error).trim().split('\n').at(-1);
      sendState('error', { message });
    }
  } finally {
    if (session === game) session = null;
  }
}

function stopGame() {
  if (!session) return;
  if (!session.playing) {
    session = null;
    sendState('stopped');
    return;
  }
  session.stopped = true;
  session.keys.length = 0;
  session.finishInput?.('!');
}

function queueKey(key) {
  if (!session?.playing || session.stopped || !gameKeys.has(key)) return;
  if (session.finishInput) {
    session.finishInput(key);
  } else if (session.keys.length < maxQueuedKeys) {
    session.keys.push(key);
  }
}

self.addEventListener('message', ({ data }) => {
  switch (data?.type) {
    case 'start':
      void startGame(data.hero);
      break;
    case 'key':
      queueKey(data.key);
      break;
    case 'stop':
      stopGame();
      break;
  }
});
