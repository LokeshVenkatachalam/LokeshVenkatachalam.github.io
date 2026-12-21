"""Connect the game's turn loop to the browser worker."""

from contextlib import redirect_stdout
from io import StringIO

from js import browserDelay, browserReadKey, browserRender

from Build_buildings import empty
from constants import COL, ROW
from gameplay import Game


class GameStopped(Exception):
    """The player ended the current session."""


async def play(hero):
    game = Game()
    game.Character = {"k": "King", "q": "Queen"}[hero]
    game.input_File = hero

    def blank_board():
        return [[" "] * (COL - 1) + ["\n"] for _ in range(ROW)]

    def empty_map():
        return [[empty(game, x, y) for x in range(COL)] for y in range(ROW)]

    game.board = blank_board()
    game.air_board = blank_board()
    game.map = empty_map()
    game.air_map = empty_map()
    output = StringIO()

    def render_frame():
        frame = output.getvalue()
        if frame:
            output.seek(0)
            output.truncate()
            browserRender(frame)
        return frame

    async def read_key():
        render_frame()
        key = await browserReadKey()
        if key == "!":
            raise GameStopped
        return key or None

    async def delay(seconds):
        render_frame()
        await browserDelay(seconds)

    with redirect_stdout(output):
        try:
            await game.run(read_key, delay)
        except GameStopped:
            return "stopped"
        finally:
            final_frame = render_frame()

    if "YOU WIN" in final_frame:
        return "win"
    if "YOU LOSE" in final_frame:
        return "loss"
    raise RuntimeError("The game stopped without a result.")
