"""Serve repository mockups locally, including the production /static/ alias."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
import argparse

ROOT=Path(__file__).resolve().parents[3]

class MockupHandler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(ROOT),**kwargs)

    def translate_path(self,path):
        if urlsplit(path).path.startswith('/static/'):
            path='/src/aicefr/api/static/'+path[len('/static/'):]
        result=Path(super().translate_path(path)).resolve()
        if not result.is_relative_to(ROOT):
            return str(ROOT/'__invalid_path__')
        return str(result)

    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port',type=int,default=9000)
    args=parser.parse_args()
    print(f'Mockup preview: http://127.0.0.1:{args.port}/docs/design/student/results-spacious/',flush=True)
    try:
        ThreadingHTTPServer(('127.0.0.1',args.port),MockupHandler).serve_forever()
    except KeyboardInterrupt:
        pass
