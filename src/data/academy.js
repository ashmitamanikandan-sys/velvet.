/**
 * Velvet Academy Curriculum (12 Chapters, 24 Substantive Lessons)
 * Behavioural validation checks actual execution output, variables, and graphics —
 * never brittle exact-string source matching.
 */

export const ACADEMY_CHAPTERS = [
  {
    chapter: 1,
    title: 'Your first program',
    summary: 'Learn how computers follow instructions one line at a time and how to express ideas in Velvet.',
    lessons: [
      {
        id: 'c1-l1',
        title: 'Speaking to the screen',
        intro: 'Every program is a clear sequence of instructions written for both humans and computers.',
        concept: 'In Velvet, "say", "print", and "display" all ask the computer to show a value in the output panel. Text belongs inside quotation marks like "Hello!".',
        example: `say "Hello, world!"\nprint "Welcome to Velvet."`,
        exercisePrompt: 'Write a program that displays the exact text "Hello, Velvet!" using say, print, or display.',
        starterCode: `# Write your greeting below\n`,
        hints: ['Place your words inside double quotes: "Hello, Velvet!"', 'Start the line with say, print, or display.'],
        validateExercise: (res) => {
          const ok = res.output.some(line => line.trim() === 'Hello, Velvet!');
          return {
            passed: ok,
            feedback: ok
              ? 'Well done! Velvet read your instruction and printed "Hello, Velvet!" cleanly.'
              : `Velvet ran your code and printed: ${res.output.join(', ') || '(nothing)'}. Make sure it outputs "Hello, Velvet!".`
          };
        },
        challengePrompt: 'Display two lines: your favourite colour on line 1, and your favourite city on line 2.',
        challengeStarter: `# Display two lines of text\n`,
        validateChallenge: (res) => {
          const ok = res.output.length >= 2 && res.output.every(l => l.trim().length > 0);
          return {
            passed: ok,
            feedback: ok ? 'Great! You directed the computer across multiple lines in order.' : 'Output at least two non-empty lines.'
          };
        }
      },
      {
        id: 'c1-l2',
        title: 'Leaving notes with comments',
        intro: 'Good code explains why it exists, not just what it does.',
        concept: 'Any line starting with # is a comment. Velvet ignores comments when running your program so you can write helpful notes for yourself and others.',
        example: `# This note is only for humans\nsay "Code runs after comments"`,
        exercisePrompt: 'Add a # comment line and print the number 2026.',
        starterCode: `# Describe your program here\nsay 0`,
        hints: ['Change 0 to 2026.', 'Keep the # comment line at the top.'],
        validateExercise: (res, src) => {
          const hasComment = src.split(/\r?\n/).some(l => l.trim().startsWith('#'));
          const hasOutput = res.output.some(l => l.trim() === '2026');
          const passed = hasComment && hasOutput;
          return {
            passed,
            feedback: passed
              ? 'Clean! The comment stayed invisible in the output while 2026 appeared.'
              : !hasComment ? 'Include at least one # comment line.' : 'Make sure your program outputs 2026.'
          };
        },
        challengePrompt: 'Write a program with two # comments and one output line saying "Ready".',
        challengeStarter: `# First note\n`,
        validateChallenge: (res, src) => {
          const comments = src.split(/\r?\n/).filter(l => l.trim().startsWith('#')).length;
          const passed = comments >= 2 && res.output.some(l => l.trim() === 'Ready');
          return {
            passed,
            feedback: passed ? 'Excellent clarity!' : 'Make sure you have at least 2 # comments and output "Ready".'
          };
        }
      }
    ]
  },
  {
    chapter: 2,
    title: 'Words, values and variables',
    summary: 'Give names to information so your program can remember, update, and reuse it.',
    lessons: [
      {
        id: 'c2-l1',
        title: 'Remembering values by name',
        intro: 'A variable is a labelled box in computer memory.',
        concept: 'You can create a variable with "remember 10 as score" or "let score be 10". Once named, you can display it or combine it with text.',
        example: `remember "Ada" as pioneer\nsay "Hello, " + pioneer`,
        exercisePrompt: 'Create a variable named city with any city name, then display "Visiting " followed by city.',
        starterCode: `remember "Kyoto" as city\n`,
        hints: ['Try: say "Visiting " + city', 'Make sure the variable is named city.'],
        validateExercise: (res) => {
          const cityVal = findVar(res, 'city');
          const ok = typeof cityVal === 'string' && cityVal.length > 0 && res.output.some(l => l.includes(`Visiting ${cityVal}`));
          return {
            passed: ok,
            feedback: ok ? `Nicely done! "city" holds "${cityVal}" and was joined into your message.` : 'Create a text variable named "city" and display "Visiting " + city.'
          };
        },
        challengePrompt: 'Remember a number 42 as answer and a boolean true as ready, then print both.',
        challengeStarter: `# Store a number and a true/false value\n`,
        validateChallenge: (res) => {
          const ok = findVar(res, 'answer') === 42 && findVar(res, 'ready') === true && res.output.length >= 2;
          return {
            passed: ok,
            feedback: ok ? 'Perfect! You worked with numbers and booleans cleanly.' : 'Store 42 in "answer", true in "ready", and display both.'
          };
        }
      },
      {
        id: 'c2-l2',
        title: 'Updating variables over time',
        intro: 'Programs come alive when stored values change as steps run.',
        concept: 'Use "set score to 20", "add 5 to score", or "increase score by 5" to update an existing variable. Open Velvet Lens to watch the value change step by step.',
        example: `remember 10 as score\nadd 5 to score\nsay score`,
        exercisePrompt: 'Start with remember 10 as points, increase it by 15 using any Velvet alias, and say points.',
        starterCode: `remember 10 as points\n# Update points below\n`,
        hints: ['Use "add 15 to points" or "increase points by 15" or "set points to points plus 15".'],
        validateExercise: (res) => {
          const ok = findVar(res, 'points') === 25 && res.output.some(l => l.trim() === '25');
          return {
            passed: ok,
            feedback: ok ? 'Spot on! "points" changed from 10 to 25.' : 'Update "points" to 25 and display it.'
          };
        },
        challengePrompt: 'Start coins at 100, subtract 35 from coins, and display the remaining coins.',
        challengeStarter: `remember 100 as coins\n`,
        validateChallenge: (res) => {
          const ok = findVar(res, 'coins') === 65 && res.output.some(l => l.trim() === '65');
          return {
            passed: ok,
            feedback: ok ? 'Great! Coins reduced cleanly to 65.' : 'Subtract 35 from coins (so it equals 65) and display it.'
          };
        }
      }
    ]
  },
  {
    chapter: 3,
    title: 'Numbers and calculations',
    summary: 'Compute with natural English math phrases or familiar mathematical symbols.',
    lessons: [
      {
        id: 'c3-l1',
        title: 'English & symbolic arithmetic',
        intro: 'Whether you write "5 plus 3" or "5 + 3", Velvet follows exact order of operations.',
        concept: 'Multiplication and division happen before addition and subtraction, unless parentheses group an operation first.',
        example: `say 10 minus 2 multiplied by 3\nsay (10 - 2) * 3`,
        exercisePrompt: 'Calculate the area of a rectangle with width 12 and height 7, store it as area, and display it.',
        starterCode: `remember 12 as width\nremember 7 as height\n`,
        hints: ['Use width * height or width multiplied by height.'],
        validateExercise: (res) => {
          const ok = findVar(res, 'area') === 84 && res.output.some(l => l.trim() === '84');
          return {
            passed: ok,
            feedback: ok ? 'Correct! 12 × 7 = 84.' : 'Store width * height in "area" (84) and display it.'
          };
        },
        challengePrompt: 'Compute the average of 10, 20, and 30 using parentheses and print the result (20).',
        challengeStarter: `# Average three numbers\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === '20');
          return {
            passed: ok,
            feedback: ok ? 'Yes! Parentheses ensure addition happens before dividing by 3.' : 'Print the average (20).'
          };
        }
      },
      {
        id: 'c3-l2',
        title: 'Remainders and powers',
        intro: 'Modulo (%) gives the remainder after division, and ^ raises a number to a power.',
        concept: 'Modulo is indispensable for checking even/odd numbers or cycling patterns: 17 modulo 5 is 2.',
        example: `say 17 modulo 5\nsay 2 to the power of 5`,
        exercisePrompt: 'Store the remainder of 29 divided by 6 in a variable named rem, and display it.',
        starterCode: `# Use modulo or %\n`,
        hints: ['Try: remember 29 modulo 6 as rem'],
        validateExercise: (res) => {
          const ok = findVar(res, 'rem') === 5 && res.output.some(l => l.trim() === '5');
          return {
            passed: ok,
            feedback: ok ? 'Exact! 29 divided by 6 leaves a remainder of 5.' : 'Store 29 modulo 6 (5) in "rem" and print it.'
          };
        },
        challengePrompt: 'Calculate 3 to the power of 4 and print 81.',
        challengeStarter: `# Exponentiation\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === '81');
          return { passed: ok, feedback: ok ? '3^4 = 81!' : 'Output 81 using exponentiation (^ or "to the power of").' };
        }
      }
    ]
  },
  {
    chapter: 4,
    title: 'Making decisions',
    summary: 'Teach your program to choose different paths using if, otherwise if, and otherwise.',
    lessons: [
      {
        id: 'c4-l1',
        title: 'If and otherwise',
        intro: 'Programs make choices by checking whether a statement is true or false.',
        concept: 'An "if" block runs when its condition is true. An optional "otherwise" block runs when it is false. Always close the block with "end".',
        example: `remember 18 as temp\nif temp is greater than 20\n  say "Warm day"\notherwise\n  say "Bring a scarf"\nend`,
        exercisePrompt: 'Given remember 72 as score, print "Pass" if score is at least 50, otherwise print "Try again".',
        starterCode: `remember 72 as score\n`,
        hints: ['if score is at least 50 ... otherwise ... end'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === 'Pass');
          return {
            passed: ok,
            feedback: ok ? 'Condition evaluated cleanly to "Pass"!' : 'Check score >= 50 and output "Pass".'
          };
        },
        challengePrompt: 'Write an if / otherwise if / otherwise check for variable speed = 65: >80 says "Fast", >=50 says "Steady", else "Slow".',
        challengeStarter: `remember 65 as speed\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === 'Steady');
          return { passed: ok, feedback: ok ? 'All three branches work together!' : 'With speed = 65, output "Steady".' };
        }
      },
      {
        id: 'c4-l2',
        title: 'Combining conditions with and, or, not',
        intro: 'Real decisions often combine more than one check.',
        concept: '"and" requires both checks to be true; "or" needs at least one; "not" flips true to false.',
        example: `remember true as has_key\nremember false as locked_out\nif has_key and not locked_out\n  say "Door opens"\nend`,
        exercisePrompt: 'Remember 20 as age and true as member. Print "Admitted" if age >= 18 and member is true.',
        starterCode: `remember 20 as age\nremember true as member\n`,
        hints: ['if age >= 18 and member'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === 'Admitted');
          return { passed: ok, feedback: ok ? 'Logical combination succeeded!' : 'Output "Admitted" when age >= 18 and member.' };
        },
        challengePrompt: 'Test if a number n = 15 is divisible by 3 and divisible by 5 (modulo == 0), printing "FizzBuzz".',
        challengeStarter: `remember 15 as n\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === 'FizzBuzz');
          return { passed: ok, feedback: ok ? 'Classic FizzBuzz logic mastered!' : 'Print "FizzBuzz" using modulo checks with "and".' };
        }
      }
    ]
  },
  {
    chapter: 5,
    title: 'Repeating instructions',
    summary: 'Automate repetition cleanly with repeat, while, count, break, and continue.',
    lessons: [
      {
        id: 'c5-l1',
        title: 'Repeating a set number of times',
        intro: 'Instead of copying the same line ten times, ask the computer to repeat it.',
        concept: '"repeat 5 times ... end" runs the indented body five times, while "count from 1 to 5 as i ... end" gives you the step number too.',
        example: `count from 1 to 4 as step\n  say "Step " + step\nend`,
        exercisePrompt: 'Use a loop to print the numbers 1, 2, 3, 4, 5 on separate lines.',
        starterCode: `# Count from 1 to 5\n`,
        hints: ['Try: count from 1 to 5 as n'],
        validateExercise: (res) => {
          const ok = res.output.slice(-5).join(',') === '1,2,3,4,5';
          return { passed: ok, feedback: ok ? 'Clean loop from 1 to 5!' : 'Print 1, 2, 3, 4, 5 on separate lines.' };
        },
        challengePrompt: 'Sum all numbers from 1 to 10 into a variable named total (55) and display total.',
        challengeStarter: `remember 0 as total\n`,
        validateChallenge: (res) => {
          const ok = findVar(res, 'total') === 55 && res.output.some(l => l.trim() === '55');
          return { passed: ok, feedback: ok ? '1 + 2 + ... + 10 = 55!' : 'Compute total = 55 and say total.' };
        }
      },
      {
        id: 'c5-l2',
        title: 'While loops, break, and continue',
        intro: 'Some loops continue until a condition changes, or exit early with break.',
        concept: '"while <condition>" repeats as long as the condition stays true. Make sure a variable inside changes so the loop eventually stops!',
        example: `remember 3 as countdown\nwhile countdown > 0\n  say countdown\n  decrease countdown by 1\nend\nsay "Lift off!"`,
        exercisePrompt: 'Use a while loop starting with n = 1 that doubles n until n is greater than 16, printing each value before stopping (1, 2, 4, 8, 16).',
        starterCode: `remember 1 as n\n`,
        hints: ['while n <= 16', 'say n', 'multiply n by 2'],
        validateExercise: (res) => {
          const ok = res.output.join(',') === '1,2,4,8,16';
          return { passed: ok, feedback: ok ? 'Doubling sequence 1, 2, 4, 8, 16 works!' : `Expected 1,2,4,8,16 but got ${res.output.join(',')}` };
        },
        challengePrompt: 'Count from 1 to 6, skip 3 using continue, and print the remaining numbers.',
        challengeStarter: `count from 1 to 6 as i\n`,
        validateChallenge: (res) => {
          const ok = res.output.join(',') === '1,2,4,5,6';
          return { passed: ok, feedback: ok ? 'Nice control flow with continue!' : 'Output 1, 2, 4, 5, 6 (skipping 3).' };
        }
      }
    ]
  },
  {
    chapter: 6,
    title: 'Working with lists',
    summary: 'Store collections of values, access positions starting at 1, and transform lists.',
    lessons: [
      {
        id: 'c6-l1',
        title: 'Creating and reading lists',
        intro: 'A list holds multiple items in order inside square brackets [ ... ].',
        concept: 'Velvet counts list positions starting at 1, just like everyday counting: item 1 of fruits is the first item.',
        example: `remember ["tea", "coffee", "matcha"] as drinks\nsay item 1 of drinks\nsay length of drinks`,
        exercisePrompt: 'Create a list named colours with 3 colours, add "gold" to it, and display item 4 of colours.',
        starterCode: `remember ["rose", "ivory", "plum"] as colours\n`,
        hints: ['add "gold" to colours', 'say item 4 of colours'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === 'gold');
          return { passed: ok, feedback: ok ? 'You appended "gold" and read position 4!' : 'Add "gold" to colours and print item 4.' };
        },
        challengePrompt: 'Loop through ["north", "east", "south", "west"] with "for each" and print each direction in uppercase.',
        challengeStarter: `remember ["north", "east", "south", "west"] as dirs\n`,
        validateChallenge: (res) => {
          const ok = res.output.join(',') === 'NORTH,EAST,SOUTH,WEST';
          return { passed: ok, feedback: ok ? 'All 4 directions transformed!' : 'Print NORTH, EAST, SOUTH, WEST.' };
        }
      },
      {
        id: 'c6-l2',
        title: 'Updating, sorting, and searching',
        intro: 'Lists can be modified, searched, and sorted cleanly.',
        concept: 'Use sorted(list), index_of(list, value), remove "x" from list, and set item 1 of list to "y".',
        example: `remember [40, 10, 30, 20] as nums\nsay sorted(nums)`,
        exercisePrompt: 'Sort [9, 2, 7, 1] using sorted(...) and print the sorted list.',
        starterCode: `remember [9, 2, 7, 1] as scores\n`,
        hints: ['say sorted(scores)'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === '[1, 2, 7, 9]');
          return { passed: ok, feedback: ok ? 'Sorted cleanly into [1, 2, 7, 9]!' : 'Output [1, 2, 7, 9].' };
        },
        challengePrompt: 'Use sum_list([10, 20, 30, 40]) and print 100.',
        challengeStarter: `# Sum a list\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === '100');
          return { passed: ok, feedback: ok ? 'sum_list returned 100!' : 'Print 100 using sum_list.' };
        }
      }
    ]
  },
  {
    chapter: 7,
    title: 'Creating functions',
    summary: 'Package reusable ideas into named functions with parameters and return values.',
    lessons: [
      {
        id: 'c7-l1',
        title: 'Defining and calling functions',
        intro: 'Functions let you name a mini-recipe and reuse it anywhere.',
        concept: 'Write "define name with param1, param2 ... return value ... end". Call it with name(arg1, arg2).',
        example: `define double with x\n  return x * 2\nend\nsay double(12)`,
        exercisePrompt: 'Define a function named cube with parameter n that returns n * n * n, then say cube(3).',
        starterCode: `# Define cube below\n`,
        hints: ['define cube with n', '  return n * n * n', 'end'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === '27');
          return { passed: ok, feedback: ok ? 'cube(3) returned 27!' : 'Define cube(n) returning n*n*n and print cube(3).' };
        },
        challengePrompt: 'Define greet with first and last that returns "Hello, " + first + " " + last, then print greet("Ada", "Lovelace").',
        challengeStarter: `# Two-parameter function\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === 'Hello, Ada Lovelace');
          return { passed: ok, feedback: ok ? 'Multi-parameter function works!' : 'Output "Hello, Ada Lovelace".' };
        }
      },
      {
        id: 'c7-l2',
        title: 'Local scope and recursion',
        intro: 'Variables inside a function belong to that function call alone.',
        concept: 'Open Velvet Lens after running a function to see its separate local scope appear and vanish on return.',
        example: `define sum_to with n\n  if n <= 1\n    return n\n  end\n  return n + sum_to(n - 1)\nend\nsay sum_to(5)`,
        exercisePrompt: 'Write a recursive factorial(n) function and print factorial(6) (which is 720).',
        starterCode: `define factorial with n\n  if n <= 1\n    return 1\n  end\n  # return n * factorial(n - 1)\nend\n`,
        hints: ['return n * factorial(n - 1)', 'say factorial(6)'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === '720');
          return { passed: ok, feedback: ok ? 'factorial(6) = 720!' : 'Print factorial(6) = 720.' };
        },
        challengePrompt: 'Write a function max_of_two with a, b returning the larger number, then print max_of_two(19, 42).',
        challengeStarter: `# Compare two parameters\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === '42');
          return { passed: ok, feedback: ok ? '42 selected!' : 'Output 42.' };
        }
      }
    ]
  },
  {
    chapter: 8,
    title: 'Understanding errors',
    summary: 'Read Velvet diagnostics calmly and fix missing names, blocks, and type mismatches.',
    lessons: [
      {
        id: 'c8-l1',
        title: 'Debugging a broken program',
        intro: 'Errors are not failures — they are conversation cues from the computer.',
        concept: 'Velvet tells you the line number, what went wrong in plain English, and why it matters.',
        example: `remember 10 as price\nsay price * 2`,
        exercisePrompt: 'Fix the broken starter program so it declares tax correctly and prints 120.',
        starterCode: `remember 100 as subtotal\nremember 20 as tax_rate\nsay subtotal + tax`,
        hints: ['Look at line 3: "tax" should be "tax_rate".'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === '120');
          return { passed: ok, feedback: ok ? 'Bug spotted and fixed! Output is 120.' : 'Fix the variable name so it outputs 120.' };
        },
        challengePrompt: 'Fix this unclosed block and typo so it prints "Done".',
        challengeStarter: `remember true as ready\nif ready\n  say "Done"`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === 'Done');
          return { passed: ok, feedback: ok ? 'Adding "end" closed the block cleanly.' : 'Add "end" so it outputs "Done".' };
        }
      },
      {
        id: 'c8-l2',
        title: 'Guarding against math and list errors',
        intro: 'Defensive checks prevent crashes before they happen.',
        concept: 'Check that divisors are not 0 and list positions are within 1..length of list.',
        example: `remember [5, 10] as data\nif length of data >= 2\n  say item 2 of data\nend`,
        exercisePrompt: 'Fix the divisor in this program or guard against zero so it safely prints 25.',
        starterCode: `remember 100 as total\nremember 0 as parts\nset parts to 4\nsay total / parts`,
        hints: ['Ensure parts is 4 before dividing, and check the output is 25.'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === '25');
          return { passed: ok, feedback: ok ? 'Safe division produced 25!' : 'Ensure the program outputs 25 without error.' };
        },
        challengePrompt: 'Given items = ["a", "b", "c"], safely print the last item using "last item of items".',
        challengeStarter: `remember ["a", "b", "c"] as items\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === 'c');
          return { passed: ok, feedback: ok ? '"c" retrieved safely!' : 'Output "c".' };
        }
      }
    ]
  },
  {
    chapter: 9,
    title: 'Thinking through algorithms',
    summary: 'Break larger problems into clear step-by-step strategies like finding extrema and filtering.',
    lessons: [
      {
        id: 'c9-l1',
        title: 'Finding the largest value',
        intro: 'An algorithm is a reliable strategy that works on any input size.',
        concept: 'To find the maximum in a list, remember the first item as best_so_far, then compare every item against it.',
        example: `remember [14, 82, 37, 91, 25] as nums\nremember item 1 of nums as best\nfor each n in nums\n  if n > best\n    set best to n\n  end\nend\nsay best`,
        exercisePrompt: 'Find the smallest number in [45, 12, 88, 7, 29] using a loop and print 7.',
        starterCode: `remember [45, 12, 88, 7, 29] as nums\nremember item 1 of nums as smallest\n`,
        hints: ['for each n in nums', 'if n < smallest -> set smallest to n'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === '7');
          return { passed: ok, feedback: ok ? 'Algorithm found the minimum (7)!' : 'Loop through nums and output 7.' };
        },
        challengePrompt: 'Count how many numbers in [3, 18, 7, 24, 11, 30] are greater than 10 and print 4.',
        challengeStarter: `remember [3, 18, 7, 24, 11, 30] as data\nremember 0 as count_big\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === '4');
          return { passed: ok, feedback: ok ? '4 values exceed 10!' : 'Output 4.' };
        }
      },
      {
        id: 'c9-l2',
        title: 'Building filtered lists',
        intro: 'Filtering creates a new list containing only the items that pass a test.',
        concept: 'Start with an empty list [], loop over the original list, and add matching items.',
        example: `remember [1, 2, 3, 4, 5, 6] as nums\nremember [] as evens\nfor each n in nums\n  if n modulo 2 == 0\n    add n to evens\n  end\nend\nsay evens`,
        exercisePrompt: 'Filter [5, 12, 3, 19, 8, 25] to keep numbers >= 10 and print [12, 19, 25].',
        starterCode: `remember [5, 12, 3, 19, 8, 25] as nums\nremember [] as kept\n`,
        hints: ['if n >= 10 -> add n to kept'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === '[12, 19, 25]');
          return { passed: ok, feedback: ok ? 'Filtered cleanly!' : 'Output [12, 19, 25].' };
        },
        challengePrompt: 'Reverse ["one", "two", "three"] using a loop or reversed() and print ["three", "two", "one"].',
        challengeStarter: `remember ["one", "two", "three"] as words\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === '["three", "two", "one"]');
          return { passed: ok, feedback: ok ? 'Reversed cleanly!' : 'Output ["three", "two", "one"].' };
        }
      }
    ]
  },
  {
    chapter: 10,
    title: 'Creative programming',
    summary: 'Express loops and math visually on the Velvet canvas with shapes, colours, and symmetry.',
    lessons: [
      {
        id: 'c10-l1',
        title: 'Shapes, coordinates, and colour',
        intro: 'On the Velvet canvas, x grows from left to right and y grows from top to bottom.',
        concept: 'Combine "make the background", "set the fill colour to", and "draw a circle at x, y with radius r".',
        example: `make the background black\nset the fill colour to pink\ndraw a circle at 280, 200 with radius 60`,
        exercisePrompt: 'Draw a circle on a dark background using "make the background" and "draw a circle".',
        starterCode: `make the background "#140F13"\nset the fill colour to "#C995AA"\n`,
        hints: ['draw a circle at 280, 200 with radius 50'],
        validateExercise: (res) => {
          const hasBg = res.graphicsCommands.some(c => c.type === 'background');
          const hasCircle = res.graphicsCommands.some(c => c.type === 'circle');
          const ok = hasBg && hasCircle;
          return { passed: ok, feedback: ok ? 'Your artwork rendered on the canvas!' : 'Include both a background and a circle command.' };
        },
        challengePrompt: 'Use a loop to draw at least 5 circles across the canvas.',
        challengeStarter: `make the background "#140F13"\nset the fill colour to "#D7B477"\n`,
        validateChallenge: (res) => {
          const circles = res.graphicsCommands.filter(c => c.type === 'circle').length;
          const ok = circles >= 5;
          return { passed: ok, feedback: ok ? `Rendered ${circles} circles in a pattern!` : 'Draw at least 5 circles.' };
        }
      },
      {
        id: 'c10-l2',
        title: 'Rotations and generative symmetry',
        intro: 'Combining move, rotate, and loops unlocks mandalas and geometric art.',
        concept: '"move by 280, 200" moves the canvas origin to the centre, and "rotate by 30 degrees" turns the brush each step.',
        example: `make the background "#140F13"\nmove by 280, 200\nset the stroke colour to "#F2E8DA"\nno fill\nrepeat 12 times\n  draw a circle at 40, 0 with radius 35\n  rotate by 30 degrees\nend`,
        exercisePrompt: 'Draw at least 6 rotated shapes around the centre using "move by" and "rotate by".',
        starterCode: `make the background "#140F13"\nmove by 280, 200\nset the stroke colour to "#C995AA"\nno fill\n`,
        hints: ['repeat 8 times', 'draw a circle at 50, 0 with radius 30', 'rotate by 45 degrees'],
        validateExercise: (res) => {
          const rotates = res.graphicsCommands.filter(c => c.type === 'rotate').length;
          const shapes = res.graphicsCommands.filter(c => ['circle', 'rect', 'line', 'polygon'].includes(c.type)).length;
          const ok = rotates >= 6 && shapes >= 6;
          return { passed: ok, feedback: ok ? 'Beautiful radial symmetry!' : 'Rotate and draw at least 6 shapes inside a loop.' };
        },
        challengePrompt: 'Draw a rectangle and a line of text together on the canvas.',
        challengeStarter: `make the background "#1D151B"\n`,
        validateChallenge: (res) => {
          const hasRect = res.graphicsCommands.some(c => c.type === 'rect');
          const hasText = res.graphicsCommands.some(c => c.type === 'text');
          const ok = hasRect && hasText;
          return { passed: ok, feedback: ok ? 'Card artwork complete!' : 'Draw both a rectangle and text.' };
        }
      }
    ]
  },
  {
    chapter: 11,
    title: 'Interactive programs',
    summary: 'Listen to user replies with ask, animate frames, and react to keyboard/pointer events.',
    lessons: [
      {
        id: 'c11-l1',
        title: 'Conversations with ask',
        intro: 'Interactive programs respond to choices made by the person using them.',
        concept: 'Use ask "Question?" as answer to pause cleanly, capture input, and decide what happens next.',
        example: `ask "What is your name?" as user\nsay "Welcome, " + user`,
        exercisePrompt: 'Ask for a secret word with ask and respond with "Access granted" if it equals "velvet", otherwise "Try again".',
        starterCode: `ask "Enter password:" as word\n`,
        presetInputs: ['velvet'],
        hints: ['if lowercase(trim(word)) == "velvet"'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === 'Access granted');
          return { passed: ok, feedback: ok ? 'Automated test entered "velvet" and got "Access granted"!' : 'Check the asked word against "velvet" and print "Access granted".' };
        },
        challengePrompt: 'Ask for two numbers, convert them with to_number(...), and print their sum.',
        challengeStarter: `ask "First number:" as a\nask "Second number:" as b\n`,
        presetInputs: ['14', '28'],
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === '42');
          return { passed: ok, feedback: ok ? '14 + 28 = 42!' : 'With test inputs "14" and "28", output 42.' };
        }
      },
      {
        id: 'c11-l2',
        title: 'Animation loops with every frame',
        intro: 'Animation is simply drawing a slightly changed scene many times per second.',
        concept: 'Place drawing code inside "every frame ... end" and update position variables each frame.',
        example: `remember 50 as x\nevery frame\n  make the background "#140F13"\n  set the fill colour to "#C995AA"\n  draw a circle at x, 200 with radius 25\n  add 2 to x\nend`,
        exercisePrompt: 'Write an animation using "every frame" that draws a shape whose x position updates.',
        starterCode: `remember 40 as x\nevery frame\n  make the background "#140F13"\n  set the fill colour to "#A7C4A0"\n  draw a circle at x, 200 with radius 20\n  add 3 to x\nend`,
        hints: ['Make sure "every frame" closes with "end".'],
        validateExercise: (res) => {
          const ok = res.hasEventHandlers === true;
          return { passed: ok, feedback: ok ? 'Animation loop registered! Run it in Creative to watch it move.' : 'Include an "every frame ... end" block.' };
        },
        challengePrompt: 'Add a "when canvas is clicked" handler that prints "Clicked!" or draws a circle.',
        challengeStarter: `make the background "#140F13"\nwhen canvas is clicked\n  say "Clicked!"\nend`,
        validateChallenge: (res) => {
          const ok = res.hasEventHandlers === true;
          return { passed: ok, feedback: ok ? 'Click handler registered cleanly!' : 'Include a "when canvas is clicked ... end" block.' };
        }
      }
    ]
  },
  {
    chapter: 12,
    title: 'Independent projects',
    summary: 'Combine variables, lists, functions, loops, and creativity into complete mini-applications.',
    lessons: [
      {
        id: 'c12-l1',
        title: 'Building a Grade Analyser',
        intro: 'Combine lists, loops, functions, and conditions into a real utility.',
        concept: 'Break the problem into steps: store scores, compute sum/average with a function, and classify the result.',
        example: `define average with items\n  return sum_list(items) / length of items\nend\nsay average([80, 90, 100])`,
        exercisePrompt: 'Define a function average(items) and print the average of [70, 80, 90, 100] (which is 85).',
        starterCode: `remember [70, 80, 90, 100] as grades\n`,
        hints: ['sum_list(items) / length of items'],
        validateExercise: (res) => {
          const ok = res.output.some(l => l.trim() === '85');
          return { passed: ok, feedback: ok ? 'Average computed accurately as 85!' : 'Define average(items) and print 85.' };
        },
        challengePrompt: 'Print "Honours" if the average is >= 85, otherwise "Completed".',
        challengeStarter: `remember [70, 80, 90, 100] as grades\n`,
        validateChallenge: (res) => {
          const ok = res.output.some(l => l.trim() === 'Honours');
          return { passed: ok, feedback: ok ? 'Honours achieved — ready for independent projects!' : 'Output "Honours".' };
        }
      },
      {
        id: 'c12-l2',
        title: 'Capstone: Your own Velvet creation',
        intro: 'Design a small project of your choice — a game, quiz, calculator, or artwork.',
        concept: 'Use functions to keep your code readable, lists for collections, and Velvet Lens to verify every step.',
        example: `# Mini Word Counter\nremember "Code in your own words" as sentence\nremember split(sentence, " ") as words\nsay "Word count: " + (length of words)`,
        exercisePrompt: 'Write a program with at least one function and one loop that produces at least 3 lines of output.',
        starterCode: `# Capstone Exercise\n`,
        hints: ['Define a helper function with "define"', 'Call it inside a "repeat" or "for each" loop.'],
        validateExercise: (res, src) => {
          const hasFn = /\b(define|function)\b/i.test(src);
          const hasLoop = /\b(repeat|while|for|count)\b/i.test(src);
          const ok = hasFn && hasLoop && res.output.length >= 3;
          return {
            passed: ok,
            feedback: ok ? 'Capstone complete! You have mastered Velvet foundations.' : 'Include a function, a loop, and at least 3 output lines.'
          };
        },
        challengePrompt: 'Save or export your favourite creation as a .vlt file from Velvet Studio!',
        challengeStarter: `# Your open-ended Velvet showcase\nsay "Made with velvet."`,
        validateChallenge: (res) => {
          const ok = res.output.length >= 1;
          return { passed: ok, feedback: ok ? 'Bravo — keep exploring in Studio and Creative!' : 'Print at least one line.' };
        }
      }
    ]
  }
];

function findVar(res, name) {
  for (const scope of res.variables || []) {
    const found = scope.entries.find(e => e.name === name);
    if (found) return found.value;
  }
  return undefined;
}
