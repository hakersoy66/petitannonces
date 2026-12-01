"""Local CLIP image embeddings. Never save or log submitted photos."""
import io, json, os, threading, warnings
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageOps
import numpy as np
import onnxruntime as ort
Image.MAX_IMAGE_PIXELS = 20_000_000
warnings.simplefilter('error', Image.DecompressionBombWarning)
MODEL = 'clip-vit-b32-int8-v1'
opts=ort.SessionOptions(); opts.intra_op_num_threads=2; opts.inter_op_num_threads=1
model=ort.InferenceSession('/var/www/petitannonces/shared/visual-ai/vision.onnx',sess_options=opts,providers=['CPUExecutionProvider'])
mean=np.array([.48145466,.4578275,.40821073],dtype=np.float32)
std=np.array([.26862954,.26130258,.27577711],dtype=np.float32)
slots=threading.BoundedSemaphore(2)
class Handler(BaseHTTPRequestHandler):
 def setup(self):
  super().setup();self.connection.settimeout(12)
 def log_message(self,*args): pass
 def reply(self,status,data):
  raw=json.dumps(data,separators=(',',':'),allow_nan=False).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
 def do_GET(self):
  self.reply(200,{'model':MODEL,'ready':True}) if self.path=='/health' else self.reply(404,{'error':'not_found'})
 def do_POST(self):
  if self.path!='/embed':return self.reply(404,{'error':'not_found'})
  try: size=int(self.headers.get('Content-Length','0'))
  except ValueError:return self.reply(400,{'error':'invalid_size'})
  if size<1 or size>5*1024*1024:return self.reply(413,{'error':'invalid_size'})
  if not slots.acquire(timeout=3):return self.reply(503,{'error':'busy'})
  try:
   with Image.open(io.BytesIO(self.rfile.read(size))) as source:
    if source.width<32 or source.height<32 or getattr(source,'n_frames',1)!=1:raise ValueError('invalid_image')
    im=ImageOps.exif_transpose(source).convert('RGB');w,h=im.size;scale=224/min(w,h)
    im=im.resize((max(224,int(w*scale)),max(224,int(h*scale))),Image.Resampling.BICUBIC)
    w,h=im.size;x=(w-224)//2;y=(h-224)//2;im=im.crop((x,y,x+224,y+224));arr=np.asarray(im,dtype=np.float32)/255.
   inp=np.ascontiguousarray(((arr-mean)/std).transpose(2,0,1)[None,...],dtype=np.float32)
   vec=model.run(['image_embeds'],{'pixel_values':inp})[0][0];norm=np.linalg.norm(vec)
   if not np.isfinite(norm) or norm<=0:raise ValueError('invalid_embedding')
   self.reply(200,{'model':MODEL,'embedding':(vec/norm).tolist()})
  except (OSError,ValueError,Image.DecompressionBombError,Image.DecompressionBombWarning):
   self.reply(400,{'error':'invalid_image'})
  except Exception:
   try:self.reply(503,{'error':'inference_failed'})
   except OSError:pass
  finally:slots.release()
class Server(ThreadingHTTPServer):
 daemon_threads=True
 allow_reuse_address=True
 request_queue_size=8
if __name__=='__main__':Server(('127.0.0.1',8767),Handler).serve_forever()
