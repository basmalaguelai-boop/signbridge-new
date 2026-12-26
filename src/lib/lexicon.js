// The sign lexicon: the everyday words Nour can sign as whole signs.
//
// Every entry is an authored approximation of a real sign's handshape and
// movement — the same honest compromise as the 13 starter signs. Words that are
// not here are fingerspelled letter by letter with the full alphabet, so the
// app can sign any word of the language, not a closed list.
//
// One entry per line, four fields:
//   LABEL  right-handshape[@tilt]  left-handshape|same|-  motion
// Shapes and motions are shared, which keeps the vocabulary readable and makes
// adding a word a one-line change.

const SHAPES = {
  flat: { curl: [0, 0, 0, 0, 0], spread: -4 },
  open: { curl: [0, 0, 0, 0, 0], spread: 14 },
  five: { curl: [0, 0, 0, 0, 0], spread: 20 },
  fist: { curl: [0.9, 1, 1, 1, 1] },
  point: { curl: [0.6, 0.05, 1, 1, 1] },
  pointUp: { curl: [0.25, 0.05, 1, 1, 1] },
  two: { curl: [0.9, 0.05, 0.05, 1, 1] },
  v: { curl: [0.9, 0.05, 0.05, 1, 1], spread: 14 },
  three: { curl: [0.9, 0.05, 0.05, 0.05, 1], spread: 12 },
  four: { curl: [0.85, 0.02, 0.02, 0.02, 0.02], spread: 6 },
  pinch: { curl: [0.75, 0.9, 0, 0, 0], spread: 6 },
  pinchTight: { curl: [0.88, 0.95, 0.92, 0.92, 0.92] },
  cup: { curl: [0.45, 0.45, 0.45, 0.45, 0.45], spread: 6 },
  claw: { curl: [0.25, 0.5, 0.5, 0.5, 0.5], spread: 10 },
  bent: { curl: [0.3, 0.78, 0.78, 0.78, 0.78] },
  thumb: { curl: [0.02, 1, 1, 1, 1] },
  horns: { curl: [0.02, 1, 1, 1, 0] },
  lshape: { curl: [0.05, 0.02, 1, 1, 1] },
  relaxed: { curl: [0.35, 0.35, 0.35, 0.35, 0.35], spread: 6 },
  indexCurl: { curl: [0.6, 0.62, 1, 1, 1] },
};

const MOTIONS = {
  still: [[0, 0, 0, 1], [0, -2, 0, 1], [0, 0, 0, 1]],
  nod: [[0, -6, 0, 1], [0, 10, 0, 1], [0, -4, 0, 1], [0, 10, 0, 1], [0, -3, 0, 1]],
  shake: [[0, 0, 0, 1], [7, -5, -5, 1], [-3, 2, 5, 1], [7, -5, -5, 1], [0, 0, 0, 1]],
  wave: [[-4, 0, -6, 1], [-16, -4, 16, 1], [-4, -2, -6, 1], [-16, -4, 16, 1], [-4, 0, -6, 1]],
  waveOut: [[0, 0, 0, 1], [-12, -6, 12, 1], [0, -2, 0, 1], [-12, -6, -12, 1], [0, 0, 0, 1]],
  toward: [[-10, 6, 0, 1], [-6, 4, 0, 1], [-2, 2, 0, 1], [2, 0, 0, 1], [4, 0, 0, 1]],
  forward: [[0, 6, 0, 1], [0, 2, 0, 1.02], [0, -2, 0, 1.05], [0, -6, 0, 1.08], [0, -8, 0, 1.1]],
  back: [[0, -8, 0, 1.1], [0, -6, 0, 1.08], [0, -2, 0, 1.05], [0, 2, 0, 1.02], [0, 6, 0, 1]],
  up: [[0, 12, 0, 1], [0, 5, 0, 1], [0, -2, 0, 1], [0, -8, 0, 1], [0, -12, 0, 1]],
  down: [[0, -12, 0, 1], [0, -8, 0, 1], [0, -2, 0, 1], [0, 5, 0, 1], [0, 12, 0, 1]],
  circle: [[0, -6, 0, 1], [7, -2, 4, 1], [4, 7, 0, 1], [-5, 7, -4, 1], [-8, -2, 0, 1]],
  arcUp: [[0, 4, 0, 1], [-2, -2, -4, 1], [-12, -10, -8, 1], [-18, -15, -10, 1], [-20, -18, -10, 1]],
  openOut: [[0, 0, 0, 1], [0, -2, 0, 1.04], [0, -3, 0, 1.1], [0, -3, 0, 1.16], [0, -2, 0, 1.2]],
  closeIn: [[0, -2, 0, 1.2], [0, -3, 0, 1.16], [0, -3, 0, 1.1], [0, -2, 0, 1.04], [0, 0, 0, 1]],
  rub: [[-8, 0, 0, 1], [-3, 0, 0, 1], [3, 0, 0, 1], [8, 0, 0, 1], [10, 0, 0, 1]],
  tap: [[0, -9, 0, 1], [0, 0, 0, 1], [0, -9, 0, 1], [0, 0, 0, 1], [0, -3, 0, 1]],
  doubleTap: [[0, -9, 0, 1], [0, 1, 0, 1], [0, -9, 0, 1], [0, 1, 0, 1], [0, 0, 0, 1]],
  sweep: [[-14, -4, -8, 1], [-6, -2, -3, 1], [2, 0, 3, 1], [10, 2, 8, 1], [14, 4, 10, 1]],
  chin: [[-6, -11, 0, 1], [-4, -7, 0, 1], [0, -3, 0, 1], [2, 0, 0, 1], [4, 3, 0, 1]],
  forehead: [[-4, -13, 0, 1], [0, -9, 0, 1], [4, -4, 0, 1], [6, 0, 0, 1], [8, 4, 0, 1]],
  chest: [[-12, 8, 0, 1], [-8, 6, 0, 1], [-4, 3, 0, 1], [-1, 1, 0, 1], [0, 0, 0, 1]],
  push: [[0, 5, 0, 1], [0, 0, 0, 1.03], [0, -6, 0, 1.07], [0, -10, 0, 1.1], [0, -13, 0, 1.12]],
  pull: [[0, -13, 0, 1.12], [0, -10, 0, 1.1], [0, -6, 0, 1.07], [0, 0, 0, 1.03], [0, 5, 0, 1]],
  twist: [[0, 0, -10, 1], [0, 0, 0, 1], [0, 0, 10, 1], [0, 0, 0, 1], [0, 0, -10, 1]],
  alternate: [[-6, -4, 0, 1], [6, -4, 0, 1], [-6, -4, 0, 1], [6, -4, 0, 1], [0, -2, 0, 1]],
  bounce: [[0, 6, 0, 1], [0, -2, 0, 1], [0, 6, 0, 1], [0, -2, 0, 1], [0, 0, 0, 1]],
  spreadOpen: [[0, 0, 0, 1], [0, -2, 0, 1.05], [0, -4, 0, 1.12], [0, -4, 0, 1.18], [0, -3, 0, 1.12]],
  shrug: [[0, 0, 0, 1], [0, -6, 0, 1.1], [0, -9, 0, 1.14], [0, -6, 0, 1.1], [0, 0, 0, 1]],
  slide: [[0, 0, 0, 1], [6, -2, 0, 1], [10, -4, 0, 1], [12, -6, 0, 1], [12, -9, 0, 1]],
  away: [[0, 0, 0, 1], [-6, -2, 0, 1], [-10, -4, 0, 1], [-12, -6, 0, 1], [-12, -9, 0, 1]],
  knock: [[0, -4, 0, 1], [0, 2, 0, 1], [0, -4, 0, 1], [0, 2, 0, 1], [0, -2, 0, 1]],
};

const LINES = `
HELLO open - wave
HI open - wave
GOODBYE open - waveOut
BYE open - waveOut
WELCOME open open toward
THANK flat - chin
THANKS flat - chin
PLEASE flat flat circle
SORRY fist - chest
EXCUSE fist fist rub
CONGRATS open open shake
CHEERS cup cup knock
GOODLUCK fist fist knock
WHO point - chin
WHAT five flat shake
WHERE pointUp pointUp shake
WHEN point point circle
WHY point - forehead
HOW bent bent twist
WHICH point point sweep
WHYNOT relaxed relaxed shrug
HOWMUCH pinch pinch rub
HOWMANY five five twist
YES fist - nod
NO two - shake
OK pinch - still
MAYBE flat flat alternate
SURE fist fist tap
NEVER flat flat away
ALWAYS point - circle
WAIT open open still
STOP flat - forward
GO point point away
AGAIN flat flat circle
MORE cup cup tap
LESS flat flat down
FINISH flat flat spreadOpen
NOT point - shake
ME point - chest
YOU point - toward
HE point - away
SHE point - away
WE point point circle
THEY point point sweep
MY flat - chest
YOUR flat - toward
MINE flat - chest
OUR flat flat circle
FAMILY five five circle
MOTHER five five tap
FATHER five five tap
SISTER lshape lshape rub
BROTHER lshape lshape rub
FRIEND point point tap
CHILD flat - down
BABY cup cup bounce
MAN flat - chin
WOMAN flat - chin
TEACHER open open away
DOCTOR point point tap
STUDENT flat - forehead
PERSON point - down
NAME two two tap
WANT claw claw toward
NEED bent bent down
LIKE open - chest
LOVE fist fist chest
HATE claw claw away
KNOW flat - forehead
UNDERSTAND point - forehead
THINK point - forehead
SEE v v forward
LOOK v v forward
HEAR point point toward
LISTEN point point toward
SPEAK point point forward
TALK point point alternate
SAY point point forward
TELL point point forward
ASK open open forward
ANSWER point point forward
HELP fist open up
WORK fist fist knock
STUDY flat flat tap
LEARN flat - forehead
TEACH open open away
PLAY horns horns shake
EAT claw claw toward
DRINK cup cup toward
SLEEP flat flat down
WAKE bent bent openOut
COME point point toward
LEAVE flat flat away
ARRIVE flat flat forward
GIVE flat flat forward
TAKE claw claw toward
BUY flat flat toward
SELL flat flat forward
PAY flat flat tap
OPEN flat flat spreadOpen
CLOSE flat flat closeIn
WRITE pinch pinch slide
READ v v forward
DRIVE fist fist circle
WALK two two alternate
RUN two two alternate
SIT two two down
STAND two two up
MEET two two forward
CALL horns horns toward
SEND flat flat away
TRY fist fist circle
CAN fist fist nod
CANNOT fist fist shake
MUST fist fist down
TODAY flat flat down
TOMORROW thumb thumb forward
YESTERDAY thumb thumb back
NOW flat flat tap
LATER point point slide
SOON flat flat forward
MORNING flat - arcUp
EVENING flat - down
NIGHT bent bent down
DAY point point circle
WEEK flat flat slide
MONTH point point slide
YEAR fist fist circle
HOUR point point circle
MINUTE point point tap
BEFORE flat flat back
AFTER flat flat forward
HOME flat flat tap
HOUSE flat flat tap
SCHOOL flat flat tap
OFFICE flat flat tap
HOSPITAL point point tap
STORE flat flat tap
CITY flat flat circle
COUNTRY flat flat circle
ROAD flat flat forward
CAR fist fist twist
TRAIN two two slide
BUS two two slide
PLANE open open arcUp
PHONE horns horns toward
COMPUTER claw claw tap
WATER three three chin
FOOD pinch pinch toward
BREAD flat flat slide
MILK fist fist twist
COFFEE fist fist circle
TEA pinch cup down
APPLE indexCurl indexCurl twist
RICE claw claw down
MEAT claw claw twist
FRUIT claw claw twist
SUGAR pinch pinch twist
SALT pinch pinch down
GOOD flat - chest
BAD flat - chin
BIG five five spreadOpen
SMALL pinch pinch closeIn
HOT claw claw away
COLD fist fist shake
HAPPY flat flat bounce
SAD flat flat down
TIRED claw claw down
SICK point - forehead
HUNGRY claw claw toward
THIRSTY cup cup toward
EASY pinch pinch forward
HARD fist fist knock
FAST lshape lshape forward
SLOW flat flat down
NEW flat flat spreadOpen
OLD fist fist down
BEAUTIFUL five five circle
UGLY claw claw away
DANGEROUS fist fist shake
IMPORTANT point point up
SAME two two tap
DIFFERENT two two alternate
RIGHT point point forward
WRONG point point chin
RED point point chin
BLUE point point twist
GREEN point point twist
YELLOW point point twist
BLACK point point forehead
WHITE flat flat slide
PURPLE point point twist
ORANGE pinch pinch twist
HEAD flat flat tap
HAND flat flat forward
EYE point point tap
EAR pinch pinch tap
MOUTH point point tap
HEART flat - chest
PAIN point point toward
MEDICINE claw claw down
MONEY flat flat tap
TIME point point tap
WEATHER five five twist
RAIN claw claw down
SUN open open arcUp
DEAF point point toward
HEARING open open forward
SIGN two two circle
LANGUAGE five five circle
INTERPRETER open open alternate
AND flat flat toward
OR flat flat alternate
BUT v v still
IS flat - still
ARE flat flat still
AM flat - chest
THIS point - down
THAT point - away
OF flat - still
TO point - away
IN cup - down
ON flat flat down
WITH two two toward
VERY five five forward
ALSO two two slide
BECAUSE point - forehead
IF two two still
DONT point - shake
ZERO pinch pinch still
ONE point point up
TWO v v still
THREE three three still
FOUR four four still
FIVE five five still
SIX pinch pinch tap
SEVEN pinch pinch tap
EIGHT pinch pinch tap
NINE pinch pinch tap
TEN fist fist twist
`;

function shapeOf(spec) {
  const [name, tilt] = String(spec).split("@");
  const base = SHAPES[name] || SHAPES.relaxed;
  return tilt ? { ...base, tilt: Number(tilt) } : { ...base };
}

export const EXTRA_SIGNS = LINES.trim()
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => {
    const [label, rightSpec, leftSpec, motion] = line.split(/\s+/);
    const sign = { label, right: shapeOf(rightSpec), path: motion || "still" };
    if (leftSpec && leftSpec !== "-") sign.left = shapeOf(leftSpec);
    return sign;
  });

export { MOTIONS };
export const LEXICON_SIZE = EXTRA_SIGNS.length;
export const SIGN_SHAPES = SHAPES;