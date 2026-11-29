export interface ExpressionItem {
  slug: string
  title: string
  seoTitle: string
  description: string
  category: string
  propertyHint: string
  code: string
  explanation: string[]
  aiPrompt: string
}

export const EXPRESSIONS: ExpressionItem[] = [
  {
    slug: 'inertial-bounce-expression',
    title: 'Inertial Bounce Expression',
    seoTitle: 'After Effects Inertial Bounce Expression (Copy & Paste) — AE ScriptFlow',
    description:
      'Add realistic physics and overshoot bounce to any keyframed animation in After Effects. Copy the clean inertial bounce expression or customize it with Slider Controls.',
    category: 'Physics & Motion',
    propertyHint: 'Apply to Position, Scale, or Rotation (Alt + Click stopwatch)',
    code: `amp = 0.1;
freq = 2.0;
decay = 2.0;

n = 0;
if (numKeys > 0) {
  n = nearestKey(time).index;
  if (key(n).time > time) { n--; }
}
if (n == 0) { t = 0; } else { t = time - key(n).time; }

if (n > 0 && t < 1) {
  v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);
  value + v * amp * Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t);
} else {
  value;
}`,
    explanation: [
      'amp (0.1): Controls the height/strength of the bounce.',
      'freq (2.0): Controls how fast the object oscillates back and forth.',
      'decay (2.0): Controls how quickly the bounce settles down to rest.',
    ],
    aiPrompt:
      'Create an inertial bounce expression with automatic Slider Controls for Amplitude, Frequency, and Decay so I can tweak the physics from the Effect Controls panel.',
  },
  {
    slug: 'wiggle-expression',
    title: 'Smooth Wiggle Expression',
    seoTitle: 'After Effects Wiggle Expression Guide & Code — AE ScriptFlow',
    description:
      'Generate organic random movement for camera shake, floating objects, or flicker effects using the After Effects wiggle expression.',
    category: 'Random & Organic',
    propertyHint: 'Apply to Position, Rotation, Scale, or Opacity',
    code: `freq = 2; // Wiggles per second
amp = 30; // Maximum pixel movement
wiggle(freq, amp);`,
    explanation: [
      'freq (2): Number of random movements per second.',
      'amp (30): Maximum amount of change in pixels (or degrees for Rotation).',
      'Tip: To wiggle only one axis (e.g., X), separate dimensions or use [wiggle(2,30)[0], value[1]].',
    ],
    aiPrompt:
      'Create a seamless looping wiggle expression with Slider Controls for Frequency and Amplitude, plus a checkbox to lock the Z-axis.',
  },
  {
    slug: 'loop-out-expression',
    title: 'LoopOut Expression (Cycle, PingPong, Offset)',
    seoTitle: 'After Effects loopOut() Expression — Cycle, PingPong & Offset',
    description:
      'Loop keyframes infinitely without duplicating them in After Effects. Copy ready-to-use loopOut cycle, pingpong, and offset expressions.',
    category: 'Keyframes & Loops',
    propertyHint: 'Apply to any property with at least 2 keyframes',
    code: `// Repeats keyframes from start to finish infinitely
loopOut("cycle");

// Alternatives:
// loopOut("pingpong"); // Plays forward then backward
// loopOut("offset");   // Continues adding movement over time`,
    explanation: [
      '"cycle": Jumps back to the first keyframe and repeats the sequence.',
      '"pingpong": Plays forward to the last keyframe, then reverses back to the first.',
      '"offset": Repeats the motion while compounding the final value (great for walking cycles or continuous rotation).',
    ],
    aiPrompt:
      'Create a loopOut expression that loops only the last 3 keyframes and stops automatically at a specific layer marker.',
  },
  {
    slug: 'number-counter-expression',
    title: 'Animated Number Counter with Commas',
    seoTitle: 'After Effects Number Counter Expression (With Commas & Prefix)',
    description:
      'Animate clean financial counters, percentages, and statistics on a Text Layer in After Effects using a Slider Control.',
    category: 'Text & UI',
    propertyHint: 'Apply to Text > Source Text (requires a Slider Control named "Slider")',
    code: `num = effect("Slider Control")("Slider").value;
decimals = 0;
prefix = "$";
suffix = "";

str = num.toFixed(decimals);
parts = str.split(".");
parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
prefix + parts.join(".") + suffix;`,
    explanation: [
      'Add Effect > Expression Controls > Slider Control to your text layer first.',
      'Keyframe the Slider from 0 to your target number (e.g., 100000).',
      'Change prefix or suffix to customize currency symbols or "%" signs.',
    ],
    aiPrompt:
      'Generate a complete .jsx script that creates a text layer, adds a Slider Control, and applies a formatted number counter expression with currency prefix and commas.',
  },
  {
    slug: 'autofade-in-out-expression',
    title: 'Automatic Fade In & Fade Out Expression',
    seoTitle: 'After Effects Auto Fade In & Out Expression (No Keyframes)',
    description:
      'Automatically fade layers in and out based on their In and Out points on the timeline without setting a single Opacity keyframe.',
    category: 'Automation',
    propertyHint: 'Apply to Transform > Opacity (T)',
    code: `fadeInTime = 0.5;  // Seconds
fadeOutTime = 0.5; // Seconds

fadeIn = linear(time, inPoint, inPoint + fadeInTime, 0, 100);
fadeOut = linear(time, outPoint - fadeOutTime, outPoint, 100, 0);

Math.min(fadeIn, fadeOut);`,
    explanation: [
      'fadeInTime (0.5): Duration of the fade-in from the layer start (inPoint).',
      'fadeOutTime (0.5): Duration of the fade-out before the layer ends (outPoint).',
      'Trimming or moving the layer automatically adjusts the fade timing.',
    ],
    aiPrompt:
      'Create an ease-in and ease-out opacity fade expression controlled by Slider Controls so I can apply it to dozens of layers at once.',
  },
  {
    slug: 'constant-rotation-expression',
    title: 'Constant Speed Rotation Expression',
    seoTitle: 'After Effects Constant Rotation Expression (Degrees Per Second)',
    description:
      'Rotate wheels, gears, or loading spinners at a steady speed forever without keyframes using the time expression.',
    category: 'Motion & Loops',
    propertyHint: 'Apply to Transform > Rotation (R)',
    code: `degreesPerSecond = 90;
time * degreesPerSecond;`,
    explanation: [
      'time: Returns the current composition time in seconds.',
      'degreesPerSecond (90): Completes one full 360° turn every 4 seconds. Use negative values (-90) to spin counter-clockwise.',
    ],
    aiPrompt:
      'Create a rotation expression with a Slider Control for RPM (revolutions per minute) and smooth acceleration at the start of the layer.',
  },
]
