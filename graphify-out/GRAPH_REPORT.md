# Graph Report - frontend  (2026-12-03)

## Corpus Check
- 10 files · ~2,556 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 1 file(s) not represented in the graph (top: (none) 1)

## Summary
- 79 nodes · 88 edges · 18 communities (7 shown, 11 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- compilerOptions
- layout.tsx
- dependencies
- devDependencies
- scripts
- package.json
- tailwindcss
- .eslintrc.json
- next.config.mjs
- postcss.config.mjs
- eslint@^9.0.0
- eslint-config-next@^15.0.0
- postcss@^8.0.0
- @tailwindcss/postcss@^4.3.5
- @types/react@^19.0.0
- @types/react-dom@^19.0.0
- typescript@^5.0.0

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `scripts` - 5 edges
3. `next` - 4 edges
4. `Home()` - 3 edges
5. `react` - 3 edges
6. `tailwindcss` - 3 edges
7. `chooseIndex()` - 2 edges
8. `drawName()` - 2 edges
9. `eslint@^9.0.0` - 2 edges
10. `eslint` - 2 edges

## Surprising Connections (you probably didn't know these)
- `next@^15.0.0` --declares--> `next`  [EXTRACTED]
  package.json → package.json  _Bridges community 1 → community 3_

## Import Cycles
- None detected.

## Communities (18 total, 11 thin omitted)

### Community 0 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 1 - "layout.tsx"
Cohesion: 0.20
Nodes (6): inter, metadata, chooseIndex(), Home(), drawName(), next

### Community 3 - "dependencies"
Cohesion: 0.33
Nodes (6): dependencies, next@^15.0.0, react@^19.0.0, react-dom@^19.0.0, react, react-dom

### Community 4 - "devDependencies"
Cohesion: 0.40
Nodes (5): devDependencies, autoprefixer@^10.0.0, @types/node@^20.0.0, autoprefixer, @types/node

### Community 5 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 6 - "package.json"
Cohesion: 0.50
Nodes (3): name, private, version

### Community 7 - "tailwindcss"
Cohesion: 0.50
Nodes (3): tailwindcss@^4.0.0, tailwindcss, config

## Knowledge Gaps
- **1 isolated node(s):** `next/core-web-vitals`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 38 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `layout.tsx` to `dependencies`, `package.json`?**
  _High betweenness centrality (0.108) - this node is a cross-community bridge._
- **What connects `next/core-web-vitals` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
- **Why does `devDependencies` connect `devDependencies` to `package.json`, `tailwindcss`, `eslint@^9.0.0`, `eslint-config-next@^15.0.0`, `postcss@^8.0.0`, `@tailwindcss/postcss@^4.3.5`, `@types/react@^19.0.0`, `@types/react-dom@^19.0.0`, `typescript@^5.0.0`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._