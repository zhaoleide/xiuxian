"""Short-lived local HTTP and fresh browser for game checks. No remote resources."""
import os,shutil,tempfile
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

def screenshots():
    out=Path(os.environ.get('SHANHE_SCREENSHOTS',Path(tempfile.gettempdir())/'shanhe-screenshots'))
    out.mkdir(exist_ok=True,parents=True)
    return out

class Server(ThreadingHTTPServer):
    request_queue_size=128

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

@contextmanager
def surface(root=None):
    path=Path(root) if root else Path(__file__).resolve().parents[2]
    server=Server(('127.0.0.1',0),partial(Quiet,directory=str(path)))
    Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=os.getenv('CHROMIUM',shutil.which('chromium')),headless=True,args=['--enable-unsafe-swiftshader'])
        try:
            yield browser,'http://127.0.0.1:%d/shanhe/'%server.server_port
        finally:
            browser.close()
            server.shutdown()
            server.server_close()

def blank(page,url):
    page.route(url+'sample.html',lambda route:route.fulfill(
        content_type='text/html',body='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><body></body></html>'))
    page.goto(url+'sample.html')
