# Velvet Language Specification (v0.1.0)

## 1. Comments & Strings
- Comments begin with `#` and run to the end of the line.
- Text strings support straight (`"..."`, `'...'`) and curly (`“...”`, `‘...’`) quotes with `\n`, `\t`, `\\`, `\"` escapes.

## 2. Reserved Words
`if`, `otherwise`, `else`, `end`, `repeat`, `while`, `until`, `for`, `each`, `every`, `define`, `function`, `return`, `break`, `continue`, `remember`, `store`, `save`, `keep`, `set`, `let`, `say`, `print`, `display`, `ask`, `and`, `or`, `not`, `true`, `false`, `yes`, `no`, `nothing`, `null`, `empty`.

## 3. Data Types & Indexing
- `number`: IEEE-754 finite numbers (`42`, `-3.5`).
- `text`: UTF-16 strings.
- `boolean`: `true`/`yes`, `false`/`no`.
- `list`: Ordered, 1-based indexed collections (`[10, 20, 30]`). `item 1 of list` and `list[1]` both refer to the first item.
- `nothing`: `nothing` / `null` / `empty`.

## 4. Statements
- **Output**: `say <expr>`, `print <expr>`, `display <expr>`, `write <expr>`
- **Declare / Assign**: `remember <expr> as <name>`, `store <expr> as <name>`, `let <name> be <expr>`, `set <name> to <expr>`, `change <name> to <expr>`
- **Update**: `add <expr> to <name>`, `increase <name> by <expr>`, `subtract <expr> from <name>`, `decrease <name> by <expr>`, `multiply <name> by <expr>`, `divide <name> by <expr>`
- **Input**: `ask <prompt> as <name>`
- **Conditions**: `if <cond> ... [otherwise if <cond> ...] [otherwise ...] end`
- **Loops**: `repeat <n> times ... end`, `while <cond> ... end`, `repeat while <cond> ... end`, `repeat until <cond> ... end`, `for each <var> in <list> ... end`, `count from <start> to <end> [by <step>] as <var> ... end`, `break` / `stop loop`, `continue` / `skip`
- **Functions**: `define <name> [with <p1>, <p2>] ... return <expr> ... end`
- **Lists**: `add <val> to <list>`, `append <val> to <list>`, `remove <val> from <list>`, `remove item <idx> from <list>`, `set item <idx> of <list> to <val>`
- **Creative Graphics**: `set canvas size to <w> by <h>`, `make the background <c>`, `clear canvas`, `set fill colour to <c>`, `set stroke colour to <c>`, `set stroke width to <n>`, `no fill`, `no stroke`, `draw a circle at <x>, <y> with radius <r>`, `draw a rectangle at <x>, <y> with width <w> and height <h>`, `draw a square at <x>, <y> with size <s>`, `draw a line from <x1>, <y1> to <x2>, <y2>`, `draw a polygon with <points>`, `draw text <str> at <x>, <y> [with size <s>]`, `move by <dx>, <dy>`, `rotate by <deg> [degrees]`, `scale by <sx> [, <sy>]`, `reset transform`, `every frame ... end`, `when canvas is clicked ... end`, `when pointer moves ... end`, `when any key is pressed ... end`, `when key <k> is pressed ... end`.

## 5. Runtime Safeguards
- Maximum steps per run: `100,000`
- Maximum recursion depth: `120`
- Maximum output lines: `2,000`
- Maximum list length: `10,000`
- Maximum trace history steps: `1,500`
