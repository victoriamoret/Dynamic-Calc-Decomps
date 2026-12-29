#!/usr/bin/env python3
"""Serve the calculator locally: python3 rr_helper/serve.py, then open the printed link."""
import functools
import http.server
import pathlib

PORT = 8123


class Server(http.server.ThreadingHTTPServer):
    # The page requests hundreds of files at once; the default queue of 5 drops some of them.
    request_queue_size = 256


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass


root = pathlib.Path(__file__).resolve().parent.parent
with Server(("127.0.0.1", PORT), functools.partial(Handler, directory=str(root))) as server:
    print(f"http://localhost:{PORT}/?data=ced457ba9aa55731616c&dmgGen=8&gen=8&types=6&evs=0&view=calculator", flush=True)
    server.serve_forever()
