"""Vector artwork for a rigged illustrated adult trainer. Coordinates use the hip as origin."""
from math import atan2, hypot, degrees

def group(content, transform):
    return f'<g transform="{transform}">{content}</g>'
def path(d, color):
    return f'<path d="{d}" fill="{color}"/>'
def line(d,color,width):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round"/>'
def point(part,p):
    return group(part,f'translate({p[0]:.3f} {p[1]:.3f})')
def segment(a,b,content):
    dx,dy=b[0]-a[0],b[1]-a[1]
    return group(content,f'translate({a[0]:.3f} {a[1]:.3f}) rotate({degrees(atan2(-dx,dy)):.3f}) scale(1 {hypot(dx,dy)/100:.5f})')
DEFS='''<defs>
<linearGradient id="shirt" x2="1" y2=".35"><stop stop-color="#41674e"/><stop offset=".57" stop-color="#638566"/><stop offset="1" stop-color="#51765c"/></linearGradient>
<linearGradient id="pants" x2="1" y2=".15"><stop stop-color="#3d4147"/><stop offset=".6" stop-color="#525458"/><stop offset="1" stop-color="#45484c"/></linearGradient>
<linearGradient id="skin" x2="1" y2=".22"><stop stop-color="#d79775"/><stop offset=".35" stop-color="#edb392"/><stop offset="1" stop-color="#f2c4a3"/></linearGradient>
</defs>'''

def leg(hip,knee,ankle,flip,far=False):
    color='#414549' if far else 'url(#pants)'
    thigh=path('M-11 -2Q-17 25 -12 50L-7 99Q0 111 7.8 98Q11 73 14 41Q17 17 11-1Q0-16-11-2Z',color)
    thigh+=line('M10 10Q13 37 6 87','#5b5d60' if not far else '#4b5053',1.25)
    shin=path('M-7-2Q-9 12-7 36L-4 96Q0 102 4.8 96L7 54Q12 30 7.6-1Q1-12-7-2Z',color)
    shin+=path('M5 9Q10 21 5.8 51L1.7 93l2.7.7L7 53Q12 23 6 3Z','#393f43')
    sock=path('M-4.3-4h9l-.7 8-9 .5Z','#dda989')
    shoe=path('M-6.5 1q3 3 7.5 0l3-2.6q3-.5 3.8 2.8L13 5l7.6 2.6q2.5 1 2 4-11 4-28 1Q-8 9-6.5 1Z','#8caa9d')
    shoe+=path('M-6 6q4 4 9 3.4L1 2.6l-3 1-3-2Z','#7c948c')
    shoe+=path('M-6.5 10q11 2.7 29 .2l-.1 2.3q-9 4.4-28.8.7Z','#e4e6d9')
    shoe+=line('m4.8 2.5-2.4 3m5.7-1.3-2 2.5m5.6-1-1.8 2.2','#dce4d7',.95)
    return segment(hip,knee,thigh)+segment(knee,ankle,shin)+point(sock+group(shoe,f'scale({flip} 1)'),ankle)

def face(side):
    if side:
        return '''<path d="M-7-12Q-15-21-19-10q-3 6 0 14 2 16-7 23 17 0 15-22-2-7 5-10Z" fill="#493d35"/>
        <path d="M-7-10Q-12-4-13 8" stroke="#695044" stroke-width="1.5" fill="none"/>
        <path d="M-11-8q2-12 15-10 11 3 10 14l-1.2 5.5 3 5-3 1-.7 5q-2 5-7.5 4L-4 12-7 4Z" fill="url(#skin)"/>
        <path d="M-11-1Q-17-11-9-18q9-7 18-.9 7 4 5.6 12-6-3-10-8-2 8-10 10l-1 8-4-4Z" fill="#483b34"/>
        <path d="M-10-14q8-7 17-2.8-8-.7-14.5 5.3Z" fill="#6c5446"/>
        <path d="M-4 0q-6-5-6 .6 0 6 5 6" fill="#e9ae8e"/>
        <path d="m7.5-3 4 .5m-3.5 3q1-.5 2.2 0" fill="none" stroke="#615046" stroke-width="1" stroke-linecap="round"/>
        <ellipse cx="10" cy="1" rx=".9" ry="1.1" fill="#433e37"/>
        <path d="m8.9 10 3.3-.5" stroke="#ad7665" stroke-width=".9" stroke-linecap="round"/>'''
    return '''<path d="M-10-8q-9-1-9 11l-1 16q-1 5-5 7 13 0 16-12l3-15z" fill="#4e3d33"/>
    <path d="M-13-10q2-11 14-11 12 0 15 12l-2 18L4 15l-14-5Z" fill="#503e33"/>
    <path d="M-11-6q9-1 13-7 3 6 10 9l-.4 7q4-4 4-1 0 5-4 7-3 7-10 10-7-1-11-8l-2-3q-4 0-5-6 1-3 4 0Z" fill="url(#skin)"/>
    <path d="M-10 7q4 6 12 9l4-1-4 3q-8-1-12-11Z" fill="#da9c7d"/>
    <path d="M-14-1q-3-13 5-19 6-6 16-2Q18-17 15-4q-9-2-14-12-4 7-12 10v8l-3-1Z" fill="#513e33"/>
    <path d="M-12-12q4-10 16-9-9 2-14 9Z" fill="#745745"/>
    <path d="M-7-2q3-1.6 6-.2M5-2q2.5-1 5 .3" stroke="#75584b" stroke-width="1.1" fill="none" stroke-linecap="round"/>
    <path d="M-6.6 1.4q2-1.4 4.4 0m7.5 0q2-1.2 4 0" fill="none" stroke="#655147" stroke-width=".85"/>
    <ellipse cx="-4" cy="1.8" rx="1" ry="1.15" fill="#443d36"/><ellipse cx="7" cy="1.8" rx=".95" ry="1.13" fill="#443d36"/>
    <path d="m1.2 2 .5 5.4L0 8m-2.8 3q3.7 2.1 7.4-.5" fill="none" stroke="#b77c67" stroke-width=".9" stroke-linecap="round"/>'''

def body(side,tilt,turn=1,headtilt=0):
    w=.76 if side else turn
    bottom=path('M-19-7q17-5 37 0l4 14-9 8-13-6-13 7-9-5Z','url(#pants)')
    top=path('M-6-61q-10 1-16 5-5 5-3 14l5 22-2 17q20 9 43 .6l-2-18 5-24q3-9-5-13l-12-3Z','url(#shirt)')
    top+=path('M-22-48q6 10 7 22l4 17 20 6q-17 5-31-1l2-18Z','#43694e')
    top+=line('m-12-17 13 5m5 5 10-5m-33 7q14 6 33 1','#4a7054',1.3)
    top+=path('M-6-73h12v10l5 3q-2 7-9 7-8-1-13-7l5-3Z','url(#skin)')
    top+=path('M-6-73h12v7q-6 3-12-2Z','#cb9376')
    top+=line('M-12-60q10 13 23 0','#3d604a',2)
    top+=line('M-18-4q13 4 30 1','#67896c',1.2)
    return group(bottom,f'scale({w} 1)'),group(group(top,f'scale({w} 1)')+group(face(side),f'translate(0 -81) rotate({headtilt})'),f'rotate({tilt})')

def arm(shoulder,elbow,wrist,mirror,far=False,weight=False):
    skin='#db9f7d' if far else 'url(#skin)'
    upper=path('M-6-2Q-8 13-7 41L-4.4 98Q0 108 4.9 97L7 45Q10 12 5 0Z',skin)
    upper+=path('M-6 19q-2 29 2 77l2-1-1-69Z','#d69b7a')
    sleeve=path('M-9 1q-1-16 8-18 8 .5 9 17l1 39q-9 8-18-1Z','#527758' if far else '#608464')
    sleeve+=line('M-8 36q8 5 16 .2','#496d51',1.2)
    lower=path('M-4.6-2Q-7 9-5.3 35L-2.6 95Q0 104 3 96L5.5 44Q8 14 4.6-1Q0-10-4.6-2Z',skin)
    angle=degrees(atan2(-(wrist[0]-elbow[0]),wrist[1]-elbow[1]))
    if weight:
        hand=path('M-4-2q4-3 8 1l1 7q-3 4-8 0Z',skin)
        hand+=group(path('M-10-1h21v3h-21z','#738589')+path('M-13-4h5v10h-5zm22 0h5v10H9Z','#a9c3c4'), 'rotate(-15)')
    else:
        hand=path('M-2.7-2q-1 3-1 6l.2 7q.5 2 1.2 0l.2-4 .4 6q.7 1.7 1.4-.2l.1-5 .7 5q.8 1 1.2-.6l.2-5 .6 3.8q1 .9 1-1l-.2-6.2 2.1 2.4q1.5.6 .6-1.5L3-1Z',skin)
    return segment(shoulder,elbow,upper)+segment(elbow,wrist,lower)+point(group(hand,f'rotate({angle}) scale({mirror} 1)'),wrist)+segment(shoulder,elbow,sleeve)
