"""
aivision  -  a friendly Python wrapper for AI Vision experiments
==================================================================

Made for school students. Every function has a simple name and does one
clear job, so young coders can build real AI apps in a few lines:

    from aivision import *

    cam = Camera()
    while cam.is_open():
        frame = cam.read()
        for face in detect_faces(frame):
            draw_box(frame, face, "green", "Face")
        show(frame)

Under the hood it uses OpenCV for pictures and small pre-trained neural
networks for faces (a face finder, a face "fingerprint" network for
recognition and an emotion network). Students do not need to know
those details to get started, but every function is short and readable
so curious students can open this file and learn how it works.

BROWSER EDITION: this copy runs inside the web browser. Python and
OpenCV run in WebAssembly (Pyodide); the camera and the face AI models
run in the browser page, and talk to Python through `_aiv5`.
"""

import csv
import datetime as _dt
import glob
import json as _json
import math
import os
import sys
import time

import cv2
import numpy as np

try:
    import _aiv5            # the link to the browser page (set up by the IDE)
except ImportError:         # pragma: no cover - outside the browser IDE
    _aiv5 = None

__all__ = [
    # colours & basics
    "COLORS", "color", "wait", "now_time", "today", "now", "FPSCounter",
    # camera & screen
    "Camera", "show", "take_photo",
    # images
    "blank_image", "load_image", "save_image", "resize", "flip", "rotate",
    "to_gray", "blur", "edges", "cartoon", "crop", "pixelate", "brightness",
    "adjust_brightness", "tint", "invert", "sketch",
    # drawing
    "draw_box", "draw_text", "draw_rect", "draw_circle", "draw_line",
    "draw_banner", "draw_counter", "draw_progress", "draw_emoji", "draw_label",
    "draw_panel", "side_by_side",
    # faces
    "Face", "detect_faces", "detect_eyes", "detect_smile", "face_position", "classic_detectors_available",
    # face recognition
    "capture_faces", "FaceRecognizer", "list_people",
    # emotion
    "EMOTIONS", "detect_emotion", "emotion_message", "emotion_color",
    # mask
    "detect_mask", "mask_score",
    # other vision tools
    "MotionDetector", "find_color",
    # sound & speech (played in the browser)
    "beep", "say",
    # data logging & charts
    "log_csv", "read_csv", "mark_attendance", "log_mood", "count_values",
    "bar_chart", "line_chart",
]

_MODELS = "/aiv_models"          # classic detectors are downloaded here when first needed
__version__ = "1.6-web"
_IN_IDE = _aiv5 is not None


class AIVisionError(Exception):
    """A friendly error from the aivision library."""


def _msg(tag, value=""):
    """Send a special message to the IDE (sounds, speech, status)."""
    if _IN_IDE:
        _aiv5.msg(tag, str(value))


def _call(fn, **args):
    """Ask the browser page to do something (camera, face AI ...) and wait for the answer."""
    if not _IN_IDE:
        raise AIVisionError("This needs the AI Vision Code IDE in the browser.")
    out = _aiv5.call(fn, _json.dumps(args))
    res = _json.loads(out) if out else None
    if isinstance(res, dict):
        if res.get("__stop__"):
            _aiv5.clear_interrupt()
            raise KeyboardInterrupt("Program stopped")
        if "__error__" in res:
            raise AIVisionError(res["__error__"])
    return res


_MAX_PIXELS = 16 * 1024 * 1024 // 4


def _send_image(img):
    """Copy a picture into the shared memory the browser page can read. Returns (w, h)."""
    if img is None or not hasattr(img, "shape"):
        raise ValueError("Expected a picture (for example a camera frame or load_image()).")
    img = _ensure_bgr(np.asarray(img, dtype=np.uint8))
    h, w = img.shape[:2]
    if w * h > _MAX_PIXELS:
        raise ValueError(f"The picture is too big ({w}x{h}). Use resize() to make it smaller first.")
    rgba = cv2.cvtColor(img, cv2.COLOR_BGR2RGBA)
    _aiv5.pix.subarray(0, rgba.size).assign(rgba.reshape(-1))
    return w, h


def _receive_image(w, h):
    """Read a picture the browser page put in shared memory (RGBA) as an OpenCV BGR picture."""
    buf = np.empty(w * h * 4, np.uint8)
    _aiv5.pix.subarray(0, buf.size).assign_to(buf)
    return cv2.cvtColor(buf.reshape(h, w, 4), cv2.COLOR_RGBA2BGR)


_fs = {"dirty": False, "last": 0.0}


def _files_changed():
    """Remember that a file was saved, so it is copied to the student's storage soon."""
    _fs["dirty"] = True


def _maybe_sync(force=False):
    if _IN_IDE and _fs["dirty"] and (force or time.time() - _fs["last"] > 2.0):
        _fs["dirty"] = False
        _fs["last"] = time.time()
        _aiv5.sync_fs()


# ----------------------------------------------------------------------
# Colours
# ----------------------------------------------------------------------
# OpenCV stores colours as (Blue, Green, Red) - "BGR", not RGB!
COLORS = {
    "red": (40, 40, 230), "green": (60, 190, 60), "blue": (230, 120, 30),
    "yellow": (0, 215, 255), "orange": (0, 140, 255), "purple": (200, 60, 150),
    "pink": (180, 105, 255), "white": (255, 255, 255), "black": (0, 0, 0),
    "gray": (128, 128, 128), "grey": (128, 128, 128), "cyan": (230, 220, 0),
    "brown": (40, 80, 140), "navy": (90, 30, 10), "lime": (0, 255, 128),
    "sky": (235, 206, 135),
}


def color(c):
    """Turn a colour name like 'red' (or a (B, G, R) tuple) into BGR."""
    if isinstance(c, str):
        key = c.lower().strip()
        if key not in COLORS:
            raise ValueError(f"Unknown colour '{c}'. Try one of: {', '.join(sorted(COLORS))}")
        return COLORS[key]
    return tuple(int(v) for v in c)


# ----------------------------------------------------------------------
# Time helpers
# ----------------------------------------------------------------------
def wait(seconds):
    """Pause the program for some seconds."""
    _sleep(seconds)


def _sleep(seconds):
    """A real pause in the browser (in small steps, so the Stop button still works)."""
    end = time.time() + max(0.0, float(seconds))
    while True:
        left = end - time.time()
        if left <= 0:
            return
        if _IN_IDE:
            _aiv5.sleep_ms(min(left, 0.1) * 1000)
        else:
            _real_sleep(min(left, 0.1))


_real_sleep = time.sleep


def now_time():
    """Current time as text, e.g. '10:42:05'."""
    return _dt.datetime.now().strftime("%H:%M:%S")


def today():
    """Today's date as text, e.g. '2026-11-18'."""
    return _dt.date.today().isoformat()


def now():
    """Date and time as text, e.g. '2026-11-18 10:42:05'."""
    return _dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")


class FPSCounter:
    """Counts how many frames per second (FPS) your program shows."""

    def __init__(self):
        self._times = []

    def tick(self):
        t = time.time()
        self._times.append(t)
        self._times = [x for x in self._times if t - x < 1.0]
        return len(self._times)


# ----------------------------------------------------------------------
# Camera
# ----------------------------------------------------------------------
class Camera:
    """
    Opens the webcam.

        cam = Camera()                 # default webcam
        cam = Camera(mirror=False)     # do not flip like a mirror
        cam = Camera("video.mp4")      # read a video file instead

    If no webcam is found, a moving DEMO picture is used so the
    program still runs.
    """

    def __init__(self, source=0, mirror=True, width=640, height=480):
        self.mirror = mirror
        self.width, self.height = int(width), int(height)
        self.demo = False
        self._t0 = time.time()
        self._frames = 0
        if isinstance(source, str) and source.isdigit():
            source = int(source)
        if isinstance(source, str) and source != "demo":
            print("ℹ️ Video files cannot be played in the browser IDE - using the webcam instead.", flush=True)
        res = None
        if source != "demo" and _IN_IDE:
            res = _call("camera_start")
        if not res or not res.get("ok"):
            self.demo = True
            reason = (res or {}).get("reason")
            if reason:
                print("⚠️ " + reason, flush=True)
            print("📷 No camera found - using DEMO mode (a moving test picture).", flush=True)
        else:
            print("📷 Camera is ON", flush=True)
        self._open = True
        _msg("CAMERA", "demo" if self.demo else "on")

    def is_open(self):
        """True while the camera is working."""
        return self._open

    def read(self):
        """Take one picture (a 'frame') from the camera."""
        self._frames += 1
        if self.demo:
            frame = _demo_frame(time.time() - self._t0, self.width, self.height)
            _sleep(1 / 30)
            return frame
        res = _call("frame", mirror=bool(self.mirror), width=self.width, height=self.height)
        if not res or not res.get("w"):
            self._open = False
            return blank_image(self.width, self.height, "black")
        return _receive_image(res["w"], res["h"])

    def close(self):
        """Switch the camera off."""
        self._open = False
        if _IN_IDE and not self.demo:
            _call("camera_stop")


def _demo_frame(t, w, h):
    """A colourful animated test picture used when there is no webcam."""
    y = np.linspace(0, 1, h)[:, None]
    img = np.zeros((h, w, 3), np.uint8)
    img[:] = np.dstack([
        (90 + 60 * y).repeat(w, 1), (60 + 40 * y).repeat(w, 1), (40 + 20 * y).repeat(w, 1)
    ]).astype(np.uint8)
    cx = int(w / 2 + (w / 3) * math.sin(t * 1.3))
    cy = int(h / 2 + (h / 4) * math.cos(t * 0.9))
    cv2.circle(img, (cx, cy), 40, COLORS["red"], -1)
    bx = int(w / 2 + (w / 3) * math.cos(t * 0.7))
    cv2.rectangle(img, (bx - 30, 60), (bx + 30, 120), COLORS["blue"], -1)
    cv2.rectangle(img, (0, h - 34), (w, h), (30, 30, 30), -1)
    cv2.putText(img, "DEMO MODE - no camera found", (12, h - 11),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1, cv2.LINE_AA)
    return img


# ----------------------------------------------------------------------
# Screen
# ----------------------------------------------------------------------
_last_show = [0.0]


def show(img, title="AI Vision"):
    """Show a picture on the IDE screen (or in a window outside the IDE)."""
    if img is None:
        raise ValueError("show() got nothing to display. Did load_image() find the file?")
    img = np.asarray(img)
    if img.dtype != np.uint8:
        img = np.clip(img, 0, 255).astype(np.uint8)
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    if not _IN_IDE:
        cv2.imshow(title, img)
        cv2.waitKey(1)
        return
    gap = time.time() - _last_show[0]
    if gap < 1 / 30:
        _sleep(1 / 30 - gap)
    _last_show[0] = time.time()
    h, w = img.shape[:2]
    if w * h > _MAX_PIXELS:
        raise ValueError(f"The picture is too big to show ({w}x{h}). Use resize() first.")
    _aiv5.show(cv2.cvtColor(img, cv2.COLOR_BGR2RGBA), w, h)
    _maybe_sync()


def take_photo(cam, filename=None, folder="my_photos"):
    """Take a picture from the camera and save it. Returns the file name."""
    os.makedirs(folder, exist_ok=True)
    frame = cam.read()
    if filename is None:
        filename = os.path.join(folder, "photo_" + _dt.datetime.now().strftime("%H%M%S") + ".jpg")
    cv2.imwrite(filename, frame, [cv2.IMWRITE_JPEG_QUALITY, 85])
    _files_changed()
    print("📸 Saved", filename, flush=True)
    return filename


# ----------------------------------------------------------------------
# Images
# ----------------------------------------------------------------------
def blank_image(width=640, height=480, bg="white"):
    """Make a new empty picture filled with one colour."""
    img = np.zeros((height, width, 3), np.uint8)
    img[:] = color(bg)
    return img


def load_image(path):
    """Open a picture file (jpg/png)."""
    img = cv2.imread(path)
    if img is None:
        raise FileNotFoundError(f"Could not open the picture '{path}'. Check the file name.")
    return img


def save_image(img, path):
    """Save a picture to a file."""
    folder = os.path.dirname(path)
    if folder:
        os.makedirs(folder, exist_ok=True)
    cv2.imwrite(path, img)
    _files_changed()
    print("💾 Saved", path, flush=True)


def resize(img, width, height=None):
    """Change picture size. Give only width to keep the shape."""
    if height is None:
        height = int(img.shape[0] * width / img.shape[1])
    return cv2.resize(img, (int(width), int(height)))


def flip(img, direction="horizontal"):
    """Flip a picture: 'horizontal' (mirror), 'vertical' or 'both'."""
    code = {"horizontal": 1, "vertical": 0, "both": -1}[direction]
    return cv2.flip(img, code)


def rotate(img, angle):
    """Turn a picture by an angle in degrees."""
    h, w = img.shape[:2]
    m = cv2.getRotationMatrix2D((w / 2, h / 2), angle, 1.0)
    return cv2.warpAffine(img, m, (w, h))


def to_gray(img):
    """Make a black-and-white (grayscale) picture."""
    if img.ndim == 2:
        return img
    return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)


def blur(img, amount=15):
    """Make a picture blurry. Bigger amount = more blur."""
    k = max(1, int(amount)) | 1
    return cv2.GaussianBlur(img, (k, k), 0)


def edges(img, low=80, high=160):
    """Find the outlines (edges) in a picture."""
    return cv2.Canny(to_gray(img), low, high)


def sketch(img):
    """Make a pencil-sketch version of a picture."""
    gray = to_gray(img)
    inv = 255 - gray
    blurred = cv2.GaussianBlur(inv, (21, 21), 0)
    return cv2.cvtColor(cv2.divide(gray, 255 - blurred, scale=256), cv2.COLOR_GRAY2BGR)


def cartoon(img):
    """Make a picture look like a cartoon."""
    smooth = cv2.bilateralFilter(img, 9, 75, 75)
    smooth = (smooth // 40) * 40 + 20
    gray = cv2.medianBlur(to_gray(img), 7)
    lines = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 9, 3)
    return cv2.bitwise_and(smooth.astype(np.uint8), smooth.astype(np.uint8), mask=lines)


def invert(img):
    """Swap light and dark (like a photo negative)."""
    return 255 - img


def crop(img, box):
    """Cut out part of a picture. box = (x, y, w, h) or a Face."""
    x, y, w, h = [int(v) for v in tuple(box)[:4]]
    H, W = img.shape[:2]
    x, y = max(0, x), max(0, y)
    return img[y:min(H, y + h), x:min(W, x + w)].copy()


def pixelate(img, box=None, blocks=10):
    """Turn a picture (or just one box of it) into big squares."""
    if box is None:
        h, w = img.shape[:2]
        small = cv2.resize(img, (blocks, max(1, int(blocks * h / w))), interpolation=cv2.INTER_LINEAR)
        return cv2.resize(small, (w, h), interpolation=cv2.INTER_NEAREST)
    x, y, w, h = [int(v) for v in tuple(box)[:4]]
    part = crop(img, box)
    if part.size:
        H, W = img.shape[:2]
        x, y = max(0, x), max(0, y)
        img[y:y + part.shape[0], x:x + part.shape[1]] = pixelate(part, None, blocks)
    return img


def brightness(img):
    """How bright is the picture? Returns a number from 0 (dark) to 100 (bright)."""
    return round(float(np.mean(to_gray(img))) / 255 * 100, 1)


def adjust_brightness(img, amount):
    """Make a picture brighter (+ amount) or darker (- amount)."""
    return cv2.convertScaleAbs(img, alpha=1, beta=amount)


def tint(img, c="red", amount=0.35):
    """Cover the whole picture with a see-through colour."""
    layer = np.zeros_like(img)
    layer[:] = color(c)
    return cv2.addWeighted(img, 1 - amount, layer, amount, 0)


# ----------------------------------------------------------------------
# Drawing
# ----------------------------------------------------------------------
_FONT = cv2.FONT_HERSHEY_SIMPLEX


def _ensure_bgr(img):
    if img.ndim == 2:
        return cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    return img


def draw_text(img, text, pos=(20, 40), c="white", size=1.0, thickness=2, background=None):
    """Write text on a picture. pos = (x, y) of the bottom-left of the text."""
    x, y = int(pos[0]), int(pos[1])
    text = str(text)
    if background is not None:
        (tw, th), base = cv2.getTextSize(text, _FONT, size, thickness)
        cv2.rectangle(img, (x - 6, y - th - 8), (x + tw + 6, y + base + 4), color(background), -1)
    cv2.putText(img, text, (x, y), _FONT, size, color(c), thickness, cv2.LINE_AA)
    return img


def draw_label(img, text, pos, c="green", size=0.7):
    """A small coloured tag with white text (used above boxes)."""
    x, y = int(pos[0]), int(pos[1])
    (tw, th), base = cv2.getTextSize(str(text), _FONT, size, 2)
    y = max(th + 10, y)
    cv2.rectangle(img, (x, y - th - 10), (x + tw + 12, y), color(c), -1)
    cv2.putText(img, str(text), (x + 6, y - 6), _FONT, size, (255, 255, 255), 2, cv2.LINE_AA)
    return img


def draw_box(img, box, c="green", label=None, thickness=3):
    """Draw a box (x, y, w, h) or a Face, with an optional label on top."""
    x, y, w, h = [int(v) for v in tuple(box)[:4]]
    cv2.rectangle(img, (x, y), (x + w, y + h), color(c), thickness)
    if label is not None:
        draw_label(img, label, (x - thickness // 2, y), c)
    return img


def draw_rect(img, x, y, w, h, c="blue", filled=False, thickness=3):
    """Draw a rectangle. filled=True paints it in."""
    cv2.rectangle(img, (int(x), int(y)), (int(x + w), int(y + h)), color(c), -1 if filled else thickness)
    return img


def draw_circle(img, x, y, radius, c="red", filled=False, thickness=3):
    """Draw a circle with centre (x, y)."""
    cv2.circle(img, (int(x), int(y)), int(radius), color(c), -1 if filled else thickness, cv2.LINE_AA)
    return img


def draw_line(img, x1, y1, x2, y2, c="black", thickness=3):
    """Draw a straight line from (x1, y1) to (x2, y2)."""
    cv2.line(img, (int(x1), int(y1)), (int(x2), int(y2)), color(c), thickness, cv2.LINE_AA)
    return img


def draw_banner(img, text, c="green", position="top", size=1.0):
    """A big coloured strip with a message, at the 'top' or 'bottom'."""
    h, w = img.shape[:2]
    bh = int(52 * size)
    y0 = 0 if position == "top" else h - bh
    overlay = img.copy()
    cv2.rectangle(overlay, (0, y0), (w, y0 + bh), color(c), -1)
    cv2.addWeighted(overlay, 0.85, img, 0.15, 0, img)
    (tw, th), _ = cv2.getTextSize(str(text), _FONT, size, 2)
    cv2.putText(img, str(text), ((w - tw) // 2, y0 + (bh + th) // 2), _FONT, size,
                (255, 255, 255), 2, cv2.LINE_AA)
    return img


def draw_counter(img, label, value, pos=(15, 15), c="navy"):
    """A neat score-board box, e.g. draw_counter(frame, 'People', 4)."""
    x, y = pos
    text = f"{label}: {value}"
    (tw, th), _ = cv2.getTextSize(text, _FONT, 0.8, 2)
    cv2.rectangle(img, (x, y), (x + tw + 24, y + th + 22), color(c), -1)
    cv2.rectangle(img, (x, y), (x + tw + 24, y + th + 22), (255, 255, 255), 2)
    cv2.putText(img, text, (x + 12, y + th + 11), _FONT, 0.8, (255, 255, 255), 2, cv2.LINE_AA)
    return img


def draw_progress(img, fraction, pos=(20, 20), width=300, c="green", label=None):
    """A progress bar. fraction goes from 0.0 to 1.0."""
    x, y = pos
    fraction = max(0.0, min(1.0, float(fraction)))
    cv2.rectangle(img, (x, y), (x + width, y + 24), (60, 60, 60), -1)
    cv2.rectangle(img, (x, y), (x + int(width * fraction), y + 24), color(c), -1)
    cv2.rectangle(img, (x, y), (x + width, y + 24), (255, 255, 255), 2)
    if label:
        cv2.putText(img, str(label), (x + 8, y + 18), _FONT, 0.55, (255, 255, 255), 1, cv2.LINE_AA)
    return img


def draw_emoji(img, emotion="Happy", center=(60, 60), size=50):
    """
    Draw a cartoon emoji face for an emotion:
    'Happy', 'Sad', 'Angry', 'Surprised' or 'Neutral'.
    """
    cx, cy = int(center[0]), int(center[1])
    r = int(size)
    e = str(emotion).capitalize()
    face_col = {"Angry": (60, 90, 240)}.get(e, (40, 210, 255))
    cv2.circle(img, (cx, cy), r, face_col, -1, cv2.LINE_AA)
    cv2.circle(img, (cx, cy), r, (30, 60, 120), max(2, r // 18), cv2.LINE_AA)
    ex, ey, er = int(r * 0.38), int(r * 0.25), max(2, int(r * 0.12))
    dark = (40, 40, 60)
    t = max(2, r // 12)
    if e == "Surprised":
        er = int(er * 1.4)
    for sx in (-1, 1):
        cv2.circle(img, (cx + sx * ex, cy - ey), er, dark, -1, cv2.LINE_AA)
        if e == "Angry":       # slanted eyebrows
            cv2.line(img, (cx + sx * int(r * 0.6), cy - int(r * 0.55)),
                     (cx + sx * int(r * 0.15), cy - int(r * 0.38)), dark, t, cv2.LINE_AA)
        if e == "Sad":         # worried eyebrows
            cv2.line(img, (cx + sx * int(r * 0.6), cy - int(r * 0.42)),
                     (cx + sx * int(r * 0.18), cy - int(r * 0.58)), dark, t, cv2.LINE_AA)
    my = cy + int(r * 0.35)
    if e == "Happy":
        cv2.ellipse(img, (cx, cy + int(r * 0.12)), (int(r * 0.5), int(r * 0.4)), 0, 15, 165, dark, t, cv2.LINE_AA)
    elif e == "Sad":
        cv2.ellipse(img, (cx, my + int(r * 0.2)), (int(r * 0.4), int(r * 0.25)), 0, 200, 340, dark, t, cv2.LINE_AA)
        cv2.circle(img, (cx - ex, cy - ey + int(r * 0.3)), max(2, r // 10), (230, 160, 60), -1, cv2.LINE_AA)
    elif e == "Surprised":
        cv2.ellipse(img, (cx, my), (int(r * 0.18), int(r * 0.24)), 0, 0, 360, dark, -1, cv2.LINE_AA)
    elif e == "Angry":
        cv2.ellipse(img, (cx, my + int(r * 0.12)), (int(r * 0.35), int(r * 0.15)), 0, 200, 340, dark, t, cv2.LINE_AA)
    else:  # Neutral
        cv2.line(img, (cx - int(r * 0.35), my), (cx + int(r * 0.35), my), dark, t, cv2.LINE_AA)
    return img


def draw_panel(img, lines, pos=(10, 10), c="navy", width=None, size=0.6):
    """A see-through info box with several lines of text (a list of strings)."""
    x, y = pos
    lines = [str(t) for t in lines]
    lh = int(32 * size / 0.6)
    if width is None:
        width = max([cv2.getTextSize(t, _FONT, size, 2)[0][0] for t in lines] + [60]) + 24
    hgt = lh * len(lines) + 14
    overlay = img.copy()
    cv2.rectangle(overlay, (x, y), (x + width, y + hgt), color(c), -1)
    cv2.addWeighted(overlay, 0.75, img, 0.25, 0, img)
    for i, t in enumerate(lines):
        cv2.putText(img, t, (x + 12, y + lh * (i + 1)), _FONT, size, (255, 255, 255),
                    2 if i == 0 else 1, cv2.LINE_AA)
    return img


def side_by_side(left, right, gap=8):
    """Put two pictures next to each other in one picture."""
    left, right = _ensure_bgr(left), _ensure_bgr(right)
    h = max(left.shape[0], right.shape[0])
    def pad(im):
        out = np.full((h, im.shape[1], 3), 255, np.uint8)
        out[:im.shape[0]] = im
        return out
    sep = np.full((h, gap, 3), 255, np.uint8)
    return np.hstack([pad(left), sep, pad(right)])


# ----------------------------------------------------------------------
# Face detection
# ----------------------------------------------------------------------
class Face:
    """
    One face found in a picture.
      face.x, face.y   -> top-left corner
      face.w, face.h   -> width and height
      face.center      -> (cx, cy)
      face.score       -> how sure the AI is (0 to 1)
    You can also write:  x, y, w, h = face
    """

    def __init__(self, x, y, w, h, score=1.0, landmarks=None):
        self.x, self.y, self.w, self.h = int(x), int(y), int(w), int(h)
        self.score = float(score)
        self.landmarks = landmarks   # eyes, nose, mouth corners (if known)

    def __iter__(self):
        return iter((self.x, self.y, self.w, self.h))

    def __getitem__(self, i):
        return (self.x, self.y, self.w, self.h)[i]

    def __len__(self):
        return 4

    @property
    def center(self):
        return (self.x + self.w // 2, self.y + self.h // 2)

    @property
    def area(self):
        return self.w * self.h

    def __repr__(self):
        return f"Face(x={self.x}, y={self.y}, w={self.w}, h={self.h})"


_cascades = {}


class _NoCascade:
    def detectMultiScale(self, *a, **k):
        return []


def _cascade(name):
    """Load a classic Haar cascade (downloaded from the lab the first time it is needed)."""
    if name not in _cascades:
        _cascades[name] = _NoCascade()
        path = os.path.join(_MODELS, name)
        if not os.path.exists(path) and _IN_IDE:
            try:
                data = _aiv5.fetch_bytes("models/" + name).to_bytes()
                os.makedirs(_MODELS, exist_ok=True)
                with open(path, "wb") as f:
                    f.write(data)
            except Exception:
                pass
        if os.path.exists(path) and hasattr(cv2, "CascadeClassifier"):
            c = cv2.CascadeClassifier(path)
            if not c.empty():
                _cascades[name] = c
    return _cascades[name]


def detect_faces(img, min_size=40, method="auto"):
    """
    Find all faces in a picture. Returns a list of Face objects.
    method = 'auto' (best available), 'ai' (face-finding neural network) or 'haar' (classic).
    """
    img = _ensure_bgr(img)
    h, w = img.shape[:2]
    faces = []
    if method in ("auto", "ai") and _IN_IDE:
        _send_image(img)
        for r in _call("faces", w=w, h=h) or []:
            x, y, fw, fh = r["x"], r["y"], r["w"], r["h"]
            if fw < min_size:
                continue
            x, y = max(0, x), max(0, y)
            faces.append(Face(x, y, min(fw, w - x), min(fh, h - y), r.get("score", 1.0), r.get("lm")))
    else:
        gray = cv2.equalizeHist(to_gray(img))
        found = _cascade("haarcascade_frontalface_default.xml").detectMultiScale(
            gray, 1.1, 6, minSize=(min_size, min_size))
        faces = [Face(*f) for f in found]
    faces.sort(key=lambda f: f.x)
    return faces


def classic_detectors_available():
    """True if OpenCV has the classic Haar cascade detectors (used for eyes and smiles)."""
    return not isinstance(_cascade("haarcascade_eye.xml"), _NoCascade)


def _eyes_from_landmarks(face):
    """Eye boxes from the 5 face points the face AI gives (eye, eye, nose, mouth, mouth)."""
    if face is None or not getattr(face, "landmarks", None):
        return []
    size = max(10, int(face.w * 0.24))
    eyes = [(int(px - size / 2), int(py - size / 2), size, size) for px, py in face.landmarks[:2]]
    return sorted(eyes)


def detect_eyes(img, face=None):
    """
    Find eyes. Give a face to search only inside that face.
    Returns a list of boxes (x, y, w, h).
    Uses the classic Haar eye detector (it does not find closed eyes);
    if your OpenCV has no Haar detectors, the eye points from the face AI are used.
    """
    cascade = _cascade("haarcascade_eye.xml")
    if isinstance(cascade, _NoCascade):
        if face is None:
            return [e for f in detect_faces(img) for e in _eyes_from_landmarks(f)]
        return _eyes_from_landmarks(face)
    gray = to_gray(img)
    ox = oy = 0
    min_eye = 12
    if face is not None:
        x, y, w, h = face
        x, y = max(0, x), max(0, y)
        gray = gray[y + h // 8:y + int(h * 0.6), x:x + w]      # eyes are in the upper part of a face
        ox, oy = x, y + h // 8
        min_eye = max(10, w // 9)
    if gray.size == 0:
        return []
    gray = cv2.equalizeHist(gray)                               # helps in dim rooms
    found = cascade.detectMultiScale(gray, 1.1, 5, minSize=(min_eye, min_eye))
    eyes = sorted(((int(ex + ox), int(ey + oy), int(ew), int(eh)) for (ex, ey, ew, eh) in found),
                  key=lambda e: -e[2])
    return sorted(eyes[:2] if face is not None else eyes[:20])


def detect_smile(img, face):
    """True if the face is smiling."""
    cascade = _cascade("haarcascade_smile.xml")
    if isinstance(cascade, _NoCascade):        # no Haar detectors: ask the emotion AI instead
        return _IN_IDE and detect_emotion(img, face) == "Happy"
    x, y, w, h = face
    roi = to_gray(img)[max(0, y) + h // 2:y + h, max(0, x):x + w]
    if roi.size == 0:
        return False
    roi = cv2.equalizeHist(roi)
    found = cascade.detectMultiScale(
        roi, 1.7, 20, minSize=(max(20, w // 4), max(10, h // 10)))
    return len(found) > 0


def face_position(img, face):
    """Is the face on the 'Left', in the 'Center' or on the 'Right' of the picture?"""
    cx = face.center[0] if isinstance(face, Face) else face[0] + face[2] // 2
    w = img.shape[1]
    if cx < w / 3:
        return "Left"
    if cx > 2 * w / 3:
        return "Right"
    return "Center"


# ----------------------------------------------------------------------
# Face recognition (who is it?)
# ----------------------------------------------------------------------
def capture_faces(name, count=20, folder="faces", cam=None):
    """
    Collect face photos of one person for training.
    Photos are saved in faces/<name>/. Look at the camera and turn
    your head a little left and right while it works.
    """
    own = cam is None
    cam = cam or Camera()
    person = os.path.join(folder, name)
    os.makedirs(person, exist_ok=True)
    start = len(glob.glob(os.path.join(person, "*.jpg")))
    saved, last = 0, 0
    print(f"🙂 Collecting {count} photos of {name}. Look at the camera!", flush=True)
    while saved < count and cam.is_open():
        frame = cam.read()
        faces = detect_faces(frame)
        if faces:
            face = max(faces, key=lambda f: f.area)
            if time.time() - last > 0.25:
                pad = int(face.w * 0.25)       # a little room around the face helps the AI find it again
                box = (face.x - pad, face.y - pad, face.w + 2 * pad, face.h + 2 * pad)
                photo = crop(frame, box)
                if photo.shape[1] > 200:       # small photos keep the face dataset light
                    photo = resize(photo, 200)
                cv2.imwrite(os.path.join(person, f"{start + saved + 1:03d}.jpg"), photo,
                            [cv2.IMWRITE_JPEG_QUALITY, 85])
                saved += 1
                last = time.time()
            draw_box(frame, face, "green", name)
        else:
            draw_banner(frame, "No face - look at the camera", "orange", "bottom", 0.8)
        draw_progress(frame, saved / count, (20, 20), 300, "green", f"Photos: {saved}/{count}")
        show(frame)
        if cam.demo and saved == 0 and cam._frames > 90:
            print("⚠️ Demo mode has no real faces. Connect a webcam to collect photos.", flush=True)
            break
    if own:
        cam.close()
    _files_changed()
    _maybe_sync(force=True)
    print(f"✅ Saved {saved} photos in {person}", flush=True)
    return saved


def list_people(folder="faces"):
    """Names of everyone who has photos in the faces folder."""
    if not os.path.isdir(folder):
        return []
    return sorted(d for d in os.listdir(folder) if os.path.isdir(os.path.join(folder, d)))


def _square(face, img, pad=0.0):
    """A square box around the face (so faces are not squashed)."""
    x, y, w, h = face
    side = max(w, h) * (1 + 2 * pad)
    cx, cy = x + w / 2, y + h / 2
    return crop(img, (cx - side / 2, cy - side / 2, side, side))


def _face_numbers(img):
    """Ask the face recognition network for the 128 numbers that describe the face in img."""
    if img is None or img.size == 0:
        return None
    w, h = _send_image(img)
    res = _call("descriptor", w=w, h=h)
    if not res:
        return None
    return np.array(res, np.float32)


class FaceRecognizer:
    """
    Learns faces from the folder faces/<name>/*.jpg and tells who is who.

        rec = FaceRecognizer()
        rec.train()
        name, confidence = rec.recognize(frame, face)

    Every face is turned into 128 numbers (a "face fingerprint") by a
    neural network. Faces of the same person get similar numbers.
    threshold (0-100) is how sure it must be before saying a name.
    """

    def __init__(self, folder="faces", threshold=55):
        self.folder = folder
        self.threshold = threshold
        self.names = []
        self._feats = []             # (face numbers, label)
        self.method = "face recognition neural network"

    def _feature(self, img, face):
        part = _square(face, img, 0.25) if face is not None else img
        return _face_numbers(part)

    def train(self):
        """Study all photos in the faces folder."""
        self.names, self._feats = [], []
        for name in list_people(self.folder):
            files = []
            for ext in ("*.jpg", "*.jpeg", "*.png"):
                files += glob.glob(os.path.join(self.folder, name, ext))
            if not files:
                continue
            i = len(self.names)
            self.names.append(name)
            used = 0
            for f in sorted(files):
                img = cv2.imread(f)
                if img is None:
                    continue
                feat = _face_numbers(img)          # the photos are already cut around the face
                if feat is not None:
                    self._feats.append((feat, i))
                    used += 1
            print(f"   learned {name}: {len(files)} photos", flush=True)
            if used == 0:
                print(f"   ⚠️ No clear face found in the photos of {name}.", flush=True)
        if not self.names:
            print("⚠️ No face photos found. Run the 'Collect Face Photos' experiment first.", flush=True)
            return False
        print(f"🧠 Training done with {self.method}! I know {len(self.names)} people: "
              f"{', '.join(self.names)}", flush=True)
        return True

    def recognize(self, img, face):
        """Returns (name, confidence 0-100). Name is 'Unknown' if not sure."""
        if not self.names or not self._feats:
            return "Unknown", 0
        q = self._feature(img, face)
        if q is None:
            return "Unknown", 0
        best = {}
        for feat, lb in self._feats:
            dist = float(np.linalg.norm(q - feat))
            best[lb] = min(best.get(lb, 9.0), dist)
        label = min(best, key=best.get)
        # distance 0.30 or less = certainly the same person, 0.75 or more = a different person
        conf = round(max(0.0, min(100.0, (0.75 - best[label]) / 0.45 * 100)))
        if conf < self.threshold:
            return "Unknown", conf
        return self.names[label], conf


# ----------------------------------------------------------------------
# Emotion detection
# ----------------------------------------------------------------------
EMOTIONS = ["Happy", "Sad", "Angry", "Surprised", "Neutral"]
# The emotion network gives 7 feelings; we group them into our 5.
_EMO_GROUPS = {"neutral": "Neutral", "happy": "Happy", "surprised": "Surprised", "sad": "Sad",
               "angry": "Angry", "disgusted": "Angry", "fearful": "Surprised"}

_MESSAGES = {
    "Happy": "You look happy today!",
    "Sad": "Cheer up! Everything will be OK.",
    "Angry": "Take a deep breath and relax.",
    "Surprised": "Wow! What a surprise!",
    "Neutral": "You look calm and focused.",
}
_EMO_COLORS = {"Happy": "green", "Sad": "blue", "Angry": "red", "Surprised": "orange", "Neutral": "gray"}


def detect_emotion(img, face, with_score=False):
    """
    What is this face feeling? Returns 'Happy', 'Sad', 'Angry', 'Surprised' or 'Neutral'.
    with_score=True also returns how sure the AI is (0-100).
    """
    x, y, w, h = face
    pad = int(0.08 * w)
    roi = crop(_ensure_bgr(img), (x - pad, y - pad, w + 2 * pad, h + 2 * pad))
    if roi.size == 0:
        return ("Neutral", 0) if with_score else "Neutral"
    rw, rh = _send_image(roi)
    probs = _call("emotion", w=rw, h=rh) or {}
    scores = {}
    for label, prob in probs.items():
        group = _EMO_GROUPS.get(label)
        if group:
            scores[group] = scores.get(group, 0) + float(prob)
    if not scores:
        return ("Neutral", 0) if with_score else "Neutral"
    emo = max(scores, key=scores.get)
    return (emo, round(scores[emo] * 100)) if with_score else emo


def emotion_message(emotion):
    """A friendly message for each emotion."""
    return _MESSAGES.get(str(emotion).capitalize(), "Hello!")


def emotion_color(emotion):
    """A colour name that matches each emotion."""
    return _EMO_COLORS.get(str(emotion).capitalize(), "white")


# ----------------------------------------------------------------------
# Mask detection
# ----------------------------------------------------------------------
def _skin_ratio(region):
    if region.size == 0:
        return 0.0
    ycc = cv2.cvtColor(region, cv2.COLOR_BGR2YCrCb)
    mask = cv2.inRange(ycc, (0, 135, 80), (255, 175, 130))
    return float(np.count_nonzero(mask)) / mask.size


def mask_score(img, face):
    """
    How much the nose and mouth area looks covered (0 = skin, 100 = covered).
    The rule: compare skin colour around the eyes with skin colour
    around the nose and mouth. A mask hides the skin below the eyes.
    """
    img = _ensure_bgr(img)
    x, y, w, h = face
    upper = crop(img, (x + w * 0.2, y + h * 0.18, w * 0.6, h * 0.22))   # forehead + eyes
    lower = crop(img, (x + w * 0.25, y + h * 0.58, w * 0.5, h * 0.34))  # nose + mouth
    up, low = _skin_ratio(upper), _skin_ratio(lower)
    if up < 0.08:            # we cannot see skin even near the eyes (dark light)
        up = max(up, 0.3)
    covered = 1.0 - min(1.0, low / max(up, 1e-3))
    return round(max(0.0, covered) * 100)


def detect_mask(img, face, sensitivity=55):
    """True if the face is wearing a mask over the nose and mouth."""
    return mask_score(img, face) >= sensitivity


# ----------------------------------------------------------------------
# Other vision tools
# ----------------------------------------------------------------------
class MotionDetector:
    """Spots movement by comparing each frame with the one before."""

    def __init__(self, sensitivity=25):
        self.sensitivity = sensitivity
        self._prev = None

    def detect(self, frame):
        """Returns (moved, amount_percent, boxes)."""
        g = cv2.GaussianBlur(to_gray(frame), (21, 21), 0)
        if self._prev is None:
            self._prev = g
            return False, 0.0, []
        diff = cv2.absdiff(self._prev, g)
        self._prev = g
        _, th = cv2.threshold(diff, self.sensitivity, 255, cv2.THRESH_BINARY)
        th = cv2.dilate(th, None, iterations=2)
        amount = round(np.count_nonzero(th) / th.size * 100, 1)
        cnts, _ = cv2.findContours(th, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        boxes = [cv2.boundingRect(c) for c in cnts if cv2.contourArea(c) > 800]
        return amount > 0.5, amount, boxes


_HSV_RANGES = {
    "red": [((0, 120, 70), (10, 255, 255)), ((170, 120, 70), (180, 255, 255))],
    "orange": [((10, 120, 80), (22, 255, 255))],
    "yellow": [((22, 100, 100), (35, 255, 255))],
    "green": [((36, 80, 60), (85, 255, 255))],
    "blue": [((95, 120, 60), (130, 255, 255))],
    "purple": [((130, 80, 60), (165, 255, 255))],
}


def find_color(frame, name="red", min_area=500):
    """Find objects of one colour. Returns a list of boxes (biggest first)."""
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    mask = None
    for lo, hi in _HSV_RANGES[name.lower()]:
        m = cv2.inRange(hsv, lo, hi)
        mask = m if mask is None else mask | m
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cnts = sorted([c for c in cnts if cv2.contourArea(c) > min_area], key=cv2.contourArea, reverse=True)
    return [cv2.boundingRect(c) for c in cnts]


# ----------------------------------------------------------------------
# Sound & speech (played by the browser in the IDE)
# ----------------------------------------------------------------------
_last_sound = {}


def _cool(key, seconds):
    t = time.time()
    if t - _last_sound.get(key, 0) < seconds:
        return False
    _last_sound[key] = t
    return True


def beep(cooldown=1.0):
    """Play a beep sound. cooldown stops it beeping too often."""
    if _cool("beep", cooldown):
        if _IN_IDE:
            _msg("BEEP")
        else:
            print("\a🔔 BEEP", flush=True)


def say(text, cooldown=4.0):
    """Speak a sentence out loud (uses the browser's voice)."""
    if _cool("say:" + str(text), cooldown):
        if _IN_IDE:
            _msg("SAY", text)
        print("🔊", text, flush=True)


# ----------------------------------------------------------------------
# Data logging & charts
# ----------------------------------------------------------------------
def log_csv(filename, values, header=None):
    """Add one row to a CSV file (a simple table that opens in Excel)."""
    new = not os.path.exists(filename)
    with open(filename, "a", newline="", encoding="utf-8") as f:
        wr = csv.writer(f)
        if new and header:
            wr.writerow(header)
        wr.writerow(values)
    _files_changed()


def read_csv(filename):
    """Read all rows from a CSV file as a list of lists (header skipped)."""
    if not os.path.exists(filename):
        return []
    with open(filename, newline="", encoding="utf-8") as f:
        rows = list(csv.reader(f))
    return rows[1:] if rows and rows[0] and rows[0][0] in ("Name", "Date", "Time") else rows


def mark_attendance(name, filename="attendance.csv"):
    """Write name + date + time once per day. Returns True if newly marked."""
    if name == "Unknown":
        return False
    d = today()
    for row in read_csv(filename):
        if len(row) >= 2 and row[0] == name and row[1] == d:
            return False
    log_csv(filename, [name, d, now_time()], header=["Name", "Date", "Time"])
    print(f"📝 Attendance: {name} at {now_time()}", flush=True)
    return True


_last_mood = [0.0]


def log_mood(emotion, filename="mood_log.csv", every=2.0):
    """Save the mood with the time (at most once every few seconds)."""
    if time.time() - _last_mood[0] < every:
        return False
    _last_mood[0] = time.time()
    log_csv(filename, [today(), now_time(), emotion], header=["Date", "Time", "Emotion"])
    return True


def count_values(items):
    """Count how many times each value appears. ['a','b','a'] -> {'a': 2, 'b': 1}"""
    out = {}
    for it in items:
        out[it] = out.get(it, 0) + 1
    return out


def bar_chart(data, title="Chart", width=640, height=420, colors=None):
    """Draw a bar chart picture from a dictionary like {'Happy': 5, 'Sad': 2}."""
    img = blank_image(width, height, (250, 248, 245))
    draw_text(img, title, (20, 38), (60, 40, 30), 0.9, 2)
    if not data:
        draw_text(img, "No data yet", (width // 2 - 80, height // 2), "gray", 0.8)
        return img
    labels, values = list(data.keys()), [float(v) for v in data.values()]
    top = max(values) or 1
    left, bottom, plot_h = 60, height - 60, height - 130
    slot = (width - left - 30) / len(labels)
    bw = int(slot * 0.6)
    cv2.line(img, (left, bottom), (width - 20, bottom), (90, 90, 90), 2)
    for i, (lab, v) in enumerate(zip(labels, values)):
        bx = int(left + i * slot + (slot - bw) / 2)
        bh = int(plot_h * v / top)
        c = color(colors[i % len(colors)]) if colors else color(_EMO_COLORS.get(str(lab), "blue"))
        cv2.rectangle(img, (bx, bottom - bh), (bx + bw, bottom), c, -1)
        val = str(int(v)) if v == int(v) else f"{v:.1f}"
        draw_text(img, val, (bx + bw // 2 - 10, bottom - bh - 8), (50, 50, 50), 0.6, 2)
        (tw, _), _ = cv2.getTextSize(str(lab), _FONT, 0.55, 1)
        draw_text(img, lab, (bx + bw // 2 - tw // 2, bottom + 25), (50, 50, 50), 0.55, 1)
    return img


def line_chart(values, title="Chart", labels=None, width=640, height=420, c="blue"):
    """Draw a line chart picture from a list of numbers."""
    img = blank_image(width, height, (250, 248, 245))
    draw_text(img, title, (20, 38), (60, 40, 30), 0.9, 2)
    if len(values) < 2:
        draw_text(img, "Need at least 2 values", (width // 2 - 140, height // 2), "gray", 0.8)
        return img
    left, bottom, plot_h = 60, height - 60, height - 130
    top = max(values) or 1
    step = (width - left - 40) / (len(values) - 1)
    pts = [(int(left + i * step), int(bottom - plot_h * v / top)) for i, v in enumerate(values)]
    cv2.line(img, (left, bottom), (width - 20, bottom), (90, 90, 90), 2)
    cv2.line(img, (left, bottom), (left, bottom - plot_h - 10), (90, 90, 90), 2)
    for i in range(len(pts) - 1):
        cv2.line(img, pts[i], pts[i + 1], color(c), 3, cv2.LINE_AA)
    for i, p in enumerate(pts):
        cv2.circle(img, p, 5, color(c), -1, cv2.LINE_AA)
        if labels and (len(labels) <= 12 or i % max(1, len(labels) // 8) == 0):
            draw_text(img, labels[i], (p[0] - 18, bottom + 25), (50, 50, 50), 0.45, 1)
    draw_text(img, str(int(top)), (12, bottom - plot_h + 5), (90, 90, 90), 0.5, 1)
    return img


# ======================================================================
# Inside the browser IDE (not for students - used by the IDE itself)
# ======================================================================
WORKSPACE = "/work"

_HINTS = {
    "NameError": "Python does not know this name. Check the spelling, or create the variable before you use it.",
    "SyntaxError": "Python cannot read this line. Look for a missing bracket ( ), quote \" or colon :",
    "IndentationError": "The spaces at the start of the line are wrong. Lines inside if/for/while/def need 4 spaces.",
    "TypeError": "You mixed up kinds of data, e.g. adding text and a number. Use str() or int() to convert.",
    "ValueError": "The value is the wrong kind. For example int('hello') cannot become a number.",
    "IndexError": "You asked for an item number that is not in the list. Lists start at 0!",
    "KeyError": "That key is not in the dictionary. Check the spelling.",
    "PermissionError": "The computer would not let Python use that file.",
    "ZeroDivisionError": "You cannot divide by zero.",
    "FileNotFoundError": "The file was not found. Check the file name and folder.",
    "AttributeError": "This thing does not have that function or property. Check the spelling after the dot.",
    "ModuleNotFoundError": "This module is not available in the browser IDE. The IDE has Python's own modules, numpy, cv2 and aivision.",
    "ImportError": "Something could not be imported. Check the name after 'import'.",
    "AIVisionError": "The AI Vision tools had a problem. Read the message above.",
}


def _run_program(code, filename="main.py"):
    """Run a student's program and explain errors in friendly words. Returns 'ok', 'error' or 'stopped'."""
    import traceback
    os.makedirs(WORKSPACE, exist_ok=True)
    os.chdir(WORKSPACE)
    _last_sound.clear()
    _last_show[0] = 0.0
    _last_mood[0] = 0.0
    glb = {"__name__": "__main__", "__file__": filename}
    result = "ok"
    try:
        exec(compile(code, filename, "exec"), glb)
    except SystemExit:
        pass
    except KeyboardInterrupt:
        print("\n⏹ Program stopped by you.", flush=True)
        result = "stopped"
    except BaseException as e:   # noqa: BLE001 - every error gets a friendly message
        name = type(e).__name__
        line = getattr(e, "lineno", None) if isinstance(e, SyntaxError) else None
        if line is None:
            for fr in reversed(traceback.extract_tb(e.__traceback__)):
                if fr.filename == filename:
                    line = fr.lineno
                    break
        msg = str(e) if not isinstance(e, SyntaxError) else e.msg
        where = f" on line {line}" if line else ""
        print(f"\n❌ {name}{where}: {msg}", file=sys.stderr, flush=True)
        print(f"💡 Hint: {_HINTS.get(name, 'Read the error message carefully and check that line.')}",
              file=sys.stderr, flush=True)
        if line:
            _msg("ERRLINE", line)
        result = "error"
    finally:
        try:
            os.chdir(WORKSPACE)
        except OSError:
            pass
        _fs["dirty"] = False
    return result


_REF_GROUPS = [
    ("Camera & Screen", ["Camera", "show", "take_photo", "wait", "FPSCounter", "now_time", "today", "now"]),
    ("Images", ["blank_image", "load_image", "save_image", "resize", "flip", "rotate", "to_gray", "blur",
                "edges", "sketch", "cartoon", "invert", "crop", "pixelate", "brightness", "adjust_brightness", "tint"]),
    ("Drawing", ["draw_box", "draw_text", "draw_label", "draw_rect", "draw_circle", "draw_line", "draw_banner",
                 "draw_counter", "draw_progress", "draw_panel", "draw_emoji", "side_by_side", "color"]),
    ("Face AI", ["detect_faces", "Face", "detect_eyes", "detect_smile", "face_position", "capture_faces",
                 "FaceRecognizer", "list_people"]),
    ("Emotion & Mask AI", ["detect_emotion", "emotion_message", "emotion_color", "detect_mask", "mask_score"]),
    ("More Vision", ["MotionDetector", "find_color"]),
    ("Sound", ["beep", "say"]),
    ("Data & Charts", ["log_csv", "read_csv", "mark_attendance", "log_mood", "count_values", "bar_chart", "line_chart"]),
]


def _reference():
    """The Function Library shown in the IDE, as JSON text."""
    import inspect
    mod = sys.modules[__name__]
    out = []
    for group, names in _REF_GROUPS:
        items = []
        for n in names:
            obj = getattr(mod, n)
            try:
                sig = str(inspect.signature(obj))
            except (TypeError, ValueError):
                sig = "()"
            items.append({"name": n, "signature": n + sig, "doc": inspect.getdoc(obj) or "",
                          "kind": "class" if inspect.isclass(obj) else "function"})
        out.append({"group": group, "items": items})
    return _json.dumps({"groups": out, "colors": sorted(COLORS)})


def _make_samples(folder=os.path.join(WORKSPACE, "samples")):
    """Creates the sample pictures used in Level 2 experiments."""
    os.makedirs(folder, exist_ok=True)
    land = os.path.join(folder, "landscape.png")
    if not os.path.exists(land):
        img = np.zeros((420, 640, 3), np.uint8)
        for y in range(260):
            img[y] = (235 - y // 3, 200 - y // 5, 140 - y // 6)
        cv2.circle(img, (520, 80), 45, (0, 215, 255), -1, cv2.LINE_AA)
        cv2.fillPoly(img, [np.array([[0, 300], [160, 120], [320, 300]])], (110, 120, 100))
        cv2.fillPoly(img, [np.array([[200, 300], [380, 90], [560, 300]])], (90, 100, 85))
        cv2.fillPoly(img, [np.array([[340, 145], [380, 90], [420, 145]])], (250, 250, 250))
        img[260:] = (60, 170, 70)
        cv2.rectangle(img, (90, 250), (210, 340), (80, 140, 230), -1)
        cv2.fillPoly(img, [np.array([[80, 250], [150, 195], [220, 250]])], (40, 40, 180))
        cv2.rectangle(img, (135, 290), (165, 340), (40, 70, 120), -1)
        cv2.rectangle(img, (480, 250), (500, 340), (30, 70, 110), -1)
        cv2.circle(img, (490, 230), 45, (40, 140, 40), -1, cv2.LINE_AA)
        for x, y in [(470, 220), (505, 240), (490, 205)]:
            cv2.circle(img, (x, y), 7, (40, 40, 220), -1, cv2.LINE_AA)
        cv2.imwrite(land, img)
    shapes = os.path.join(folder, "shapes.png")
    if not os.path.exists(shapes):
        img = np.full((400, 600, 3), 255, np.uint8)
        cv2.circle(img, (110, 110), 70, (40, 40, 230), -1, cv2.LINE_AA)
        cv2.rectangle(img, (230, 40), (370, 180), (60, 190, 60), -1)
        cv2.fillPoly(img, [np.array([[480, 40], [560, 180], [400, 180]])], (230, 120, 30), cv2.LINE_AA)
        cv2.ellipse(img, (140, 300), (100, 55), 0, 0, 360, (0, 215, 255), -1, cv2.LINE_AA)
        star = [(300 + int(r * np.cos(a)), 300 + int(r * np.sin(a)))
                for i, a in enumerate(np.linspace(-np.pi / 2, 1.5 * np.pi, 11)[:-1])
                for r in [80 if i % 2 == 0 else 35]]
        cv2.fillPoly(img, [np.array(star)], (200, 60, 150), cv2.LINE_AA)
        cv2.rectangle(img, (430, 240), (560, 360), (0, 140, 255), -1)
        cv2.imwrite(shapes, img)
