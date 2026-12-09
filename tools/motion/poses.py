"""Kinematic loops for each exercise. Side profile and frontal rigs share the same artwork."""
from math import sin, cos, radians, pi
from trainer import arm,body,leg,group,point

def rotate(p,angle):
    a=radians(angle)
    return (p[0]*cos(a)-p[1]*sin(a),p[0]*sin(a)+p[1]*cos(a))
def end(p,angle,length):
    return (p[0]+length*sin(radians(angle)),p[1]+length*cos(radians(angle)))
def render(kind,t):
    phase=2*pi*t
    pulse=(1-cos(phase))/2
    alternating=sin(phase)
    spread=abs(alternating)**1.5
    side=kind in ['kickback','goodmorning','wallsit','squat','lunge']
    cx,cy=288,150
    tilt=0;twist=1
    if kind=='kickback': cx,cy,tilt=272,155,43
    if kind=='goodmorning': cx,cy,tilt=282-15*pulse,148+9*pulse,5+55*pulse
    if kind=='wallsit': cx,cy,tilt=269,209, -3+.45*sin(phase)
    if kind=='squat': cx,cy,tilt=285-14*pulse,147+32*pulse,8+26*pulse
    if kind=='lunge': cx,cy,tilt=287,150+34*pulse,7
    if kind in ['stepjack','sidestep']: cx+=4*alternating;cy+=2*spread
    if kind in ['crosscrunch','kneeup']: tilt=10*alternating;twist=1-.32*spread;cy+=2*spread
    legs=[];arms=[]
    for n,s in enumerate([-1,1]):
        far=n==0
        hip=(s*(4 if side else 9),3)
        footground=269-cy
        foot=(s*17,footground)
        knee=(s*14,footground*.50)
        if kind in ['stepjack','sidestep']:
            step=max(0,s*alternating)
            foot=(s*(16+43*step),footground-3*sin(pi*step))
            knee=(s*(13+23*step),footground*.51-2*step)
        if kind in ['crosscrunch','kneeup']:
            lift=max(0,s*alternating)**1.4
            knee=(s*(16-14*lift),54-67*lift)
            foot=(s*(19+8*lift),footground-75*lift)
        if side:
            foot=(s*7+(8 if kind=='kickback' else 0),footground+(0 if far else 3))
            knee=(s*5+8,59)
            if kind=='goodmorning': foot=(s*7+15*pulse,foot[1]);knee=(8+s*6+13*pulse,58-4*pulse)
            if kind=='kickback': knee=(26+s*6,52)
            if kind=='wallsit': knee=(51+s*6,0+s*2);foot=(52+s*8,foot[1])
            if kind=='squat': knee=(14+46*pulse+s*5,56-20*pulse);foot=(s*10+14*pulse,foot[1])
            if kind=='lunge': foot=(s*49,foot[1]);knee=(s*22+23+15*pulse,52-2*s*12*pulse)
        legs.append(leg(hip,knee,foot,1 if side else s,far))
        shoulder=rotate((s*(8 if side else 18*twist),-55),tilt)
        a=s*10;b=s*6
        if kind=='stepjack': a=s*(10+125*spread);b=s*(3+151*spread)
        if kind=='wyraise': a=s*(62+67*pulse);b=s*(152-6*pulse)
        if kind=='armcircle': a=s*(89+20*sin(phase));b=s*(91+26*sin(phase+.45))
        if kind=='sidestep': a=s*(20+23*spread);b=s*(18+22*spread)
        if kind=='kickback': a=-38;b=56-98*pulse
        if kind=='squat': a=12+74*pulse;b=24+73*pulse
        if kind=='lunge': a=s*18;b=35-s*22
        elbow=end(shoulder,a,29);wrist=end(elbow,b,27)
        if kind in ['crosscrunch','kneeup']:
            if kind=='crosscrunch':
                elbow=rotate((s*(40-21*max(0,-s*alternating)),-58+11*max(0,-s*alternating)),tilt)
                wrist=rotate((s*14,-81),tilt)
            else:
                elbow=(shoulder[0]+s*7,shoulder[1]+25);wrist=(elbow[0]-s*4,elbow[1]-9-12*s*alternating)
        if kind in ['goodmorning','wallsit']:
            elbow=rotate((9+s*5,-27),tilt)
            wrist=rotate((13-s*5,-52+s*3),tilt)
        arms.append(arm(shoulder,elbow,wrist,s,far,kind=='kickback'))
    hips,torso=body(side,tilt,twist,-tilt*.44 if side else -tilt*.38)
    if kind in ['kickback','wallsit','goodmorning','squat','lunge','crosscrunch']:
        figure=legs[0]+legs[1]+hips+arms[0]+torso+arms[1]
    else:
        figure=legs[0]+legs[1]+hips+arms[0]+arms[1]+torso
    return group(figure,f'translate({cx:.3f} {cy:.3f})')
