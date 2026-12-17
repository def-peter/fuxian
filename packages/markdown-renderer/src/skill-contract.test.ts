import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './index';

const skillRoot = new URL('../../../skills/fuxian-diagram/', import.meta.url);
const guideExamples = readdirSync(skillRoot, { recursive: true, encoding: 'utf8' })
  .filter((path) => path.endsWith('.md'))
  .sort()
  .flatMap((path) => {
    const guide = readFileSync(new URL(path.replaceAll('\\', '/'), skillRoot), 'utf8');
    return [
      ...guide.matchAll(/^```(mermaid|plantuml|vega-lite|infographic)\n([\s\S]*?)^```$/gmu),
    ].map(([markdown, kind, source], index) => ({
      path,
      index: index + 1,
      markdown,
      kind,
      source,
    }));
  });

describe('Fuxian diagram authoring skill contract', () => {
  it.each(guideExamples)(
    'recognizes the complete example $index in $path',
    ({ markdown, kind, source }) => {
      const tasks = renderMarkdown({ source: markdown }).renderTasks;

      expect(tasks).toHaveLength(1);
      expect(tasks[0]?.kind).toBe(kind);
      expect(tasks[0]?.source.trim()).toBe(source?.trim());
    },
  );

  it('includes a working Markdown fence for each supported diagram engine', () => {
    expect(new Set(guideExamples.map(({ kind }) => kind))).toEqual(
      new Set(['mermaid', 'plantuml', 'vega-lite', 'infographic']),
    );
  });

  it('recognizes the puml alias for the published PlantUML example', () => {
    const example = guideExamples.find(({ kind }) => kind === 'plantuml');
    expect.assert(example);
    const source = example.markdown.replace('```plantuml', '```puml');

    expect(renderMarkdown({ source }).renderTasks).toMatchObject([
      { kind: 'plantuml', source: example.source },
    ]);
  });

  it.each(['d2', 'markmap', 'vega'])('leaves %s blocks as ordinary code', (language) => {
    const source = ['```' + language, 'example', '```'].join('\n');
    expect(renderMarkdown({ source }).renderTasks).toEqual([]);
  });
});
