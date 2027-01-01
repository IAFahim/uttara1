#!/usr/bin/env python3
"""Create original stereo air and engine ambience for the exported film."""
from array import array
import math
import random
import sys
import wave

rate=48000
rng=random.Random(6849)
tau=math.tau
p=q=0.0
with wave.open(sys.argv[1],"wb") as wav:
    wav.setparams((2,2,rate,0,'NONE','not compressed'))
    for second in range(60):
        chunk=array('h')
        for i in range(rate):
            t=second+i/rate
            p=.995*p+.005*rng.uniform(-1,1)
            q=.977*q+.023*rng.uniform(-1,1)
            gain=min(1,t/.7,(60-t)/1.6)
            wind=(p*.54+q*.12)*(1+.18*math.sin(t*.79))
            phase=tau*(18.4*t+1.17*math.sin(t*.19))
            rotor=math.sin(phase)*.053+math.sin(phase*2)*.022+math.sin(phase*5)*.006
            rpm=math.sin(tau*49*t)*.009+math.sin(tau*61*t)*.006
            pan=.106*math.sin(t*.31)
            near=1 if t<40 else .47
            l=(wind*(1+pan)+(rotor+rpm)*near)*gain
            r=(wind*(1-pan)+(rotor*.94+rpm)*near)*gain
            chunk.extend((round(l*29300),round(r*29300)))
        if sys.byteorder!='little':
            chunk.byteswap()
        wav.writeframesraw(chunk.tobytes())
