"""
aivision  -  the AI Vision Pro 8 library
=======================================
Simple helper ("wrapper") functions so young coders can build REAL
AI projects with only a few lines of Python.

    from aivision import *

THE STAGE
    The stage (the picture on the right) is 640 wide and 480 tall.
    (0, 0) is the TOP-LEFT corner. x grows to the right, y grows downward.
    Every function in this library uses these stage numbers.

FRAMES
    Drawings appear on the next "frame". A new frame starts every time
    you look for something (find_faces, find_hands, ...) or call wait()
    or frame(). So inside a  while True:  loop, draw again every time.
"""

import json as _json
import math as _math
import random as _random
import re as _re
import time as _time

try:
    from _aiv_js import call as _js_call, sleep_ms as _js_sleep
except ImportError:  # running outside AI Vision Pro 8 (e.g. tests)
    _js_call = None

    def _js_sleep(ms):
        _time.sleep(ms / 1000)

try:
    from _aiv_js import clear_interrupt as _js_clear_interrupt
except ImportError:
    def _js_clear_interrupt():
        pass

WIDTH = 640
HEIGHT = 480

_frame = []
_sticky = None   # a graph that stays on the stage until something new is drawn
_said = {}
_start = _time.time()


class AIVisionError(Exception):
    """A friendly error from the AI Vision Pro 8 library."""


# ------------------------------------------------------------------ bridge
def _call(fn, present=False, **args):
    """Talk to the AI engine in the browser (internal)."""
    global _frame, _sticky
    if present:
        if _frame or _sticky is None:
            args["_ops"] = _frame
            _sticky = None
        else:
            args["_ops"] = _sticky      # keep a graph on screen while waiting for input
        _frame = []
    if _js_call is None:
        raise AIVisionError("aivision only works inside AI Vision Pro 8")
    out = _js_call(fn, _json.dumps(args))
    res = _json.loads(out) if out else None
    if isinstance(res, dict):
        if res.get("__stop__"):
            _js_clear_interrupt()
            raise KeyboardInterrupt("Program stopped")
        if "__error__" in res:
            raise AIVisionError(res["__error__"])
    return res


def _reset():
    global _frame, _start, _sticky
    _frame = []
    _sticky = None
    _said.clear()
    _start = _time.time()


def _op(kind, **data):
    data["t"] = kind
    _frame.append(data)


# ------------------------------------------------------------------ shapes
class Point:
    """A spot on the stage with an x and a y."""

    __slots__ = ("x", "y", "visible")

    def __init__(self, x, y, visible=1.0):
        self.x = round(x)
        self.y = round(y)
        self.visible = visible

    def __iter__(self):
        yield self.x
        yield self.y

    def __getitem__(self, i):
        return (self.x, self.y)[i]

    def __len__(self):
        return 2

    def __repr__(self):
        return f"Point(x={self.x}, y={self.y})"


class Thing:
    """Anything the AI finds: it has a box (x, y, w, h)."""

    kind = "thing"

    def __init__(self, d):
        self.x = round(d.get("x", 0))
        self.y = round(d.get("y", 0))
        self.w = round(d.get("w", 0))
        self.h = round(d.get("h", 0))
        self.score = round(d.get("score", 0) * 100) if d.get("score", 0) <= 1 else round(d.get("score", 0))

    @property
    def center(self):
        return Point(self.x + self.w / 2, self.y + self.h / 2)

    @property
    def center_x(self):
        return round(self.x + self.w / 2)

    @property
    def center_y(self):
        return round(self.y + self.h / 2)

    @property
    def area(self):
        return self.w * self.h

    def __repr__(self):
        return f"{self.kind}(x={self.x}, y={self.y}, w={self.w}, h={self.h})"


class Face(Thing):
    """A face found by find_faces() or read_faces()."""

    kind = "Face"

    def __init__(self, d):
        super().__init__(d)
        self.name = d.get("name")            # who it is (after teach_face)
        self.match = d.get("match")          # how sure about the name (0-100)
        self.age = d.get("age")              # guessed age (a number)
        self.age_group = d.get("age_group")  # like "8-12"
        self.gender = d.get("gender")        # "male" / "female" (a guess!)
        self.gender_sure = d.get("gender_sure")
        self.emotion = d.get("emotion")      # happy, sad, angry, surprised...
        self.emotions = d.get("emotions") or {}
        pts = d.get("points") or {}
        self.points = {k: [Point(*p) for p in v] for k, v in pts.items()}

    def _ear(self, eye):
        p = self.points.get(eye)
        if not p or len(p) < 6:
            return None
        a = distance(p[1], p[5])
        b = distance(p[2], p[4])
        c = distance(p[0], p[3]) or 1
        return (a + b) / (2 * c)

    def eye_openness(self):
        """About 0.30 when eyes are open, below 0.20 when closed."""
        vals = [v for v in (self._ear("left_eye"), self._ear("right_eye")) if v]
        return round(sum(vals) / len(vals), 3) if vals else None

    def eyes_closed(self):
        e = self.eye_openness()
        return e is not None and e < 0.21

    def smiling(self):
        return self.emotions.get("happy", 0) > 50

    def __repr__(self):
        extra = ""
        if self.name:
            extra += f", name={self.name!r}"
        if self.age is not None:
            extra += f", age={self.age}, gender={self.gender!r}, emotion={self.emotion!r}"
        return f"Face(x={self.x}, y={self.y}, w={self.w}, h={self.h}{extra})"


FINGERS = ["thumb", "index", "middle", "ring", "pinky"]
_TIPS = {"thumb": 4, "index": 8, "middle": 12, "ring": 16, "pinky": 20}
_PIPS = {"thumb": 3, "index": 6, "middle": 10, "ring": 14, "pinky": 18}
HAND_LINES = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8),
              (5, 9), (9, 10), (10, 11), (11, 12), (9, 13), (13, 14), (14, 15),
              (15, 16), (13, 17), (17, 18), (18, 19), (19, 20), (0, 17)]


class Hand(Thing):
    """A hand found by find_hands(). It has 21 points."""

    kind = "Hand"

    def __init__(self, d):
        self.points = [Point(p[0], p[1]) for p in d.get("points", [])]
        xs = [p.x for p in self.points] or [0]
        ys = [p.y for p in self.points] or [0]
        super().__init__({"x": min(xs), "y": min(ys), "w": max(xs) - min(xs),
                          "h": max(ys) - min(ys), "score": d.get("score", 1)})
        self.side = d.get("side", "?")          # "Left" or "Right"
        self.gesture = d.get("gesture", "None")  # Thumb_Up, Victory, Open_Palm...
        self.gesture_sure = round(d.get("gesture_score", 0) * 100)

    def tip(self, finger="index"):
        """Where is the tip of a finger? finger = thumb/index/middle/ring/pinky"""
        return self.points[_TIPS[finger]]

    def fingers_up(self):
        """A list of the fingers that are standing up."""
        p = self.points
        if len(p) < 21:
            return []
        up = []
        if distance(p[4], p[9]) > distance(p[3], p[9]) and distance(p[4], p[17]) > distance(p[5], p[17]):
            up.append("thumb")
        for f in FINGERS[1:]:
            if p[_TIPS[f]].y < p[_PIPS[f]].y:
                up.append(f)
        return up

    def count_fingers(self):
        return len(self.fingers_up())

    def pinch_distance(self):
        return round(distance(self.tip("thumb"), self.tip("index")))

    def is_pinching(self):
        size = distance(self.points[0], self.points[9]) or 1
        return self.pinch_distance() < size * 0.35

    def __repr__(self):
        return f"Hand(side={self.side!r}, gesture={self.gesture!r}, x={self.x}, y={self.y})"


BODY_PARTS = ["nose", "left_eye_inner", "left_eye", "left_eye_outer", "right_eye_inner",
              "right_eye", "right_eye_outer", "left_ear", "right_ear", "mouth_left",
              "mouth_right", "left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
              "left_wrist", "right_wrist", "left_pinky", "right_pinky", "left_index",
              "right_index", "left_thumb", "right_thumb", "left_hip", "right_hip",
              "left_knee", "right_knee", "left_ankle", "right_ankle", "left_heel",
              "right_heel", "left_foot_index", "right_foot_index"]
BODY_LINES = [("left_shoulder", "right_shoulder"), ("left_shoulder", "left_elbow"),
              ("left_elbow", "left_wrist"), ("right_shoulder", "right_elbow"),
              ("right_elbow", "right_wrist"), ("left_shoulder", "left_hip"),
              ("right_shoulder", "right_hip"), ("left_hip", "right_hip"),
              ("left_hip", "left_knee"), ("left_knee", "left_ankle"),
              ("right_hip", "right_knee"), ("right_knee", "right_ankle"),
              ("nose", "left_eye"), ("nose", "right_eye")]


class Body(Thing):
    """A person's body found by find_bodies(). Use body.nose, body.left_wrist ..."""

    kind = "Body"

    def __init__(self, d):
        raw = d.get("points", [])
        self.parts = {}
        for name, p in zip(BODY_PARTS, raw):
            self.parts[name] = Point(p[0], p[1], p[2] if len(p) > 2 else 1.0)
        seen = [p for p in self.parts.values() if p.visible > 0.5] or list(self.parts.values()) or [Point(0, 0)]
        xs = [p.x for p in seen]
        ys = [p.y for p in seen]
        super().__init__({"x": min(xs), "y": min(ys), "w": max(xs) - min(xs),
                          "h": max(ys) - min(ys), "score": 1})

    def part(self, name):
        return self.parts.get(name)

    def can_see(self, name):
        p = self.parts.get(name)
        return p is not None and p.visible > 0.5

    def __getattr__(self, name):
        parts = self.__dict__.get("parts", {})
        if name in parts:
            return parts[name]
        raise AttributeError(f"Body has no part called {name!r}. Try one of: {', '.join(BODY_PARTS[:12])} ...")


class Obj(Thing):
    """An object found by find_objects(), like a cup or a book."""

    kind = "Object"

    def __init__(self, d):
        super().__init__(d)
        self.name = d.get("name", "?")

    def __repr__(self):
        return f"Object({self.name!r}, sure={self.score}%, x={self.x}, y={self.y})"


class Guess:
    """What the AI thinks something is. .name, .score (0-100), .top list"""

    def __init__(self, d):
        d = d or {}
        self.name = d.get("name", "nothing")
        self.score = round(d.get("score", 0))
        self.top = [(t[0], round(t[1])) for t in d.get("top", [])]

    def __repr__(self):
        return f"Guess({self.name!r}, sure={self.score}%)"


# ------------------------------------------------------------------ photos
class Photo:
    """A picture. Get one with camera.snap(), upload_photo() or make_card()."""

    def __init__(self, d):
        self.id = d["id"]
        self.width = d.get("w", 0)
        self.height = d.get("h", 0)

    def _op(self, op, **args):
        return Photo(_call("photo_op", id=self.id, op=op, args=args))

    def show(self):
        """Show this photo on the stage (instead of the camera)."""
        _call("photo_show", id=self.id)
        return self

    def save(self, name="photo"):
        """Download this photo as a .png file."""
        _call("photo_save", id=self.id, name=name)

    def gray(self):
        return self._op("gray")

    def invert(self):
        return self._op("invert")

    def mirror(self):
        return self._op("mirror")

    def flip(self):
        return self._op("flip")

    def blur(self, amount=4):
        return self._op("blur", amount=amount)

    def bright(self, amount=40):
        return self._op("bright", amount=amount)

    def contrast(self, amount=40):
        return self._op("contrast", amount=amount)

    def sepia(self):
        return self._op("sepia")

    def edges(self):
        return self._op("edges")

    def pixelate(self, size=12):
        return self._op("pixelate", size=size)

    def cartoon(self):
        return self._op("cartoon")

    def only_color(self, color="red"):
        """Keep one colour (red/green/blue/yellow), make the rest gray."""
        return self._op("only_color", color=color)

    def crop(self, x, y, w, h):
        """Cut out a part of the photo (stage numbers)."""
        return self._op("crop", x=x, y=y, w=w, h=h)

    def crop_thing(self, thing, padding=20):
        """Cut out a face/hand/object that the AI found."""
        return self.crop(thing.x - padding, thing.y - padding, thing.w + 2 * padding, thing.h + 2 * padding)

    def pixels(self, size=16):
        """The photo as a small grid of (red, green, blue) numbers."""
        return [[tuple(px) for px in row] for row in _call("photo_pixels", id=self.id, size=size)]

    def color_at(self, x, y):
        """The (red, green, blue) colour at a stage spot."""
        return tuple(_call("photo_color_at", id=self.id, x=x, y=y))

    def __repr__(self):
        return f"Photo(id={self.id}, {self.width}x{self.height})"


def upload_photo(message="Choose a photo from your computer"):
    """Ask the user to pick a photo file. Returns a Photo."""
    return Photo(_call("upload_photo", present=True, message=message))


def make_card(title="ID CARD", name="Student", number="0001", photo=None,
              color="blue", line1="", line2=""):
    """Make a pretend ID card / hall ticket / voter card. Returns a Photo."""
    return Photo(_call("make_card", title=title, name=name, number=str(number),
                       photo=photo.id if photo else None, color=color,
                       line1=line1, line2=line2))


def _pid(photo):
    return photo.id if isinstance(photo, Photo) else None


class _Camera:
    """The webcam.  camera.start()  camera.snap()  camera.stop()"""

    def start(self):
        _call("camera_start")
        return self

    def stop(self):
        _call("camera_stop")

    def show(self):
        """Show the live camera on the stage again."""
        _call("camera_show")

    def snap(self):
        """Take a photo right now. Returns a Photo."""
        return Photo(_call("snap"))

    def is_on(self):
        return bool(_call("camera_is_on"))


camera = _Camera()


# ------------------------------------------------------------------ faces
def find_faces(photo=None):
    """Find faces (fast). Returns a list of Face boxes."""
    return [Face(d) for d in _call("faces", present=True, photo=_pid(photo), mode="fast")]


def read_faces(photo=None):
    """Find faces AND guess name, age, gender and emotion (slower)."""
    return [Face(d) for d in _call("faces", present=True, photo=_pid(photo), mode="full")]


def teach_face(name, photos=5):
    """Teach the AI a person's face using the camera. Look at the camera!"""
    r = _call("teach_face", present=True, name=str(name), count=photos)
    return r.get("count", 0)


def teach_face_photo(name, photo):
    """Teach the AI a face from a Photo. Returns True if a face was found."""
    return bool(_call("teach_face_photo", name=str(name), photo=photo.id))


def known_faces():
    """Who has the AI learned? {name: number_of_photos}"""
    return _call("known_faces")


def forget_faces(name=None):
    """Forget one person (or everyone if no name is given)."""
    _call("forget_faces", name=name)


def compare_faces(photo1, photo2):
    """How similar are the faces in two photos? 0-100 (50+ = same person). -1 if a face is missing."""
    return _call("compare", present=True, a=photo1.id, b=photo2.id)


def same_person(photo1, photo2, limit=50):
    s = compare_faces(photo1, photo2)
    return s >= limit


# ------------------------------------------------------------------ hands / body / objects
def find_hands(photo=None):
    """Find hands. Each Hand has 21 points, a side and a gesture."""
    return [Hand(d) for d in _call("hands", present=True, photo=_pid(photo))]


def find_bodies(photo=None):
    """Find people's bodies (pose). Use body.nose, body.left_wrist ..."""
    return [Body(d) for d in _call("bodies", present=True, photo=_pid(photo))]


def find_objects(photo=None):
    """Find everyday objects: person, cup, bottle, book, phone, chair ..."""
    return [Obj(d) for d in _call("objects", present=True, photo=_pid(photo))]


def what_is_this(photo=None):
    """Ask the AI to name what is in the picture (1000 kinds of things)."""
    return Guess(_call("classify", present=True, photo=_pid(photo)))


def teach_object(label, photos=15):
    """Teach the AI a new thing! Hold it in front of the camera."""
    return _call("teach_object", present=True, label=str(label), count=photos).get("count", 0)


def guess_object(photo=None):
    """What did you teach that this looks like? Returns a Guess."""
    return Guess(_call("guess_object", present=True, photo=_pid(photo)))


def taught_objects():
    return _call("taught_objects")


def forget_objects():
    _call("forget_objects")


# ------------------------------------------------------------------ text, qr
def read_text(photo=None):
    """Read printed words and numbers in a picture (OCR)."""
    return _call("ocr", present=True, photo=_pid(photo))


def find_numbers(text, digits=1):
    """All the numbers inside some text, like ['1024', '7']"""
    return [n for n in _re.findall(r"[0-9]+", text or "") if len(n) >= digits]


def read_qr(photo=None):
    """Read a QR code. Returns its text, or '' if none is seen."""
    return _call("qr", present=True, photo=_pid(photo))


# ------------------------------------------------------------------ drawing
def _xy(thing):
    if isinstance(thing, Thing):
        return thing.x, thing.y, thing.w, thing.h
    raise AIVisionError("draw_box needs something the AI found (a face, hand or object). Use draw_rect(x, y, w, h) for numbers.")


def draw_box(thing, text="", color="lime", thickness=3):
    """Draw a box around a face / hand / object, with a label."""
    x, y, w, h = _xy(thing)
    _op("rect", x=x, y=y, w=w, h=h, color=color, lw=thickness, text=str(text))


def draw_rect(x, y, w, h, color="lime", fill=False, thickness=3):
    _op("rect", x=x, y=y, w=w, h=h, color=color, lw=thickness, fill=fill)


def draw_text(text, x, y, color="white", size=28, background=None):
    _op("text", text=str(text), x=x, y=y, color=color, size=size, bg=background)


def draw_circle(x, y, radius=10, color="red", fill=True):
    _op("circle", x=x, y=y, r=radius, color=color, fill=fill)


def draw_line(x1, y1, x2, y2, color="yellow", thickness=4):
    _op("line", x1=x1, y1=y1, x2=x2, y2=y2, color=color, lw=thickness)


def draw_emoji(emoji, x, y, size=60):
    """Draw an emoji with its middle at (x, y)."""
    _op("emoji", text=str(emoji), x=x, y=y, size=size)


def draw_points(points, color="cyan", size=4):
    _op("points", pts=[[p[0], p[1]] for p in points], color=color, r=size)


def draw_hand(hand, color="cyan"):
    p = hand.points
    for a, b in HAND_LINES:
        draw_line(p[a].x, p[a].y, p[b].x, p[b].y, color, 3)
    draw_points(p, "white", 4)


def draw_body(body, color="orange"):
    for a, b in BODY_LINES:
        if body.can_see(a) and body.can_see(b):
            pa, pb = body.parts[a], body.parts[b]
            draw_line(pa.x, pa.y, pb.x, pb.y, color, 5)
    draw_points([p for p in body.parts.values() if p.visible > 0.5], "white", 4)


def draw_face_points(face, color="cyan"):
    for pts in face.points.values():
        draw_points(pts, color, 2)


def draw_photo(photo, x, y, w, h):
    """Draw a photo in a small box on the stage."""
    _op("photo", id=photo.id, x=x, y=y, w=w, h=h)


def draw_meter(value, maximum=100, label="", x=20, y=440, w=600, color="lime"):
    """Draw a progress bar (great for scores and timers)."""
    _op("meter", v=value, max=maximum or 1, label=str(label), x=x, y=y, w=w, color=color)


def bar_chart(data, title="", color="#4f8cff"):
    """Draw a bar chart from a dictionary like {"Boys": 12, "Girls": 15}"""
    _op("chart", data={str(k): v for k, v in dict(data).items()}, title=str(title), color=color)


def paint(x, y, color="yellow", size=8):
    """Paint a dot that STAYS on the stage (for air drawing)."""
    _op("paint", x=x, y=y, color=color, r=size)


def clear_paint():
    _op("clear_paint")


def clear():
    """Throw away the drawings made so far in this frame."""
    global _frame
    _frame = []


def frame():
    """Show your drawings now and wait a tiny moment (use in loops)."""
    _call("present", present=True)
    _js_sleep(30)


# ------------------------------------------------------------------ screen + buttons
def show(text, color="green"):
    """Show a big message banner on the stage."""
    _call("show", text=str(text), color=color)


def hide_message():
    _call("show", text="", color="green")


def buttons(*labels):
    """Put clickable buttons under the stage."""
    _call("buttons", labels=[str(l) for l in labels])


def pressed():
    """Which button was clicked since last time? (or None)"""
    return _call("pressed", present=True)


def wait_click(*labels):
    """Show buttons and WAIT until one is clicked. Returns its label."""
    return _call("wait_click", present=True, labels=[str(l) for l in labels])


def countdown(seconds=3):
    _call("countdown", present=True, n=seconds)


def last_key():
    """The last keyboard key pressed on the stage (or None)."""
    return _call("last_key")


def last_click():
    """Where the stage was last clicked, as a Point (or None)."""
    r = _call("last_click")
    return Point(r[0], r[1]) if r else None


def ask(question="Type your answer:"):
    """Ask a question and get typed text back."""
    return _call("input", present=True, prompt=str(question))


def ask_number(question="Type a number:"):
    while True:
        t = ask(question)
        try:
            return int(t)
        except ValueError:
            try:
                return float(t)
            except ValueError:
                question = "Numbers only please! " + question.split("! ")[-1]


# ------------------------------------------------------------------ voice + sound
def say(text, lang="en-IN", wait=False, rate=1.0):
    """Speak out loud. (The same words are not repeated within 3 seconds.)"""
    text = str(text)
    t = _time.time()
    if t - _said.get(text, -99) < 3:
        return
    _said[text] = t
    _call("say", text=text, lang=lang, wait=wait, rate=rate)


def listen(lang="en-IN", seconds=6):
    """Listen to the microphone and return what was said (small letters)."""
    return (_call("listen", present=True, lang=lang, seconds=seconds) or "").lower().strip()


def beep(freq=880, seconds=0.15):
    _call("beep", freq=freq, secs=seconds)


_NOTES = {"C": 261.6, "D": 293.7, "E": 329.6, "F": 349.2, "G": 392.0, "A": 440.0,
          "B": 493.9, "C5": 523.3, "D5": 587.3, "E5": 659.3}


def play_note(note="C", seconds=0.3):
    beep(_NOTES.get(str(note).upper(), 440), seconds)
    wait(seconds)


# ------------------------------------------------------------------ time
def wait(seconds=1):
    """Pause the program (drawings are shown first)."""
    _call("present", present=True)
    end = _time.time() + max(0, seconds)
    while True:
        left = end - _time.time()
        if left <= 0:
            break
        _js_sleep(min(50, left * 1000))


def now():
    """The time right now, like '10:35:07 AM'"""
    return _call("now")


def today():
    """Today's date, like '28-11-2026'"""
    return _call("today")


def timer():
    """Seconds since the program started."""
    return round(_time.time() - _start, 2)


# ------------------------------------------------------------------ data
class Sheet:
    """A table that shows in the Table tab and can be downloaded for Excel.

    sheet = Sheet("Attendance")
    sheet.add(Name="Ravi", Status="Present")   # Date + Time are added for you
    """

    def __init__(self, name="Attendance", columns=None, add_time=True, fresh=False):
        self.name = str(name)
        _call("sheet_init", name=self.name, columns=list(columns or []), add_time=add_time, fresh=fresh)

    def add(self, *values, **named):
        return _call("sheet_add", name=self.name, values=[str(v) for v in values],
                     named={k: str(v) for k, v in named.items()})

    def has(self, value, column=None, today_only=False):
        """Is this value already in the sheet?"""
        return bool(_call("sheet_has", name=self.name, value=str(value), column=column, today_only=today_only))

    @property
    def rows(self):
        return _call("sheet_rows", name=self.name)

    def column(self, column):
        return [r.get(column, "") for r in self.rows]

    def count(self):
        return len(self.rows)

    def clear(self):
        _call("sheet_clear", name=self.name)

    def show(self):
        _call("sheet_show", name=self.name)

    def download(self):
        """Download as a .csv file (opens in Excel / Google Sheets)."""
        _call("sheet_download", name=self.name)


def record(name, status="Present", sheet="Attendance"):
    """Quick attendance: adds Name, Status, Date and Time to a sheet."""
    Sheet(sheet).add(Name=name, Status=status)


def tally(items):
    """Count things: tally(["boy", "girl", "boy"]) -> {"boy": 2, "girl": 1}"""
    out = {}
    for i in items:
        out[i] = out.get(i, 0) + 1
    return out


def percent(part, whole):
    return round(100 * part / whole, 1) if whole else 0


# ------------------------------------------------------------------ maths helpers
def _pt(a):
    if isinstance(a, Thing):
        return a.center
    return a


def distance(a, b):
    """Distance between two points (or two things)."""
    a, b = _pt(a), _pt(b)
    return _math.hypot(a[0] - b[0], a[1] - b[1])


def angle(a, b, c):
    """The angle at point b (in degrees) made by a-b-c. Great for elbows and knees!"""
    a, b, c = _pt(a), _pt(b), _pt(c)
    ang = _math.degrees(_math.atan2(c[1] - b[1], c[0] - b[0]) - _math.atan2(a[1] - b[1], a[0] - b[0]))
    ang = abs(ang)
    return round(360 - ang if ang > 180 else ang)


def biggest(things):
    """The biggest (closest) thing in a list, or None."""
    return max(things, key=lambda t: t.area) if things else None


def random_number(low=1, high=10):
    return _random.randint(low, high)


def random_choice(items):
    return _random.choice(list(items))


# ------------------------------------------------------------------ class 8: graphs and pixel grids
def _present_sticky():
    global _sticky
    ops = list(_frame)
    frame()
    _sticky = ops


def _panel(x, y, w, h, title):
    draw_rect(x - 58, y - 52, w + 78, h + 92, "#ffffff", fill=True)
    if title:
        draw_text(title, x, y - 40, "#14132b", 22, "#ffffff")
    draw_line(x, y + h, x + w, y + h, "#9aa0b4", 2)
    draw_line(x, y, x, y + h, "#9aa0b4", 2)


def plot(values, title="", color="#5b4bff", x=60, y=80, w=540, h=330):
    """Draw a line graph of a list of numbers - perfect for watching an AI learn (loss going down)."""
    vals = [float(v) for v in values]
    if not vals:
        return
    lo, hi = min(vals), max(vals)
    span = (hi - lo) or 1
    _panel(x, y, w, h, title)
    step = w / max(1, len(vals) - 1)
    pts = [(x + i * step, y + h - (v - lo) / span * h) for i, v in enumerate(vals)]
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        draw_line(x1, y1, x2, y2, color, 3)
    if len(pts) == 1:
        draw_circle(pts[0][0], pts[0][1], 5, color)
    draw_text(f"{hi:.3g}", x - 54, y - 6, "#4a4867", 14, "#ffffff")
    draw_text(f"{lo:.3g}", x - 54, y + h - 12, "#4a4867", 14, "#ffffff")
    draw_text(f"{len(vals)} steps", x + w - 70, y + h + 10, "#4a4867", 14, "#ffffff")
    _present_sticky()


def scatter(points, colors=None, title="", x=60, y=80, w=540, h=330, line=None):
    """Draw dots for a list of (x, y) numbers. colors: one colour per dot.
    line=(m, c) also draws the straight line y = m*x + c."""
    pts = [(float(p[0]), float(p[1])) for p in points]
    if not pts:
        return
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    if line:
        y0, y1 = min(y0, line[0] * x0 + line[1], line[0] * x1 + line[1]), max(y1, line[0] * x0 + line[1], line[0] * x1 + line[1])
    sx, sy = (x1 - x0) or 1, (y1 - y0) or 1
    to_px = lambda a, b: (x + (a - x0) / sx * w, y + h - (b - y0) / sy * h)
    _panel(x, y, w, h, title)
    if line:
        (ax, ay), (bx, by) = to_px(x0, line[0] * x0 + line[1]), to_px(x1, line[0] * x1 + line[1])
        draw_line(ax, ay, bx, by, "#ff6b4a", 3)
    for i, (a, b) in enumerate(pts):
        px, py = to_px(a, b)
        draw_circle(px, py, 6, (colors[i] if colors else "#5b4bff"))
    draw_text(f"x: {x0:.3g} to {x1:.3g}", x, y + h + 10, "#4a4867", 14, "#ffffff")
    draw_text(f"y: {y0:.3g} to {y1:.3g}", x + w - 150, y + h + 10, "#4a4867", 14, "#ffffff")
    _present_sticky()


def show_grid(grid, x=20, y=20, cell=None, title="", present=True):
    """Draw a 2-D list of pixels as big squares. Each pixel is a number 0-255 (gray)
    or an (r, g, b) tuple. Great for seeing what a filter does.
    Use present=False for all but the last grid to show several side by side."""
    rows = len(grid)
    cols = len(grid[0]) if rows else 0
    if not rows or not cols:
        return
    cell = cell or max(2, min(600 // cols, 440 // rows))
    if title:
        draw_text(title, x, y + 18, "white", 20, "black")
        y += 30
    for r, row in enumerate(grid):
        for c, v in enumerate(row):
            if isinstance(v, (int, float)):
                g = max(0, min(255, int(v)))
                col = f"rgb({g},{g},{g})"
            else:
                col = f"rgb({max(0, min(255, int(v[0])))},{max(0, min(255, int(v[1])))},{max(0, min(255, int(v[2])))})"
            draw_rect(x + c * cell, y + r * cell, cell, cell, col, fill=True, thickness=0)
    if present:
        _present_sticky()


def gray_grid(photo, size=48):
    """A photo as a 2-D list of gray values (0 = black, 255 = white), size pixels wide."""
    return [[round(0.299 * r + 0.587 * g + 0.114 * b) for r, g, b in row] for row in photo.pixels(size)]


# ------------------------------------------------------------------ class 8: datasets for your own models
def hand_features(hand):
    """42 numbers that describe the SHAPE of a hand: every point measured from the wrist
    and divided by the hand's size, so moving the hand or going nearer/farther does not change them."""
    p = hand.points
    size = distance(p[0], p[9]) or 1
    out = []
    for q in p:
        out += [round((q.x - p[0].x) / size, 3), round((q.y - p[0].y) / size, 3)]
    return out


def save_dataset(name, rows):
    """Save a list of (label, [numbers]) in a table, so other projects can use it. Replaces old data."""
    rows = list(rows)
    n = len(rows[0][1]) if rows else 0
    sheet = Sheet(name, ["label"] + [f"f{i}" for i in range(n)], add_time=False, fresh=True)
    for label, feats in rows:
        sheet.add(label, *feats)
    return len(rows)


def load_dataset(name):
    """Load a dataset saved with save_dataset(): a list of (label, [numbers])."""
    out = []
    for r in Sheet(name, add_time=False).rows:
        feats = []
        i = 0
        while f"f{i}" in r:
            try:
                feats.append(float(r[f"f{i}"]))
            except (TypeError, ValueError):
                break
            i += 1
        if r.get("label") and feats:
            out.append((r["label"], feats))
    return out


def practice_hand_data(per_class=30, seed=1, noise=0.05):
    """Made-up hand data (fist / open / peace) for practising without a camera.
    Like real hands, each example is turned, sized and bent a little differently."""
    rnd = _random.Random(seed)
    straight = [(0, 0), (-.4, -.2), (-.7, -.4), (-.9, -.6), (-1.1, -.8), (-.35, -.95), (-.4, -1.35), (-.42, -1.6), (-.44, -1.85),
                (0, -1), (0, -1.45), (0, -1.75), (0, -2), (.3, -.95), (.33, -1.35), (.35, -1.6), (.37, -1.82),
                (.55, -.8), (.65, -1.1), (.72, -1.3), (.78, -1.48)]
    # how bent each finger is (0 = straight, 1 = fully bent) for each sign: thumb, index, middle, ring, pinky
    signs = {"fist": [(.6, 1)] * 5, "open": [(0, .25)] * 5, "peace": [(.6, 1), (0, .25), (0, .25), (.6, 1), (.6, 1)]}
    data = []
    for label, ranges in signs.items():
        for _ in range(per_class):
            pts = list(straight)
            for f, (lo, hi) in enumerate(ranges):
                bend = rnd.uniform(lo, hi)
                if rnd.random() < .15:                      # some people do the sign a bit sloppily
                    bend = rnd.uniform(.25, .6)
                mx, my = straight[1 + 4 * f]
                for j, (shrink, drop) in enumerate(((.6, .12), (.35, .3), (.3, .45))):
                    sx, sy = straight[2 + 4 * f + j]
                    cx, cy = mx + (sx - mx) * shrink, my + (sy - my) * shrink + drop
                    pts[2 + 4 * f + j] = (sx + (cx - sx) * bend, sy + (cy - sy) * bend)
            turn = _math.radians(rnd.gauss(0, 15))
            scale = rnd.uniform(.85, 1.15)
            cos, sin = _math.cos(turn), _math.sin(turn)
            feats = []
            for x, y in pts:
                x, y = (x * cos - y * sin) * scale, (x * sin + y * cos) * scale
                feats += [round(x + rnd.gauss(0, noise), 3), round(y + rnd.gauss(0, noise), 3)]
            data.append((label, feats))
    rnd.shuffle(data)
    return data


__all__ = [n for n in dir() if not n.startswith("_")]
