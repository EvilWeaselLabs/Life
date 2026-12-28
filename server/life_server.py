"""Life server: keeps one shared copy of the Life data for your own devices, with hourly backups.

Usage: python3 life_server.py [config.json]

GET /data   {"rev": n, "data": {...}}
PUT /data   {"rev": n, "data": {...}}: saved when n is the current revision, otherwise 409 with the current copy
GET /       the Life app itself, when serve_app is on
"""
import json
import os
import shutil
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
MAX_BODY = 64 * 1024 * 1024
BACKUP_EVERY = 3600
BACKUP_DAYS = 90
APP_FILES = {'index.html', 'manifest.webmanifest', 'sw.js'}
APP_FOLDERS = ('css/', 'js/', 'icons/')
KINDS = {
    'html': 'text/html; charset=utf-8', 'css': 'text/css; charset=utf-8', 'js': 'text/javascript; charset=utf-8',
    'png': 'image/png', 'webmanifest': 'application/manifest+json',
}


def load(path):
    if not os.path.exists(path):
        sys.exit('No %s. Copy config.example.json to config.json and fill it in.' % path)
    with open(path, encoding='utf-8') as f:
        config = json.load(f)
    config['data'] = os.path.realpath(os.path.expanduser(config['data']))
    os.makedirs(os.path.join(config['data'], 'backups'), exist_ok=True)
    return config


class Store:
    """The data file, read and written whole under one lock."""

    def __init__(self, folder):
        self.path = os.path.join(folder, 'life.json')
        self.backups = os.path.join(folder, 'backups')
        self.lock = threading.Lock()

    def read(self):
        try:
            with open(self.path, encoding='utf-8') as f:
                return json.load(f)
        except FileNotFoundError:
            return {'rev': 0, 'data': None}

    def write(self, rev, data):
        """Saves when rev matches; returns (True, new rev) or (False, current copy)."""
        with self.lock:
            current = self.read()
            if rev != current['rev']:
                return False, current
            self.backup()
            saved = {'rev': current['rev'] + 1, 'saved': int(time.time() * 1000), 'data': data}
            temp = self.path + '.tmp'
            with open(temp, 'w', encoding='utf-8') as f:
                json.dump(saved, f, ensure_ascii=False, separators=(',', ':'))
                f.flush()
                os.fsync(f.fileno())
            os.replace(temp, self.path)
            return True, saved['rev']

    def backup(self):
        """Copies the file before a change at most once an hour, and drops copies older than BACKUP_DAYS."""
        if not os.path.exists(self.path):
            return
        names = sorted(n for n in os.listdir(self.backups) if n.startswith('life-') and n.endswith('.json'))
        now = time.time()
        if names and now - os.path.getmtime(os.path.join(self.backups, names[-1])) < BACKUP_EVERY:
            return
        shutil.copyfile(self.path, os.path.join(self.backups, time.strftime('life-%Y%m%d-%H%M%S.json')))
        for n in names:
            p = os.path.join(self.backups, n)
            if now - os.path.getmtime(p) > BACKUP_DAYS * 86400:
                os.remove(p)


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'LifeServer'
    sys_version = ''
    timeout = 60

    def route(self):
        """The request path without its leading slash or the configured path prefix."""
        path = unquote(urlsplit(self.path).path).lstrip('/')
        prefix = self.server.prefix
        if prefix and (path == prefix or path.startswith(prefix + '/')):
            path = path[len(prefix):].lstrip('/')
        return path

    def host(self):
        return (self.headers.get('Host') or '').rsplit(':', 1)[0].lower()

    def allowed(self):
        origin = self.headers.get('Origin')
        if self.host() not in self.server.hosts:
            return False
        own = (self.headers.get('Host') or '').lower()
        return origin is None or origin in self.server.apps or origin in ('https://' + own, 'http://' + own)

    def do_OPTIONS(self):
        if not self.allowed():
            self.refuse(403)
            return
        self.start(204, 0)
        self.send_header('Access-Control-Allow-Methods', 'GET, PUT')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Max-Age', '86400')
        self.end_headers()

    def do_GET(self):
        if not self.allowed():
            self.refuse(403)
            return
        path = self.route()
        if path == 'data':
            self.send_json(200, self.server.store.read())
        elif self.server.serve_app:
            self.send_app(path or 'index.html')
        else:
            self.refuse(404)

    def do_PUT(self):
        if not self.allowed():
            self.refuse(403)
            return
        if self.route() != 'data':
            self.refuse(404)
            return
        try:
            size = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            size = -1
        if size <= 0 or size > MAX_BODY:
            self.refuse(413 if size > MAX_BODY else 400)
            return
        try:
            body = json.loads(self.rfile.read(size))
            rev, data = body['rev'], body['data']
            if not isinstance(rev, int) or not isinstance(data, dict) or data.get('format') != 'life':
                raise ValueError
        except (ValueError, KeyError, TypeError):
            self.refuse(400)
            return
        try:
            ok, result = self.server.store.write(rev, data)
        except OSError as error:
            print('Could not save: %s' % error.strerror, flush=True)
            self.refuse(503)
            return
        if ok:
            self.send_json(200, {'rev': result})
        else:
            self.send_json(409, result)

    def send_app(self, path):
        if path not in APP_FILES and not (path.startswith(APP_FOLDERS) and '..' not in path and not os.path.basename(path).startswith('.')):
            self.refuse(404)
            return
        full = os.path.join(APP, path)
        kind = KINDS.get(os.path.splitext(path)[1][1:])
        if not kind or not os.path.isfile(full):
            self.refuse(404)
            return
        with open(full, 'rb') as f:
            body = f.read()
        self.start(200, len(body))
        self.send_header('Content-Type', kind)
        self.send_header('Cache-Control', 'no-cache')
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, status, value):
        body = json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()
        self.start(status, len(body))
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def start(self, status, length):
        self.send_response(status)
        origin = self.headers.get('Origin')
        if origin:
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
        self.send_header('Content-Length', str(length))

    def refuse(self, status):
        """Answers with no body and closes the connection, since a request body may be left unread."""
        self.close_connection = True
        if status == 403:
            self.log_message('refused: Host %s, Origin %s', self.headers.get('Host'), self.headers.get('Origin'))
        self.start(status, 0)
        self.send_header('Connection', 'close')
        self.end_headers()

    def log_message(self, fmt, *args):
        print('%s %s' % (self.log_date_time_string(), fmt % args), flush=True)


def main():
    config = load(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'config.json'))
    server = ThreadingHTTPServer(('127.0.0.1', config['port']), Handler)
    server.daemon_threads = True
    server.store = Store(config['data'])
    server.apps = set(config.get('apps', []))
    server.hosts = {h.lower() for h in config.get('hosts', [])} | {'localhost', '127.0.0.1'}
    server.serve_app = bool(config.get('serve_app', True))
    server.prefix = config.get('path', '').strip('/')
    print('Life server on 127.0.0.1:%d, data in %s' % (config['port'], config['data']), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
