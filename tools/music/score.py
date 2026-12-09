"""Original 40-bar score for Pulse Drive. Timing uses quarter-note beats."""
from dataclasses import dataclass
from random import Random

TITLE = '펄스 드라이브'
BPM = 124
BEATS_PER_BAR = 4
BEAT = 60 / BPM
SR = 44_100

# Bass root, chord third as an interval, first-inversion upper voicing.
CHORDS = {
    'Fm9': (41, 3, (56, 60, 63, 67)),
    'Dbmaj9': (37, 4, (56, 60, 63, 65)),
    'Abmaj9': (44, 4, (55, 58, 60, 63)),
    'Eb13': (39, 4, (55, 58, 61, 65, 72)),
    'Bbm9': (34, 3, (56, 60, 61, 65)),
    'C7sus': (36, 5, (55, 58, 60, 65)),
    'C7': (36, 4, (55, 58, 60, 64)),
}
A = ('Fm9', 'Dbmaj9', 'Abmaj9', 'Eb13')
B = ('Bbm9', 'Dbmaj9', 'Fm9', 'Eb13')
HARMONY = A * 4 + B * 3 + A + ('Bbm9', 'Dbmaj9', 'C7sus', 'C7') * 2
BARS = len(HARMONY)
FRAMES = round(BARS * BEATS_PER_BAR * BEAT * SR)

# Melody leaves whole beats empty for the coach. Each list is one bar.
HOOK = (
    ((.50, 72, .54), (1.25, 75, .38), (1.75, 77, .70), (3.25, 75, .37)),
    ((.25, 72, .74), (1.50, 68, .40), (2.25, 65, .83)),
    ((.75, 67, .50), (1.50, 70, .43), (2.50, 72, .74)),
    ((.50, 70, .51), (1.50, 67, .56), (2.75, 65, .33), (3.25, 67, .39)),
)
LIFT = (
    ((.50, 68, .43), (1.25, 72, .50), (2.25, 73, .76)),
    ((.75, 72, .70), (2.00, 65, .44), (3.00, 68, .48)),
    ((.50, 72, .56), (1.25, 75, .41), (1.75, 77, .86), (3.00, 80, .48)),
    ((.25, 79, .57), (1.25, 77, .57), (2.75, 70, .67)),
)
BASS_PATTERNS = (
    ((0, 0, .30), (.75, 0, .20), (1.50, 12, .30), (2.25, 7, .35), (2.75, 0, .18), (3.50, 12, .30)),
    ((0, 0, .29), (.50, 12, .31), (1.25, 7, .30), (1.75, 12, .18), (2.50, 0, .48), (3.50, 7, .22)),
    ((0, 0, .35), (.75, 7, .23), (1.50, 12, .35), (2.25, 0, .25), (3, 7, .36), (3.75, None, .15)),
    ((0, 0, .27), (.75, 12, .28), (1.50, 7, .28), (2.25, 0, .26), (2.75, 'third', .22), (3.50, None, .32)),
)


@dataclass(frozen=True)
class Event:
    voice: str
    beat: float
    length: float
    note: int
    level: float
    pan: float


def events():
    rng = Random(12440)
    for bar, chord in enumerate(HARMONY):
        root, third, voicing = CHORDS[chord]
        next_root = CHORDS[HARMONY[(bar + 1) % BARS]][0]
        start = bar * BEATS_PER_BAR
        # 1–8 pocket, 9–16 theme, 17–24 breakdown/build, 25–32 lift, 33–40 return.
        pocket = bar < 8
        breakdown = 16 <= bar < 22
        build = 22 <= bar < 24
        lift = 24 <= bar < 32
        turnaround = bar >= 32

        def hit(voice, at, level, pan=0, note=0, length=0, human=True):
            # Slight late 16ths keep space between the pick, hat and machine kick.
            laid_back = .015 if round(at * 4) % 2 == 1 else 0
            offset = rng.uniform(-.005, .005) + laid_back if human else 0
            velocity = rng.uniform(.939, 1.060) if human else 1
            return Event(voice, start + at + offset, length, note, level * velocity, pan)

        beats = (0, 2) if breakdown else range(4)
        for beat in beats:
            yield hit('kick', beat, (.93 if beat == 0 else .85) * (.74 if breakdown else 1), human=False)
        for beat in (1.018, 3.018):
            yield hit('clap', beat, .32 if breakdown else .46)
        for beat in range(4):
            yield hit('hat', beat + .5, (.27 if breakdown else .40) * (1 if beat % 2 == 0 else .89), .20, length=.20)
            if not breakdown or beat in (1, 3):
                yield hit('hat', beat + .25, .17 + (.055 if beat % 2 == 0 else 0), -.25, length=.065)
            if (bar + beat) % 3 == 0 or lift:
                yield hit('shaker', beat + .75, .205, -.36, length=.13)
        if bar in (7, 15, 23, 31, 39):
            for beat, level in ((3.49, .13), (3.74, .21)):
                yield hit('clap', beat, level, -.12)
        if bar in (8, 24, 32):
            yield hit('splash', 0, .17, .29, human=False)
        if build:
            for beat in (2.50, 2.75, 3.50, 3.75):
                yield hit('shaker', beat, .24, .35, length=.14)

        bass = ((0, 0, .64), (1.5, 12, .37), (2.5, 7, .52), (3.50, None, .27)) if breakdown else BASS_PATTERNS[bar % 4]
        for at, interval, length in bass:
            note = next_root - 1 if interval is None else root + (third if interval == 'third' else interval)
            if note < 33:
                note += 12
            yield hit('bass', at, (.62 if breakdown else .69) * (1 if at == 0 else .83), note=note, length=length)

        guitar = ((.50, .61), (1.25, .59), (2.25, .48), (2.75, .51), (3.50, .65))
        if bar % 2:
            guitar = ((.25, .50), (.75, .53), (1.50, .66), (2.50, .55), (3.25, .47), (3.75, .57))
        if breakdown:
            guitar = ((.75, .39), (2.75, .39))
        for i, (at, level) in enumerate(guitar):
            strings = voicing[-3:] if (i + bar) % 2 == 0 else voicing[:3][::-1]
            for j, note in enumerate(strings):
                yield hit('guitar', at + j * .007, level * (1 - j * .08), -.39 + j * .035,
                          note, .20 if (i + bar) % 3 == 0 else .32)
        if not breakdown:
            for at in ((1.75, 3.75) if bar % 2 == 0 else (.50, 2.75)):
                yield hit('ghost', at, .36, -.31)

        # Warm electric-piano chords answer rather than doubling the guitar strokes.
        keys = ((.06, 1.5, .52), (2.00, 1.36, .43)) if breakdown else ((.08, .90, .44), (2.52, .63, .47))
        if lift:
            keys = ((.02, 1.25, .50), (1.75, .54, .37), (2.78, .80, .43))
        for at, length, level in keys:
            for i, note in enumerate(voicing):
                yield hit('keys', at + i * .006, level * (1 - i * .08), .24 + i * .055, note, length)
        if 4 <= bar < 36 or bar >= 38:
            for i, note in enumerate(voicing[:4]):
                yield hit('pad', .02 + i * .009, .32 if breakdown else .24, (-.60, .52, -.31, .62)[i], note, 4.28)

        melody = ()
        if 8 <= bar < 16 or 28 <= bar < 32:
            melody = HOOK[bar % 4]
        elif 24 <= bar < 28:
            melody = LIFT[bar % 4]
        elif breakdown or (pocket and bar in (5, 7)):
            melody = ((1.75, voicing[-1], .68), (3.25, voicing[-2], .45))
        elif turnaround and bar in (32, 34, 36):
            melody = ((.75, voicing[-1] + 12, .48), (2.25, voicing[-2] + 12, .61))
        for i, (at, note, length) in enumerate(melody):
            yield hit('lead', at, .66 if lift else .54, .10 + .06 * (i % 2), note, length)
