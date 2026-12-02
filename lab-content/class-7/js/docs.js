/* AI Vision Pro – library reference shown in the Help tab (and used for autocomplete) */
(function () {
  const groups = [
    { title: '🐍 Start here', items: [
      ['from aivision import *', 'Put this at the top of every AI program. It gives you all the tools below.'],
      ['print("Hello")', 'Write text in the Output tab.'],
      ['ask("Your name?")', 'Ask a question in a pop-up box. Gives back the typed text.', 'name = ask("What is your name?")'],
      ['ask_number("How old are you?")', 'Like ask(), but gives back a number.'],
      ['wait(1)', 'Pause for 1 second. Your drawings are shown first.'],
      ['show("Well done!", "green")', 'Show a big message on the stage. Colours: green, red, blue, orange, purple, pink…'],
      ['hide_message()', 'Remove the big message.'],
    ]},
    { title: '📷 Camera & photos', items: [
      ['camera.start()', 'Switch on the webcam. (Finding things also switches it on for you.)'],
      ['camera.snap()', 'Take a photo now. Gives back a Photo.', 'photo = camera.snap()'],
      ['camera.stop()  /  camera.show()', 'Switch the camera off / show the live camera again.'],
      ['upload_photo()', 'Let the user choose a photo file from the computer.'],
      ['photo.show()', 'Show a photo on the stage.'],
      ['photo.save("name")', 'Download the photo as a .png file.'],
      ['photo.gray()  .invert()  .mirror()  .flip()', 'Photo tricks – each gives back a NEW photo.', 'camera.snap().gray().show()'],
      ['photo.blur(5)  .bright(40)  .contrast(40)', 'More tricks with a strength number.'],
      ['photo.sepia()  .edges()  .pixelate(12)  .cartoon()', 'Fun filters. edges() shows how AI finds outlines.'],
      ['photo.only_color("red")', 'Keep one colour (red / green / blue / yellow), the rest turns gray.'],
      ['photo.crop(x, y, w, h)  /  photo.crop_thing(face)', 'Cut out part of a photo.'],
      ['photo.pixels(16)', 'The photo as a small grid of (red, green, blue) numbers – what a computer really "sees".'],
      ['photo.color_at(x, y)', 'The (red, green, blue) colour at a spot.'],
      ['make_card(title, name, number, photo, color)', 'Make a pretend ID card / hall ticket / voter card.', 'card = make_card("HALL TICKET", "Ravi", "1001", photo)'],
    ]},
    { title: '🙂 Faces', items: [
      ['find_faces()', 'Find faces quickly. Gives a list of Face boxes.', 'faces = find_faces()'],
      ['read_faces()', 'Find faces AND guess name, age, gender and emotion (a bit slower).'],
      ['face.x  face.y  face.w  face.h', 'Where the face box is on the stage.'],
      ['face.center  face.center_x  face.center_y  face.area', 'The middle of the box, and its size.'],
      ['face.name  face.match', 'Who it is (after teaching) and how sure (0-100). "Unknown" if not known.'],
      ['face.age  face.age_group  face.gender  face.emotion', 'AI guesses (from read_faces). Guesses can be wrong!'],
      ['face.emotions', 'All emotion scores, like {"happy": 90, "sad": 2, …}'],
      ['face.smiling()  face.eyes_closed()  face.eye_openness()', 'Little helpers for smiles and blinks.'],
      ['teach_face("Ravi", 5)', 'Teach the AI a face with 5 camera photos.'],
      ['teach_face_photo("Ravi", photo)', 'Teach a face from a photo.'],
      ['known_faces()  /  forget_faces("Ravi")', 'Who the AI knows / forget someone (no name = forget all).'],
      ['compare_faces(photo1, photo2)', 'How alike two faces are, 0-100. 50 or more = same person. -1 = no face.'],
      ['same_person(photo1, photo2)', 'True or False.'],
    ]},
    { title: '✋ Hands & 🤸 Body', items: [
      ['find_hands()', 'Find hands. Each hand has 21 points.', 'hands = find_hands()'],
      ['hand.gesture', 'Thumb_Up, Thumb_Down, Victory, Open_Palm, Closed_Fist, Pointing_Up, ILoveYou or None'],
      ['hand.count_fingers()  hand.fingers_up()', 'How many / which fingers are up.'],
      ['hand.tip("index")', 'Where a fingertip is: thumb, index, middle, ring, pinky.'],
      ['hand.is_pinching()  hand.side', 'Thumb touching index finger? Left or Right hand.'],
      ['find_bodies()', 'Find people\'s bodies (pose).'],
      ['body.nose  body.left_wrist  body.right_knee …', '33 body points. Each is a Point with .x and .y'],
      ['body.can_see("left_wrist")', 'Is that body part visible?'],
      ['angle(a, b, c)', 'The angle at b in degrees – great for elbows and knees.', 'angle(body.left_hip, body.left_knee, body.left_ankle)'],
      ['distance(a, b)', 'How far apart two points (or two things) are.'],
    ]},
    { title: '📦 Objects & Teachable AI', items: [
      ['find_objects()', 'Find 80 kinds of everyday things: person, cup, bottle, book, cell phone, chair, apple…'],
      ['obj.name  obj.score', 'What it is and how sure the AI is (0-100).'],
      ['what_is_this()', 'Name what is in the picture (1000 kinds). Gives a Guess with .name and .score'],
      ['teach_object("pen", 15)', 'Teach the AI YOUR own thing with 15 camera photos.'],
      ['guess_object()', 'Which taught thing does the camera see? Gives a Guess.'],
      ['taught_objects()  /  forget_objects()', 'What was taught / start again.'],
      ['biggest(things)', 'The biggest (closest) thing in a list, or None.'],
    ]},
    { title: '🗣️ Voice, sound & text', items: [
      ['say("Hello")', 'Speak out loud. Add lang="te-IN" for Telugu or "hi-IN" for Hindi (if the computer has that voice).'],
      ['listen()', 'Listen to the microphone and give back the words in small letters. (Chrome / Edge)'],
      ['beep(880, 0.2)  play_note("C")', 'Make sounds.'],
      ['read_text(photo)', 'Read printed words and numbers in a picture (OCR).'],
      ['find_numbers(text)', 'All numbers inside text, like ["1001"].'],
      ['read_qr()', 'Read a QR code from the camera (or a photo).'],
    ]},
    { title: '🎨 Drawing on the stage (640 × 480)', items: [
      ['draw_box(face, "label", "lime")', 'Box around something the AI found.'],
      ['draw_rect(x, y, w, h, "red", fill=False)', 'A rectangle anywhere.'],
      ['draw_text("Hi", x, y, "white", 28)', 'Text on the stage.'],
      ['draw_circle(x, y, 20, "red")  draw_line(x1, y1, x2, y2)', 'Circles and lines.'],
      ['draw_emoji("😎", x, y, 80)', 'An emoji with its middle at (x, y).'],
      ['draw_hand(hand)  draw_body(body)  draw_face_points(face)', 'Draw the AI\'s points and bones.'],
      ['draw_meter(value, 100, "label")', 'A progress bar.'],
      ['bar_chart({"Boys": 5, "Girls": 7}, "Title")', 'Draw a bar chart.'],
      ['paint(x, y, "yellow", 8)  clear_paint()', 'Paint that stays (air drawing).'],
      ['draw_photo(photo, x, y, w, h)', 'A small photo on the stage.'],
      ['frame()', 'Show drawings now (use in loops that do not look for anything).'],
    ]},
    { title: '🔘 Buttons & keys', items: [
      ['buttons("Start", "Stop")', 'Put clickable buttons under the stage.'],
      ['pressed()', 'Which button was clicked? (or None) – use inside loops.'],
      ['wait_click("Yes", "No")', 'Show buttons and WAIT for a click. Gives back the label.'],
      ['countdown(3)', 'Big 3-2-1 on the stage.'],
      ['last_key()  last_click()', 'Last key pressed on the stage / last click position.'],
    ]},
    { title: '📊 Data & time', items: [
      ['sheet = Sheet("Attendance")', 'A table shown in the 📊 Table tab. Saved in the browser.'],
      ['sheet.add(Name="Ravi", Status="Present")', 'Add a row. Date and Time are added for you.'],
      ['sheet.has("Ravi", today_only=True)', 'Is this already in the table (today)?'],
      ['sheet.rows  sheet.count()  sheet.column("Name")', 'Read the table.'],
      ['sheet.download()  sheet.show()  sheet.clear()', 'Download for Excel, open the Table tab, empty it.'],
      ['record("Ravi")', 'Quick attendance into the "Attendance" sheet.'],
      ['tally(list)  percent(part, whole)', 'Count things / make percentages.'],
      ['now()  today()  timer()', 'Time, date, seconds since start.'],
      ['random_number(1, 6)  random_choice(list)', 'Random picks for games.'],
    ]},
  ];
  const intro = `<b>🤖 What is AI?</b> Artificial Intelligence is a computer program that <b>learns from examples</b> instead of following only fixed rules.
    A face-finder AI looked at thousands of face photos, so now it can find faces it has never seen.
    <br><b>👁️ How does a computer see?</b> A picture is a grid of tiny dots called <b>pixels</b>. Each pixel is 3 numbers: Red, Green, Blue (0-255).
    AI finds patterns in those numbers. <br><b>⚠️ AI can be wrong!</b> Light, glasses, angles and too few training examples confuse it.
    Always check its guesses – a human is the boss. <br><b>🔒 Privacy:</b> In AI Vision Pro the camera pictures never leave this computer.`;
  const words = new Set(['camera', 'start', 'snap', 'stop', 'show']);
  groups.forEach((g) => g.items.forEach((it) => (it[0].match(/[A-Za-z_]\w+/g) || []).forEach((w) => words.add(w))));
  window.AIV_DOCS = { groups, intro, words: Array.from(words) };
})();
