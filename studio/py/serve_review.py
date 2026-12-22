"""Serve a project's en/ folder so the review page can seek in the audio: serve_review.py <project> [port]."""

import http.server
import os
from pathlib import Path
import re
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        path, wanted = self.translate_path(self.path), self.headers.get("Range")
        if not wanted or not os.path.isfile(path):
            return super().do_GET()
        size = os.path.getsize(path)
        start, end = re.match(r"bytes=(\d+)-(\d*)", wanted).groups()
        start, end = int(start), int(end) if end else size - 1
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        with open(path, "rb") as file:
            file.seek(start)
            self.wfile.write(file.read(end - start + 1))

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 8765
    os.chdir(Path(sys.argv[1]) / "en")
    print(f"http://127.0.0.1:{port}/review.html")
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
