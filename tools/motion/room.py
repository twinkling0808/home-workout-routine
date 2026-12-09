"""Original sunlit exercise room, drawn without source image pixels."""
from math import sin, cos, radians

def room(wall=False):
    scene = '''<defs>
    <linearGradient id="wall" x2="1" y2=".7"><stop stop-color="#ece8db"/><stop offset=".57" stop-color="#f9f5e9"/><stop offset="1" stop-color="#e1e1d2"/></linearGradient>
    <linearGradient id="sky" x2=".2" y2="1"><stop stop-color="#cbdee0"/><stop offset="1" stop-color="#f2efda"/></linearGradient>
    <linearGradient id="oak" x2=".75" y2="1"><stop stop-color="#deceb9"/><stop offset="1" stop-color="#f0e4d3"/></linearGradient>
    <linearGradient id="cloth" x2=".3" y2="1"><stop stop-color="#d9d8c9"/><stop offset="1" stop-color="#bbbcae"/></linearGradient>
    <linearGradient id="pot" x2="1" y2=".1"><stop stop-color="#cdad93"/><stop offset=".25" stop-color="#e4cbb2"/><stop offset="1" stop-color="#bca089"/></linearGradient>
    <clipPath id="view"><rect x="-2" y="-5" width="185" height="183"/></clipPath>
    </defs>
    <rect width="576" height="324" fill="url(#wall)"/>
    <path d="M0 222h576v102H0z" fill="url(#oak)"/>
    <path d="M0 216h576v8H0z" fill="#d2cabc"/><path d="M0 216h576v3H0z" fill="#eeeadf"/>
    <g fill="none" stroke="#cbbca6" stroke-width=".85" opacity=".7"><path d="M-170 324 30 224M-30 324 137 224M141 324 254 224M310 324 374 224M482 324 497 224M0 243h576M0 270h576M0 306h576"/></g>
    <path d="M16 18 149 0l207 223-182 2Z" fill="#fffced" opacity=".69"/>
    <path d="m134 224 124-1 91 46-166 3Z" fill="#fff9dc" opacity=".38"/>
    <rect x="-12" y="-12" width="209" height="206" rx="2" fill="#cfcbbd"/>
    <rect x="-9" y="-16" width="201" height="202" fill="#f4f1e7"/>
    <g clip-path="url(#view)"><rect x="-3" y="-8" width="190" height="193" fill="url(#sky)"/>
    <circle cx="145" cy="36" r="20" fill="#faf7dd" opacity=".9"/>
    <path d="M-6 115q33-42 53-32 18-19 44-9 25 0 56-29 20-7 45 1v151H-7z" fill="#c3d3c8"/>
    <path d="M-6 136q18-38 48-26 17-25 40-17 32 11 57-9 27-17 55-5v106H-6z" fill="#abc5b7"/>
    <path d="M-9 162q17-23 39-13 13-29 32-17 18-24 35-7 19-13 39-8 17-17 31-9 16-15 30 2v75H-9z" fill="#93b2a1"/>
    <path d="M67-4v188M-9 82h199" stroke="#f3f3e8" stroke-width="5"/>
    <path d="M70-3v188M-8 85h198" stroke="#c1cdbe" stroke-width="1.2"/></g>
    <path d="M0 181h195l9 6H0Z" fill="#fffff2"/><path d="M0 187h204v4H0Z" fill="#c3bfad"/>
    <path d="M455 28h42v52h-42z" fill="#c5c3af"/><path d="M458 31h36v46h-36z" fill="#f8f5e9"/>
    <circle cx="482" cy="44" r="5" fill="#d7b995"/><path d="m462 68 12-21 15 21Z" fill="#a6bca5"/><path d="m471 68 9-13 10 13Z" fill="#789b87"/>
    <ellipse cx="522" cy="239" rx="92" ry="4" fill="#a6a18e" opacity=".18"/>
    <path d="m453 213 3 25h4l1-24m95-1-2 25h4l4-24" fill="#978c77"/>
    <path d="M450 154q1-9 12-10l116 0v69H448z" fill="url(#cloth)"/>
    <path d="M455 155q2-8 13-8h52q5 0 6 6l1 35h-78z" fill="#d7d7ca"/>
    <path d="M531 155q2-7 11-7h36v41h-51z" fill="#cdcec0"/>
    <path d="m472 170 9-25q2-3 6-2l24 6q4 1 2 5l-6 29Z" fill="#b0c2ab"/>
    <path d="m479 170 6-21 23 6-5 24Z" fill="#b7c8b3"/>
    <path d="m531 176 6-20q1-4 5-3l21 5q3 2 2 6l-5 17z" fill="#cbb697"/>
    <path d="M451 184q3-5 10-6h113l8 7v26H449z" fill="#e2dfd0"/>
    <path d="M446 201h132v23H447Z" fill="#c3c5b8"/>
    <path d="M441 172q0-7 7-8l8 0q6 0 6 7v51q0 3-4 3h-13q-5 0-5-4Z" fill="#cccebf"/>
    <path d="M462 201h116" stroke="#b9bbac" stroke-width="2"/>
    <path d="m181 264 177-2 49 22q6 4-2 5l-252 1q-6-1-1-4z" fill="#8c9e85" opacity=".28"/>
    <path d="m181 261 177-1 49 22q4 2-2 3l-253 1q-6-1-1-4z" fill="#a4baa6"/>
    <path d="m184 264 171-1 39 17-229 2z" fill="none" stroke="#cad5bc" stroke-width="1"/>
    '''
    # Olive tree in a lightly ribbed stoneware pot.
    scene += '<g transform="translate(69 203)"><ellipse cx="5" cy="34" rx="33" ry="3" fill="#b7aa94" opacity=".3"/>'
    scene += '<path d="M-1 8Q4-30-3-82M1-19q14-24 29-32m-29 9q-12-26-33-36m31 18Q7-81 13-95" fill="none" stroke="#8e886d" stroke-width="2.6"/>'
    for x,y,ang,s,c in [(-2,-78,-32,1,'#819b7c'),(1,-65,38,1.1,'#7f9d7f'),(-9,-62,-65,1.1,'#a0b397'),(-18,-67,-21,.9,'#92aa8c'),(-28,-75,-47,.9,'#a0b796'),(11,-91,11,.88,'#94ad90'),(6,-74,48,.9,'#9ab394'),(4,-43,59,1.1,'#79977b'),(15,-39,22,.94,'#9eb499'),(24,-49,53,.88,'#8da587'),(-3,-37,-49,1.25,'#93ab90'),(-1,-27,-76,1.07,'#789378'),(8,-27,69,.98,'#a3baa0')]:
        scene+=f'<g transform="translate({x} {y}) rotate({ang}) scale({s})"><path d="M0 0Q-15-13-6-26q5-9 10-8Q15-17 0 0Z" fill="{c}"/><path d="M0-2 2-26" fill="none" stroke="#728d73" opacity=".48" stroke-width=".8"/></g>'
    scene+='''<path d="M-21-1h42l-5 32q-16 8-32 0z" fill="url(#pot)"/>
    <ellipse cy="-1" rx="21" ry="4" fill="#ccb198"/><ellipse cy="-2" rx="17" ry="2.3" fill="#a78f76"/>
    <path d="M-1 0v-8" stroke="#91876c" stroke-width="2.5"/>
    <path d="M-17 8q17 5 35-1m-34 8q15 5 32 0m-31 8q14 4 30-1" fill="none" opacity=".4" stroke="#d8c2a8"/></g>'''
    if wall:
        scene += '''<path d="M208 0h48v282l-48-26Z" fill="#e0d9c9"/><path d="M0 0h208v256H0z" fill="#eae4d7"/>
        <path d="m208 251 48 26v5l-48-26H0v-5z" fill="#c7bfac"/><path d="M255 0v278" stroke="#c6beae"/>'''
    return scene
