export const OFFICIAL_EXAMPLES = [
  {
    id: 'ex-hello-world',
    title: 'Hello in Your Words',
    category: 'First programs',
    difficulty: 'Beginner',
    mode: 'studio',
    description: 'A gentle first program showing natural-language variables and repetition.',
    code: `# Welcome to Velvet
remember "world" as name

repeat 3 times
  say "Hello, " + name
end`
  },
  {
    id: 'ex-greeting-age',
    title: 'Personalised Greeting',
    category: 'First programs',
    difficulty: 'Beginner',
    mode: 'studio',
    description: 'Uses variables, input, and clear text joining.',
    code: `# Ask for a name and greet the reader
ask "What is your name?" as reader_name
say "Welcome to Velvet, " + reader_name + "!"`
  },
  {
    id: 'ex-fibonacci',
    title: 'Fibonacci Sequence',
    category: 'Mathematics',
    difficulty: 'Beginner',
    mode: 'studio',
    description: 'Generates the classic golden-ratio number pattern using a loop.',
    code: `# Print the first 10 Fibonacci numbers
remember 0 as a
remember 1 as b

repeat 10 times
  say a
  remember a plus b as next_value
  set a to b
  set b to next_value
end`
  },
  {
    id: 'ex-primes',
    title: 'Prime Number Finder',
    category: 'Mathematics',
    difficulty: 'Intermediate',
    mode: 'studio',
    description: 'Defines a reusable function to test whether numbers are prime.',
    code: `# Find prime numbers up to 30
define is_prime with n
  if n < 2
    return false
  end
  remember 2 as divisor
  while divisor * divisor <= n
    if n modulo divisor == 0
      return false
    end
    add 1 to divisor
  end
  return true
end

remember [] as primes
count from 2 to 30 as num
  if is_prime(num)
    add num to primes
  end
end
say "Primes up to 30: " + primes`
  },
  {
    id: 'ex-leap-year',
    title: 'Leap Year Checker',
    category: 'Logic',
    difficulty: 'Beginner',
    mode: 'studio',
    description: 'Demonstrates nested conditions and logical operators.',
    code: `# Check whether 2024, 2025, and 2026 are leap years
define check_leap with year
  if (year modulo 4 == 0 and year modulo 100 != 0) or year modulo 400 == 0
    say year + " is a leap year"
  otherwise
    say year + " is a common year"
  end
end

for each y in [2024, 2025, 2026]
  check_leap(y)
end`
  },
  {
    id: 'ex-binary-search',
    title: 'Binary Search',
    category: 'Algorithms',
    difficulty: 'Intermediate',
    mode: 'studio',
    description: 'Finds a number in a sorted list by halving the search space each step.',
    code: `# Search a sorted list cleanly
remember [3, 8, 12, 19, 25, 31, 42, 58] as numbers
remember 31 as target
remember 1 as low
remember length of numbers as high
remember 0 as found_at

while low <= high
  remember floor((low + high) / 2) as mid
  remember numbers[mid] as guess
  if guess == target
    set found_at to mid
    break
  otherwise if guess < target
    set low to mid + 1
  otherwise
    set high to mid - 1
  end
end

if found_at > 0
  say "Found " + target + " at position " + found_at
otherwise
  say target + " was not found"
end`
  },
  {
    id: 'ex-geometric-flower',
    title: 'Geometric Flower',
    category: 'Visual art',
    difficulty: 'Beginner',
    mode: 'creative',
    description: 'Rotates petals symmetrically around the centre using Velvet Creative.',
    code: `# Geometric Flower
set canvas size to 560 by 400
make the background "#140F13"
move by 280, 200
set the stroke colour to "#F2E8DA"
set stroke width to 1.5

count from 1 to 18 as petal
  set the fill colour to hsla_fallback(petal)
  draw a circle at 70, 0 with radius 42
  rotate by 20 degrees
end

reset transform
set the fill colour to "#D7B477"
draw a circle at 280, 200 with radius 28

define hsla_fallback with i
  if i modulo 2 == 0
    return "rgba(201, 149, 170, 0.55)"
  otherwise
    return "rgba(113, 53, 76, 0.65)"
  end
end`
  },
  {
    id: 'ex-generative-spiral',
    title: 'Generative Spiral',
    category: 'Visual art',
    difficulty: 'Beginner',
    mode: 'creative',
    description: 'Draws a golden-angle phyllotaxis spiral of ivory and rose circles.',
    code: `# Golden Angle Spiral
set canvas size to 560 by 400
make the background "#140F13"
no stroke

count from 1 to 140 as i
  remember i * 137.5 as angle
  remember sqrt(i) * 14 as dist
  remember 280 + cos(angle) * dist as x
  remember 200 + sin(angle) * dist as y
  if i modulo 3 == 0
    set the fill colour to "#D7B477"
  otherwise if i modulo 2 == 0
    set the fill colour to "#C995AA"
  otherwise
    set the fill colour to "#71354C"
  end
  draw a circle at x, y with radius 5 + (i / 40)
end`
  },
  {
    id: 'ex-solar-system',
    title: 'Animated Solar System',
    category: 'Animation',
    difficulty: 'Intermediate',
    mode: 'creative',
    description: 'An interactive animation with orbiting planets around a glowing sun.',
    code: `# Animated Solar System
set canvas size to 560 by 400
remember 0 as t

every frame
  make the background "#140F13"
  set the stroke colour to "#3D2B36"
  set stroke width to 1
  no fill
  draw a circle at 280, 200 with radius 75
  draw a circle at 280, 200 with radius 135

  # Sun
  no stroke
  set the fill colour to "#D7B477"
  draw a circle at 280, 200 with radius 26

  # Inner planet
  remember t * 2.2 as a1
  set the fill colour to "#C995AA"
  draw a circle at 280 + cos(a1) * 75, 200 + sin(a1) * 75 with radius 9

  # Outer planet
  remember t * 1.1 as a2
  set the fill colour to "#A7C4A0"
  draw a circle at 280 + cos(a2) * 135, 200 + sin(a2) * 135 with radius 13

  add 1.5 to t
end`
  },
  {
    id: 'ex-random-abstract',
    title: 'Random Abstract Artwork',
    category: 'Visual art',
    difficulty: 'Beginner',
    mode: 'creative',
    description: 'Creates a fresh modernist composition of circles and lines each run.',
    code: `# Modernist Abstract Composition
set canvas size to 560 by 400
make the background "#1D151B"
remember ["#71354C", "#C995AA", "#F2E8DA", "#D7B477", "#A7C4A0"] as palette

repeat 18 times
  remember random_choice(palette) as hue
  remember random_number(40, 520) as x
  remember random_number(40, 360) as y
  remember random_number(12, 55) as r
  set the fill colour to hue
  set the stroke colour to "#140F13"
  set stroke width to 2
  draw a circle at x, y with radius r
end

set the stroke colour to "#F2E8DA"
set stroke width to 1.5
repeat 6 times
  draw a line from random_number(20, 540), random_number(20, 380) to random_number(20, 540), random_number(20, 380)
end`
  },
  {
    id: 'ex-branching-story',
    title: 'Lantern at Velvet Gate (Story)',
    category: 'Stories',
    difficulty: 'Beginner',
    mode: 'studio',
    description: 'An interactive text adventure powered by conditions and user choices.',
    code: `# Interactive Branching Story
say "You stand before the Velvet Library at dusk."
ask "Do you open the 'brass' door or follow the 'garden' path?" as choice

if lowercase(trim(choice)) == "brass"
  say "Inside, a ledger glows softly on an oak desk."
  ask "Do you 'read' the ledger or 'ring' the bell?" as next_step
  if lowercase(trim(next_step)) == "read"
    say "The pages reveal an algorithm written a century ago. You solved the mystery!"
  otherwise
    say "A curator welcomes you with warm tea and a lantern."
  end
otherwise
  say "Under the silver pines, you discover a carved sundial."
  say "Its shadow points directly toward your next adventure."
end`
  },
  {
    id: 'ex-moving-character',
    title: 'Moving Character',
    category: 'Games',
    difficulty: 'Intermediate',
    mode: 'creative',
    description: 'Move the rose lantern around the canvas using Arrow keys or WASD.',
    code: `# Use Arrow keys or WASD to move!
set canvas size to 560 by 400
remember 280 as px
remember 200 as py

every frame
  make the background "#140F13"
  set the fill colour to "#B9A7AF"
  draw text "Press Arrow keys or WASD to move" at 20, 30 with size 15
  set the fill colour to "#C995AA"
  set the stroke colour to "#F2E8DA"
  set stroke width to 2
  draw a circle at px, py with radius 22
end

when any key is pressed
  if last_key == "ArrowLeft" or last_key == "a"
    decrease px by 14
  otherwise if last_key == "ArrowRight" or last_key == "d"
    increase px by 14
  otherwise if last_key == "ArrowUp" or last_key == "w"
    decrease py by 14
  otherwise if last_key == "ArrowDown" or last_key == "s"
    increase py by 14
  end
  set px to clamp(px, 24, 536)
  set py to clamp(py, 50, 376)
end`
  },
  {
    id: 'ex-simple-maze',
    title: 'Simple Maze Runner',
    category: 'Games',
    difficulty: 'Intermediate',
    mode: 'creative',
    description: 'Guide the ivory token to the golden goal without crossing the walls.',
    code: `# Maze Runner — reach the gold circle!
set canvas size to 560 by 400
remember 50 as px
remember 60 as py
remember false as won

every frame
  make the background "#140F13"
  set the fill colour to "#3D2B36"
  no stroke
  draw a rectangle at 150, 0 with width 26 and height 280
  draw a rectangle at 330, 120 with width 26 and height 280

  set the fill colour to "#D7B477"
  draw a circle at 490, 330 with radius 20

  set the fill colour to "#F2E8DA"
  draw a circle at px, py with radius 14

  if circles_collide(px, py, 14, 490, 330, 20)
    set won to true
  end

  if won
    set the fill colour to "#A7C4A0"
    draw text "Maze Complete!" at 200, 44 with size 24
  otherwise
    set the fill colour to "#B9A7AF"
    draw text "Arrow keys to guide to gold" at 20, 30 with size 14
  end
end

when any key is pressed
  remember px as nx
  remember py as ny
  if last_key == "ArrowLeft"
    decrease nx by 16
  otherwise if last_key == "ArrowRight"
    increase nx by 16
  otherwise if last_key == "ArrowUp"
    decrease ny by 16
  otherwise if last_key == "ArrowDown"
    increase ny by 16
  end
  remember rects_collide(nx - 14, ny - 14, 28, 28, 150, 0, 26, 280) as hit1
  remember rects_collide(nx - 14, ny - 14, 28, 28, 330, 120, 26, 280) as hit2
  if not hit1 and not hit2
    set px to clamp(nx, 16, 544)
    set py to clamp(ny, 16, 384)
  end
end`
  },
  {
    id: 'ex-star-collector',
    title: 'Star Collector Arcade',
    category: 'Games',
    difficulty: 'Intermediate',
    mode: 'creative',
    description: 'Click or use Left/Right arrows to catch falling stars and build your score.',
    code: `# Star Collector Game
set canvas size to 560 by 400
remember 280 as paddle_x
remember 280 as star_x
remember 30 as star_y
remember 0 as score

every frame
  make the background "#140F13"
  add 4 to star_y
  if star_y > 400
    set star_y to 20
    set star_x to random_number(30, 530)
  end

  if rects_collide(paddle_x - 45, 355, 90, 14, star_x - 10, star_y - 10, 20, 20)
    add 1 to score
    set star_y to 20
    set star_x to random_number(30, 530)
  end

  set the fill colour to "#D7B477"
  no stroke
  draw a circle at star_x, star_y with radius 10

  set the fill colour to "#C995AA"
  draw a rectangle at paddle_x - 45, 355 with width 90 and height 14

  set the fill colour to "#F2E8DA"
  draw text "Score: " + score at 20, 32 with size 18
end

when any key is pressed
  if last_key == "ArrowLeft" or last_key == "a"
    decrease paddle_x by 24
  otherwise if last_key == "ArrowRight" or last_key == "d"
    increase paddle_x by 24
  end
  set paddle_x to clamp(paddle_x, 50, 510)
end

when pointer moves
  set paddle_x to clamp(pointer_x, 50, 510)
end`
  }
];

export const PROJECT_TEMPLATES = [
  {
    id: 'tpl-blank',
    title: 'Blank Program',
    category: 'General',
    description: 'A clean canvas ready for your own ideas.',
    code: `# My Velvet Program
say "Hello from Velvet!"`
  },
  {
    id: 'tpl-calculator',
    title: 'Interactive Calculator',
    category: 'Mathematics',
    description: 'A starter calculator that asks for two numbers and computes operations.',
    code: `# Simple Velvet Calculator
ask "Enter the first number:" as raw_a
ask "Enter the second number:" as raw_b
remember to_number(raw_a) as a
remember to_number(raw_b) as b

say "Sum: " + (a plus b)
say "Difference: " + (a minus b)
say "Product: " + (a multiplied by b)
if b is not 0
  say "Quotient: " + (a divided by b)
otherwise
  say "Cannot divide by zero."
end`
  },
  {
    id: 'tpl-quiz',
    title: 'Mini Quiz',
    category: 'Education',
    description: 'Ask questions, check answers, and tally a final score.',
    code: `# Mini Quiz Template
remember 0 as score

ask "What keyword creates a variable in Velvet?" as ans1
if lowercase(trim(ans1)) == "remember"
  say "Correct!"
  add 1 to score
otherwise
  say "Not quite — try 'remember'!"
end

ask "What is 7 multiplied by 6?" as ans2
if trim(ans2) == "42"
  say "Spot on!"
  add 1 to score
otherwise
  say "7 * 6 equals 42."
end

say "Final score: " + score + " out of 2"`
  },
  {
    id: 'tpl-story',
    title: 'Interactive Story',
    category: 'Stories',
    description: 'Branching narrative template ready for your chapters and choices.',
    code: `# Story Starter
ask "What is your traveller's name?" as hero
say hero + " arrives at a quiet harbour under the stars."
ask "Board the 'ship' or walk to the 'lighthouse'?" as path

if lowercase(trim(path)) == "ship"
  say hero + " sets sail toward the southern archipelago."
otherwise
  say hero + " climbs the winding stairs of the stone lighthouse."
end`
  },
  {
    id: 'tpl-artwork',
    title: 'Generative Artwork',
    category: 'Visual art',
    description: 'Starter template for geometric compositions on the Velvet canvas.',
    code: `# Generative Artwork Starter
set canvas size to 560 by 400
make the background "#140F13"
set the stroke colour to "#F2E8DA"
set stroke width to 1.5

count from 1 to 8 as ring
  set the fill colour to "#71354C"
  draw a circle at 280, 200 with radius ring * 22
end`
  },
  {
    id: 'tpl-animation',
    title: 'Canvas Animation',
    category: 'Animation',
    description: 'Frame-by-frame motion starter using "every frame".',
    code: `# Animation Starter
set canvas size to 560 by 400
remember 40 as x
remember 4 as speed

every frame
  make the background "#140F13"
  set the fill colour to "#C995AA"
  draw a circle at x, 200 with radius 26
  add speed to x
  if x > 530 or x < 30
    set speed to -speed
  end
end`
  },
  {
    id: 'tpl-game',
    title: 'Simple Game',
    category: 'Games',
    description: 'Starter template with canvas, player movement, and keyboard controls.',
    code: `# Simple Game Starter
set canvas size to 560 by 400
remember 280 as x
remember 200 as y

every frame
  make the background "#140F13"
  set the fill colour to "#A7C4A0"
  draw a square at x - 15, y - 15 with size 30
  set the fill colour to "#B9A7AF"
  draw text "Move with Arrow keys" at 20, 30 with size 15
end

when any key is pressed
  if last_key == "ArrowLeft"
    decrease x by 15
  otherwise if last_key == "ArrowRight"
    increase x by 15
  otherwise if last_key == "ArrowUp"
    decrease y by 15
  otherwise if last_key == "ArrowDown"
    increase y by 15
  end
end`
  }
];
