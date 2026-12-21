(() => {
  const board = document.querySelector('#game-terminal');
  const status = document.querySelector('#game-status');
  const level = document.querySelector('#game-level');
  const stopButton = document.querySelector('#game-stop');
  const heroButtons = [...document.querySelectorAll('[data-start-hero]')];
  const actionButtons = [...document.querySelectorAll('[data-game-key]')];
  const moves = new Map([
    ['ArrowUp', 'w'],
    ['ArrowLeft', 'a'],
    ['ArrowDown', 's'],
    ['ArrowRight', 'd'],
  ]);
  const gameKeys = new Set('wasdjkl ioptyuzxcmn');
  const stateText = {
    ready: 'Choose a hero to start.',
    loading: 'Loading the game…',
    playing: 'Your raid is underway.',
    stopping: 'Stopping the game…',
    stopped: 'Game stopped. Choose a hero to start again.',
    error: 'The game could not load. Try again.',
  };
  const columns = 42;
  const rows = 24;
  const font = 'Consolas, Menlo, Monaco, "Liberation Mono", monospace';
  const cellPalette = {
    W: { 32: 90 },
    A: { 34: 36, 94: 96 },
    o: { 34: 37, 94: 97 },
  };
  let state = 'ready';
  let terminal;
  let worker;
  let lastHeroButton;

  function showState(next, message = stateText[next]) {
    state = next;
    status.dataset.state = next;
    if (status.textContent !== message) status.textContent = message;
    const active = next === 'loading' || next === 'playing';
    const busy = active || next === 'stopping';
    heroButtons.forEach((button) => { button.disabled = busy; });
    actionButtons.forEach((button) => { button.disabled = next !== 'playing'; });
    stopButton.disabled = !active;
    if (level && next === 'loading') {
      level.hidden = true;
      level.textContent = '';
    }
  }

  function releaseWorker(connection) {
    if (worker === connection) worker = undefined;
    connection.terminate();
  }

  function colorFrame(text) {
    // Colorama emits a foreground code, an intensity code, and one glyph per occupied cell.
    return text.replace(/\x1b\[(31|32|33|34|94)m\x1b\[([12])m([ABCHTWZo])(?=\x1b\[0m)/g,
      (cell, foreground, intensity, glyph) => {
        const color = cellPalette[glyph]?.[foreground] ?? foreground;
        const weight = intensity === '1' ? '1;' : '';
        return '\x1b[' + weight + color + 'm' + glyph;
      });
  }

  function receiveMessage(connection, { data }) {
    if (connection !== worker) return;
    if (data.type === 'frame') {
      if (state !== 'playing') return;
      terminal.write(colorFrame(data.text));
      if (level && Number.isInteger(data.level)) {
        const label = `Level ${data.level} of 3`;
        if (level.textContent !== label) level.textContent = label;
        level.hidden = false;
      }
      return;
    }
    if (data.type !== 'state') return;
    if (state === 'stopping' && (data.state === 'loading' || data.state === 'playing')) return;
    if (data.state === 'error') {
      releaseWorker(connection);
      showState('error', data.message);
    } else if (data.state === 'finished') {
      showState('finished', data.result === 'win' ? 'You cleared all three villages!' : 'You lost the raid. Choose a hero to try again.');
    } else {
      showState(data.state);
    }
    if (state === 'stopped' && document.activeElement === document.body) lastHeroButton.focus();
  }

  function openWorker() {
    const connection = new Worker('./game-worker.js');
    connection.addEventListener('message', (event) => receiveMessage(connection, event));
    const fail = () => {
      if (worker !== connection) return;
      releaseWorker(connection);
      showState('error');
    };
    connection.addEventListener('error', fail);
    connection.addEventListener('messageerror', fail);
    return connection;
  }

  function openTerminal() {
    if (typeof window.Terminal !== 'function') {
      throw new Error('The board could not load. Reload the page to try again.');
    }
    const display = new window.Terminal({
      cols: columns,
      rows,
      convertEol: true,
      disableStdin: true,
      scrollback: 0,
      fontFamily: font,
      fontSize: 14,
      theme: {
        background: '#111c2a',
        foreground: '#e8eef5',
        brightBlack: '#8da0b8',
        green: '#a6c58e',
        brightGreen: '#c5e1a8',
        yellow: '#f5c46b',
        brightYellow: '#ffdb93',
        blue: '#79bbff',
        brightBlue: '#c3e3ff',
        red: '#ff8b89',
        brightRed: '#ffb3a5',
        magenta: '#d3b6ff',
        brightMagenta: '#d3b6ff',
        cyan: '#68daca',
        brightCyan: '#bcf4e9',
        white: '#f39fbf',
        brightWhite: '#ffd8e7',
      },
    });
    display.open(board);
    display.textarea?.setAttribute('aria-label', 'Game keyboard controls');
    const measure = document.createElement('canvas').getContext('2d');
    const fit = () => {
      if (!measure || board.clientWidth === 0) return;
      const style = window.getComputedStyle(board);
      const width = board.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      let size = 18;
      for (; size > 7; size--) {
        measure.font = `${size}px ${font}`;
        const cell = Math.ceil(measure.measureText('M').width);
        if (cell * columns + 2 <= width) break;
      }
      if (size !== display.options.fontSize) display.options.fontSize = size;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(board);
    return display;
  }

  function startGame(button) {
    lastHeroButton = button;
    try {
      terminal ??= openTerminal();
      worker ??= openWorker();
      showState('loading');
      terminal.write('\x1b[0m\x1b[H\x1b[2J\x1b[?25l');
      terminal.focus();
      worker.postMessage({ type: 'start', hero: button.dataset.startHero });
    } catch (error) {
      if (worker) releaseWorker(worker);
      showState('error', error.message);
    }
  }

  function sendKey(key) {
    if (state !== 'playing' || !gameKeys.has(key)) return false;
    worker.postMessage({ type: 'key', key });
    return true;
  }

  for (const button of heroButtons) {
    button.addEventListener('click', () => startGame(button));
  }
  for (const button of actionButtons) {
    button.addEventListener('click', () => sendKey(button.dataset.gameKey));
  }
  stopButton.addEventListener('click', () => {
    showState('stopping');
    worker.postMessage({ type: 'stop' });
  });
  board.addEventListener('click', () => terminal?.focus());
  board.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.defaultPrevented) return;
    const key = moves.get(event.key) ?? event.key.toLowerCase();
    if (sendKey(key)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  showState('ready');
})();
