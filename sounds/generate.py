import numpy as np, wave
sr=24000; rng=np.random.default_rng(7)
def save(n,x):
    x=np.tanh(1.2*x/np.abs(x).max())*.85
    w=wave.open(n,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
def formant(f,fs): return sum(a*np.exp(-((f-c)/b)**2) for c,b,a in fs)
# trombone: Bb3 A3 Ab3 G3(long, wobbling)
out=[]
for i,(f0,d) in enumerate([(233.1,.5),(220,.5),(207.7,.5),(196,1.9)]):
    t=np.arange(int(sr*d))/sr
    f=f0*(1-.05*np.exp(-t/.03)); 
    if i==3: f=f*(1+.028*np.sin(2*np.pi*5.2*t)*np.clip(t/.3,0,1))*(1-.05*np.clip((t-1.2)/.7,0,1))
    ph=2*np.pi*np.cumsum(f)/sr
    env=np.clip(t/.05,0,1)*np.clip((d-t)/(.07 if i<3 else .5),0,1)
    wah=.55+.45*np.sin(np.pi*np.clip(t/d,0,1)) if i<3 else .7+.3*np.sin(2*np.pi*5.2*t)
    s=sum(np.sin(k*ph)*np.exp(-k/(2+5*wah*env))*(1 if k>1 else .8) for k in range(1,24))
    out+=[s*env,np.zeros(int(sr*.05))]
save('trombone.wav',np.concatenate(out+[np.zeros(sr//5)]))
# crowd: 220 voices + noise roar + claps + whistles
D=5;N=sr*D;T=np.arange(N)/sr;x=np.zeros(N)
vow=[[(750,130,1),(1200,150,.7),(2600,250,.35)],[(500,110,1),(900,130,.6),(2500,250,.25)],[(400,90,1),(2000,200,.5),(2700,250,.35)]]
for v in range(220):
    d=rng.uniform(.8,2.4);s0=int(rng.uniform(0,D-.9)*sr*rng.uniform(.3,1));n=min(int(d*sr),N-s0);t=np.arange(n)/sr;d=n/sr
    f=rng.choice([rng.uniform(170,300),rng.uniform(300,560)])*(1+.18*np.sin(np.pi*t/d)+.012*np.sin(2*np.pi*rng.uniform(4,7)*t))
    f=f*(1+.015*np.interp(t,np.linspace(0,d,30),rng.normal(size=30)))
    ph=2*np.pi*np.cumsum(f)/sr+rng.uniform(0,6);fs=vow[rng.integers(3)];s=0
    for k in range(1,14): s=s+np.sin(k*ph)*(formant(k*f.mean(),fs)+.02)
    x[s0:s0+n]+=s*np.sin(np.pi*t/d)**.6*rng.uniform(.3,1)
x/=x.std()
F=np.fft.rfftfreq(N,1/sr);r=np.fft.irfft(np.fft.rfft(rng.normal(size=N))*formant(F,[(700,500,1),(1500,900,.5),(3000,1500,.15)]),N);x+=.7*r/r.std()
c=np.zeros(N)
for _ in range(900):
    p=rng.integers(0,N-600);c[p:p+600]+=rng.normal(size=600)*np.exp(-np.arange(600)/rng.uniform(50,110))*rng.uniform(.2,1)
x+=.45*c/c.std()
for s0 in (.9,2.1,3.3):
    n=int(.55*sr);t=np.arange(n)/sr;f=1900+900*np.sin(np.pi*t/.55);p=int(s0*sr);x[p:p+n]+=.6*np.sin(2*np.pi*np.cumsum(f)/sr)*np.sin(np.pi*t/.55)
save('cheer.wav',x*np.clip(T/.35,0,1)*np.clip((D-T)/1.6,0,1))
# crowd voices: n people holding a vowel while pitch(u) and level(u) run from u=0 to 1
def crowd(D,n,vowel,lo,hi,pitch,level,spread):
    N=int(sr*D);x=np.zeros(N)
    for _ in range(n):
        s0=int(rng.uniform(0,spread)*sr);m=N-s0;t=np.arange(m)/sr;u=t/t[-1]
        f=rng.uniform(lo,hi)*pitch(u)*(1+.01*np.sin(2*np.pi*rng.uniform(4,6)*t+rng.uniform(0,6)))
        ph=2*np.pi*np.cumsum(f)/sr+rng.uniform(0,6)
        x[s0:]+=sum(np.sin(k*ph)*(formant(k*f.mean(),vowel)+.015)/k**.3 for k in range(1,16))*level(u)*rng.uniform(.3,1)
    F=np.fft.rfftfreq(N,1/sr);r=np.fft.irfft(np.fft.rfft(rng.normal(size=N))*formant(F,vowel),N)
    T=np.linspace(0,1,N);return x/x.std()+.35*r/r.std()*level(T)
save('boo.wav',crowd(3.5,120,[(320,110,1),(750,160,.35),(2300,300,.06)],95,190,lambda u:1.08-.16*u,lambda u:np.clip(u/.12,0,1)*np.clip((1-u)/.3,0,1),.5))
save('groan.wav',crowd(2.4,90,[(560,130,1),(880,150,.7),(2500,300,.12)],110,230,lambda u:1.25-.5*u**.8,lambda u:np.clip(u/.06,0,1)*(1-u)**.9,.18))
# crickets: two insects, each chirp is a few fast pulses
D=4;N=sr*D;t=np.arange(N)/sr;x=np.zeros(N)
for f,start,every,amp in [(4300,.2,.75,1),(4750,.55,.92,.45)]:
    c=np.zeros(N)
    for a in np.arange(start,D-.4,every):
        for p in range(4):
            i=int((a+p*.045)*sr);n=int(.03*sr);c[i:i+n]=np.sin(np.pi*np.arange(n)/n)**2
    x+=amp*c*np.sin(2*np.pi*f*t)
save('crickets.wav',x+.004*rng.normal(size=N))
