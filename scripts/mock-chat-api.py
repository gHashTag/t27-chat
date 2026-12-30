#!/usr/bin/env python3
"""Mock chat API server for E2E testing.
Serves NDJSON streaming responses on POST /mock/chat.
"""
from http.server import HTTPServer, BaseHTTPRequestHandler
import json
import time
import sys

PORT = 5276

class MockChatHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/mock/chat':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                message = data.get('message', '')
            except Exception:
                message = ''

            chunks = [
                {'delta': 'Вы написали: '},
                {'delta': message},
                {'ok': True},
            ]
            ndjson = '\n'.join(json.dumps(c, ensure_ascii=False) for c in chunks) + '\n'

            self.send_response(200)
            self.send_header('Content-Type', 'application/x-ndjson')
            self.end_headers()
            self.wfile.write(ndjson.encode('utf-8'))
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        sys.stderr.write("%s - - [%s] %s\n" % (self.address_string(), self.log_date_time_string(), format % args))

if __name__ == '__main__':
    server = HTTPServer(('127.0.0.1', PORT), MockChatHandler)
    print(f'Mock chat API on http://127.0.0.1:{PORT}/mock/chat')
    server.serve_forever()
