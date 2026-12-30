#!/usr/bin/env python3
"""Dev server with /mock/chat proxy for E2E testing.
Serves the t27-chat static files on port 5275 and proxies POST /mock/chat
to the mock chat API on port 5276.
"""
from http.server import HTTPServer, BaseHTTPRequestHandler
import json
import urllib.request
import sys

PORT = 5275
MOCK_API = 'http://127.0.0.1:5276/mock/chat'

class DevHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/mock/chat':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length)
            try:
                req = urllib.request.Request(MOCK_API, data=body, headers={'Content-Type': 'application/json'})
                with urllib.request.urlopen(req, timeout=10) as resp:
                    data = resp.read()
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/x-ndjson')
                    self.end_headers()
                    self.wfile.write(data)
            except Exception as e:
                self.send_response(502)
                self.end_headers()
                self.wfile.write(str(e).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def do_GET(self):
        # Serve static files from the current directory
        import http.server
        import os
        if self.path == '/':
            self.path = '/host/index.html'
        try:
            with open(self.path.lstrip('/'), 'rb') as f:
                data = f.read()
            self.send_response(200)
            content_type = 'text/html'
            if self.path.endswith('.js'):
                content_type = 'application/javascript'
            elif self.path.endswith('.json'):
                content_type = 'application/json'
            elif self.path.endswith('.css'):
                content_type = 'text/css'
            self.send_header('Content-Type', content_type)
            self.end_headers()
            self.wfile.write(data)
        except FileNotFoundError:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        sys.stderr.write("%s - - [%s] %s\n" % (self.address_string(), self.log_date_time_string(), format % args))

if __name__ == '__main__':
    server = HTTPServer(('127.0.0.1', PORT), DevHandler)
    print(f'Dev server with /mock/chat proxy on http://127.0.0.1:{PORT}')
    print(f'Mock API proxy: http://127.0.0.1:{PORT}/mock/chat -> {MOCK_API}')
    server.serve_forever()
