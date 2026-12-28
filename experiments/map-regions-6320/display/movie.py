import json,os,subprocess,bisect
from pathlib import Path
from PIL import Image
root=Path(os.environ.get('FRAMES','/workspace/scratch/map-recording'))
sessions=['5-tokyo-night-390','5-dubai-dusk-390']
data=[json.load(open(name+'-recording.json')) for name in sessions]
times=[[v-x['frames'][0] for v in x['frames']] for x in data]
length=max(t[-1] for t in times)
target='water.mp4'
pipe=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-framerate','30','-video_size','780x844','-i','-','-c:v','libx264','-threads','2','-preset','veryfast','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',target],stdin=subprocess.PIPE)
canvas=Image.new('RGB',(780,844));last=[None,None]
for f in range(round(30*length)+1):
    for j,t in enumerate(times):
        i=bisect.bisect_right(t,f/30)-1
        if last[j]==i: continue
        last[j]=i
        with Image.open(root/sessions[j]/(str(i)+'.jpg')) as im:
            assert im.size==(390,844)
            canvas.paste(im,(j*390,0))
    pipe.stdin.write(canvas.tobytes())
pipe.stdin.close()
assert pipe.wait()==0
print(length)
