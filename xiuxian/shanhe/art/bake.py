"""Sample our glTF rig in a fixed camera. Run from any directory after npm ci."""
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root.parent)))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page()
    page.on("pageerror", lambda x: print('ERROR',x,flush=True))
    page.set_default_timeout(90000)
    page.goto('http://127.0.0.1:%d/shanhe/art/bake.html'%server.server_port)
    page.wait_for_function('!!window.bake')
    for name in sys.argv[1:] or page.evaluate('window.sheets'):
        image=page.evaluate('name=>window.bake(name)',name)
        assert image.startswith('data:image/webp;base64,'),name
        data=base64.b64decode(image.split(',')[1])
        (root/'assets'/(name+'.webp')).write_bytes(data)
        print(name,len(data),flush=True)
    browser.close()
server.shutdown()
