"""Original 32-bar workout scores; all times in quarter notes, pitches in MIDI notes."""
TRACKS = {
    'sunbeam-pop': ('선빔 팝', 120, 'Dance Pop'),
    'neon-sprint': ('네온 스프린트', 132, 'Electro House'),
    'break-point': ('브레이크 포인트', 128, 'Breakbeat'),
}
# Bass roots and close upper voicings. B sections reorder the harmony, not just the drums.
HARMONY = {
    'sunbeam-pop': [(38, (62, 66, 69, 73)), (45, (61, 64, 69, 71)),
                    (47, (62, 66, 69, 71)), (43, (62, 66, 67, 71))],
    'neon-sprint': [(42, (57, 61, 66)), (38, (57, 62, 66)),
                    (45, (57, 61, 64)), (40, (56, 59, 64))],
    'break-point': [(40, (55, 59, 62, 66)), (43, (55, 59, 62, 69)),
                    (45, (55, 57, 61, 64)), (38, (54, 57, 62, 64))],
}
# Call/response phrases have space between the attacks for the spoken coach.
HOOKS = {
    'sunbeam-pop': [((.5, 73, .65), (1.5, 74, .28), (2, 78, .78), (3.25, 76, .50)),
                    ((.25, 73, 1.02), (2, 71, .38), (2.75, 69, .86)),
                    ((.50, 71, .58), (1.5, 74, .31), (2, 78, .74), (3.25, 81, .48)),
                    ((0, 79, .9), (1.5, 78, .46), (2.25, 74, 1.0))],
    'neon-sprint': [((0, 66, .28), (.75, 69, .37), (1.5, 73, .62), (3, 76, .32)),
                    ((.5, 74, .55), (1.5, 73, .4), (2.5, 69, .8)),
                    ((.25, 69, .4), (1, 73, .38), (1.75, 76, .65), (3.25, 73, .42)),
                    ((0, 71, .70), (1.25, 68, .45), (2.25, 64, .85))],
    'break-point': [((.75, 71, .35), (1.50, 74, .34), (2.25, 76, .84)),
                    ((.25, 74, .65), (1.75, 71, .4), (3, 67, .55)),
                    ((.75, 69, .28), (1.50, 73, .26), (2.25, 76, .64), (3.5, 78, .26)),
                    ((.50, 74, .72), (1.75, 69, .43), (3, 66, .67))],
}

def arrange(id, put):
    pop, house = id == 'sunbeam-pop', id == 'neon-sprint'
    order = [0, 1, 2, 3] * 4 + [2, 3, 0, 1] * 2 + [0, 1, 2, 3] * 2
    for bar, chord in enumerate(order):
        root, notes = HARMONY[id][chord]
        light = 16 <= bar < 20
        chorus = 8 <= bar < 16 or 20 <= bar < 28
        def play(voice, at, level, note=0, length=0, pan=0):
            put(voice, bar * 4 + at, level, note, length, pan)
        # Pop uses a pushing pickup, house a steady four-on-the-floor kick, breaks a two-bar broken loop.
        kicks = (0, 2) if light else ((0, 1.5, 2, 3.5) if bar % 2 else (0, 1, 2, 3)) if pop else (
            (0, 1, 2, 3) if house else ((0, 1.75, 2.5, 3.75) if bar % 2 else (0, .75, 2, 2.75)))
        for beat in kicks:
            play('kick', beat, .84 if beat % 1 == 0 else .66)
        for beat in (1.015, 3.015):
            play('clap' if pop or house else 'snare', beat, .42 if not light else .32)
        for i in range(8):
            play('hat', i / 2, (.073 if i % 2 == 0 else .16) * (.8 if light else 1), pan=.22)
        if not light and (chorus or not pop):
            for i in range(4):
                play('shaker', i + .768, .09 + .02 * (i % 2), pan=-.36)
        if not pop and not house:
            play('snare', 2.28 if bar % 2 else 1.78, .115)
        if bar % 8 == 7:
            for j, beat in enumerate((3.5, 3.75)):
                play('snare', beat, .14 + .07 * j, pan=-.12)
        if bar in (8, 20, 24):
            play('splash', 0, .23, pan=.45)
        pattern = ((0,0,.63), (1,7,.29), (1.75,12,.22), (2,0,.61), (3,7,.39)) if pop else (
            ((.5,0,.35), (1.5,0,.30), (1.87,12,.12), (2.5,0,.34), (3.5,7,.30)) if house else
            ((0,0,.55), (.76,12,.27), (1.5,7,.28), (2.25,0,.69), (3.5,12,.28)))
        for beat, interval, length in pattern if not light else ((0,0,1.45), (2.5,7,.72)):
            play('synthbass' if house else 'bass', beat, .42 if house else .44, root + interval, length)
        chord_hits = ((.03, 1.25), (2.51, .68)) if pop else (
            ((.5, .26), (1.5,.24), (2.5,.32), (3.5,.24)) if house else ((.26,.45), (1.77,.38), (3.25,.36)))
        for at, length in chord_hits if not light else ((.02, 2.8),):
            for j, n in enumerate(notes):
                play('stab' if house else 'keys', at + j * .009, .14 if house else .19,
                     n, length, (-.55, .38, -.20, .64)[j])
        if pop and not light:
            for beat in (.52, 1.52, 2.52, 3.52):
                for j, n in enumerate(notes[:3]):
                    play('guitar', beat + j * .013, .13, n, .22, -.43 + j * .09)
        if chorus or light:
            for j, n in enumerate(notes[:3]):
                play('pad', .01, .083, n, 3.9, (-.65, .6, -.25)[j])
        for j, (at, n, length) in enumerate(HOOKS[id][chord]):
            if chorus or (not light and (j < 2 or bar % 4 == 3)) or (light and j == 0):
                play('bell' if pop else 'lead' if house else 'pluck', at, .24 if chorus else .19,
                     n if not light else n - 12, length, .12)
        if chorus and bar % 2:
            play('bell', 3.77, .12, notes[-2] + 12, .17, -.34)
