import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const electronPath = require('electron') as string;
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const desktopAppPath = resolve(repositoryRoot, 'apps/desktop');
const sourceDocumentPath = resolve(repositoryRoot, 'fixtures/basic.md');
const showcaseDocumentPath = resolve(repositoryRoot, 'fixtures/showcase.md');
const disposablePreferencesFiles = new Set<string>();
const disposableSessionFiles = new Set<string>();

interface LaunchDesktopOptions {
  commandLineSourcePaths?: string[];
  locateSourcePath?: string;
  preferencesFilePath?: string;
  sessionFilePath?: string;
}

const launchDesktop = async (
  sourcePath: string | string[],
  options: LaunchDesktopOptions = {},
): Promise<ElectronApplication> => {
  const sessionFilePath =
    options.sessionFilePath ?? join(tmpdir(), `fuxian-e2e-session-${randomUUID()}.json`);
  if (!options.sessionFilePath) {
    disposableSessionFiles.add(sessionFilePath);
  }
  const preferencesFilePath =
    options.preferencesFilePath ?? join(tmpdir(), `fuxian-e2e-preferences-${randomUUID()}.json`);
  if (!options.preferencesFilePath) {
    disposablePreferencesFiles.add(preferencesFilePath);
  }
  return electron.launch({
    executablePath: electronPath,
    args: [desktopAppPath, ...(options.commandLineSourcePaths ?? [])],
    env: {
      ...process.env,
      ...(options.locateSourcePath
        ? { FUXIAN_E2E_LOCATE_SOURCE_DOCUMENT: options.locateSourcePath }
        : {}),
      FUXIAN_E2E_PREFERENCES_FILE: preferencesFilePath,
      FUXIAN_E2E_SESSION_FILE: sessionFilePath,
      FUXIAN_E2E_SOURCE_DOCUMENT: typeof sourcePath === 'string' ? sourcePath : sourcePath[0],
      FUXIAN_E2E_SOURCE_DOCUMENTS: JSON.stringify(
        typeof sourcePath === 'string' ? [sourcePath] : sourcePath,
      ),
      NODE_ENV: 'test',
    },
  });
};

test.afterAll(async () => {
  await Promise.all([
    ...[...disposablePreferencesFiles, ...disposableSessionFiles].map((path) =>
      rm(path, { force: true }),
    ),
    ...[...disposableSessionFiles].map((path) =>
      rm(`${path}.user-data`, { force: true, recursive: true, maxRetries: 5, retryDelay: 200 }),
    ),
  ]);
});

test('reorders open documents from the row without activating them or changing session state', async () => {
  test.setTimeout(60_000);
  const directory = await mkdtemp(join(tmpdir(), 'fuxian-e2e-reorder-'));
  const files = ['first.md', 'second.md', 'third.md'].map((name) => join(directory, name));
  const sessionFilePath = join(directory, 'document-session.json');
  await Promise.all(files.map((path) => writeFile(path, `# ${basename(path)}\n\nContent`)));
  const paths = await Promise.all(files.map((path) => realpath(path)));
  let electronApp = await launchDesktop(paths, { sessionFilePath });

  try {
    let window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    const sidebar = window.getByRole('complementary', { name: '文档会话' });
    const rows = sidebar.locator('[data-open-document-row]');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toHaveAttribute('data-open-document-row', paths[0]!);
    await expect
      .poll(async () => {
        try {
          return JSON.parse(await readFile(sessionFilePath, 'utf8'));
        } catch {
          return undefined;
        }
      })
      .toMatchObject({
        activeDocumentPath: paths[0],
        openDocuments: paths.map((path) => ({ path })),
      });
    const original = JSON.parse(await readFile(sessionFilePath, 'utf8')) as {
      activeDocumentPath: string;
      openDocuments: Array<{ path: string; readingPosition: unknown }>;
      recentDocuments: unknown[];
    };

    const source = await sidebar
      .getByRole('button', { exact: true, name: 'first.md' })
      .boundingBox();
    const last = await rows.nth(2).boundingBox();
    if (!source || !last) throw new Error('Document drag geometry is unavailable.');
    await window.mouse.move(source.x + 65, source.y + source.height / 2);
    await window.mouse.down();
    await window.mouse.move(last.x + 18, last.y + last.height * 0.75, { steps: 10 });
    await expect(sidebar.getByRole('button', { exact: true, name: 'first.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await window.mouse.up();
    await expect(rows.nth(0)).toHaveAttribute('data-open-document-row', paths[1]!);
    await expect(rows.nth(1)).toHaveAttribute('data-open-document-row', paths[2]!);
    await expect(rows.nth(2)).toHaveAttribute('data-open-document-row', paths[0]!);
    await expect(sidebar.getByRole('button', { exact: true, name: 'first.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await window.mouse.move(900, 400);
    const secondName = sidebar.getByRole('button', { exact: true, name: 'second.md' });
    await secondName.focus();
    expect(await rows.nth(0).evaluate((row) => row.matches(':hover'))).toBe(false);
    expect(await secondName.evaluate((button) => button === document.activeElement)).toBe(true);
    const secondClose = sidebar.getByRole('button', { name: '关闭“second.md”' });
    await expect
      .poll(() => secondClose.evaluate((button) => getComputedStyle(button).opacity))
      .toBe('0');
    await window.keyboard.press('Tab');
    await expect(secondClose).toBeFocused();
    await expect
      .poll(() => secondClose.evaluate((button) => getComputedStyle(button).opacity))
      .toBe('1');
    await secondName.focus();
    await secondName.hover();
    await expect
      .poll(() => secondClose.evaluate((button) => getComputedStyle(button).opacity))
      .toBe('1');
    await window.mouse.move(900, 400);
    await expect
      .poll(() => secondClose.evaluate((button) => getComputedStyle(button).opacity))
      .toBe('0');
    await expect
      .poll(async () => {
        const persisted = JSON.parse(await readFile(sessionFilePath, 'utf8')) as typeof original;
        return persisted.openDocuments.map(({ path }) => path);
      })
      .toEqual([paths[1], paths[2], paths[0]]);
    const reordered = JSON.parse(await readFile(sessionFilePath, 'utf8')) as typeof original;
    expect(reordered.activeDocumentPath).toBe(original.activeDocumentPath);
    expect(reordered.recentDocuments).toEqual(original.recentDocuments);

    const blankSpace = await rows.nth(0).boundingBox();
    if (!blankSpace) throw new Error('Document row geometry is unavailable.');
    await rows.nth(0).dragTo(rows.nth(1), {
      sourcePosition: { x: blankSpace.width - 36, y: blankSpace.height / 2 },
      targetPosition: { x: 18, y: 30 },
    });
    await expect(rows.nth(0)).toHaveAttribute('data-open-document-row', paths[2]!);
    await rows.nth(0).dragTo(rows.nth(1), { targetPosition: { x: 18, y: 30 } });
    await expect(rows.nth(0)).toHaveAttribute('data-open-document-row', paths[1]!);

    await rows.nth(0).dragTo(sidebar.getByRole('button', { name: /最近查看/ }), {
      sourcePosition: { x: 12, y: 18 },
    });
    await expect(rows.nth(0)).toHaveAttribute('data-open-document-row', paths[1]!);
    await expect(rows.nth(1)).toHaveAttribute('data-open-document-row', paths[2]!);

    await sidebar.getByRole('button', { name: '关闭“second.md”' }).dragTo(rows.nth(2));
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toHaveAttribute('data-open-document-row', paths[1]!);

    const handle = await rows
      .nth(0)
      .getByRole('button', { exact: true, name: 'second.md' })
      .boundingBox();
    const destination = await rows.nth(2).boundingBox();
    if (!handle || !destination) throw new Error('Document drag geometry is unavailable.');
    await window.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await window.mouse.down({ button: 'right' });
    await window.mouse.move(destination.x + 18, destination.y + destination.height / 2, {
      steps: 8,
    });
    await window.mouse.up({ button: 'right' });
    await window.keyboard.press('Escape');
    await expect(rows.nth(0)).toHaveAttribute('data-open-document-row', paths[1]!);

    await sidebar.getByRole('button', { exact: true, name: 'second.md' }).click();
    await expect(sidebar.getByRole('button', { exact: true, name: 'second.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await sidebar.getByRole('button', { exact: true, name: 'first.md' }).click();

    await electronApp.close();
    electronApp = await launchDesktop(paths, { sessionFilePath });
    window = await electronApp.firstWindow();
    await expect(
      window
        .getByRole('complementary', { name: '文档会话' })
        .locator('[data-open-document-row]')
        .nth(0),
    ).toHaveAttribute('data-open-document-row', paths[1]!);
    await window.getByRole('button', { name: '关闭“third.md”' }).click();
    await expect(
      window
        .getByRole('complementary', { name: '文档会话' })
        .getByRole('button', { exact: true, name: 'third.md' })
        .locator('..'),
    ).not.toHaveAttribute('draggable', 'true');
  } finally {
    await electronApp.close();
    await rm(directory, { force: true, recursive: true, maxRetries: 5, retryDelay: 200 });
  }
});

test('restores open-document order, active document, and reading position after restart', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'fuxian-e2e-restart-'));
  const sessionFilePath = join(temporaryDirectory, 'document-session.json');
  const launchOptions = { sessionFilePath };
  let electronApp = await launchDesktop([sourceDocumentPath, showcaseDocumentPath], launchOptions);

  try {
    let window = await electronApp.firstWindow();
    await window.setViewportSize({ height: 900, width: 1_440 });
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    const session = window.getByRole('complementary', { name: '文档会话' });
    await session.getByRole('button', { exact: true, name: 'showcase.md' }).click();
    await window
      .getByRole('complementary', { name: '大纲' })
      .getByRole('button', { name: '本地资源' })
      .click();
    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');
    await expect
      .poll(() =>
        finishedDocument
          .getByRole('heading', { name: '本地资源' })
          .evaluate((heading) => Math.round(heading.getBoundingClientRect().top)),
      )
      .toBeLessThan(40);
    await expect
      .poll(async () => {
        try {
          const persisted = JSON.parse(await readFile(sessionFilePath, 'utf8')) as {
            activeDocumentPath?: string;
            openDocuments: Array<{
              path: string;
              readingPosition: { headingId?: string; relativeProgress: number };
            }>;
          };
          const showcase = persisted.openDocuments.find(
            (document) => document.path === showcaseDocumentPath,
          );
          return {
            activeDocumentPath: persisted.activeDocumentPath,
            headingId: showcase?.readingPosition.headingId,
            paths: persisted.openDocuments.map(({ path }) => path),
            progressed: (showcase?.readingPosition.relativeProgress ?? 0) > 0,
          };
        } catch {
          return undefined;
        }
      })
      .toMatchObject({
        activeDocumentPath: showcaseDocumentPath,
        paths: [sourceDocumentPath, showcaseDocumentPath],
        progressed: true,
      });

    await electronApp.close();
    electronApp = await launchDesktop(sourceDocumentPath, launchOptions);
    window = await electronApp.firstWindow();
    const restoredSession = window.getByRole('complementary', { name: '文档会话' });
    await expect(
      restoredSession.getByRole('button', { exact: true, name: 'showcase.md' }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      restoredSession.getByRole('button', { name: /^(basic|showcase)\.md$/ }),
    ).toHaveText(['basic.md', 'showcase.md']);
    const restoredDocument = window.frameLocator('iframe[data-finished-document="active"]');
    await expect
      .poll(() => restoredDocument.locator('body').evaluate(() => Math.round(globalThis.scrollY)))
      .toBeGreaterThan(100);
  } finally {
    await electronApp.close();
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
});

test('removes missing open and recent documents while restoring a session', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'fuxian-e2e-recovery-'));
  const sessionFilePath = join(temporaryDirectory, 'document-session.json');
  const missingOpenPath = join(temporaryDirectory, 'missing-open.md');
  const missingRecentPath = join(temporaryDirectory, 'missing-recent.md');
  const reference = (path: string) => ({
    lastOpenedAt: Date.now(),
    name: basename(path),
    path,
    readingPosition: { headingOffset: 0, relativeProgress: 0 },
  });
  await writeFile(
    sessionFilePath,
    JSON.stringify({
      activeDocumentPath: missingOpenPath,
      openDocuments: [reference(sourceDocumentPath), reference(missingOpenPath)],
      recentDocuments: [reference(missingRecentPath)],
      version: 1,
    }),
  );
  const electronApp = await launchDesktop(sourceDocumentPath, {
    sessionFilePath,
  });

  try {
    const window = await electronApp.firstWindow();
    const session = window.getByRole('complementary', { name: '文档会话' });
    await expect(
      window
        .frameLocator('iframe[data-finished-document="active"]')
        .getByRole('heading', { name: 'A finished document' }),
    ).toBeVisible();
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(session.getByText('missing-open.md', { exact: true })).toHaveCount(0);
    await expect(session.getByText('missing-recent.md', { exact: true })).toHaveCount(0);
    await expect
      .poll(async () => {
        const persisted = JSON.parse(await readFile(sessionFilePath, 'utf8')) as {
          openDocuments: Array<{ path: string }>;
          recentDocuments: Array<{ path: string }>;
        };
        return {
          open: persisted.openDocuments.map(({ path }) => path),
          recent: persisted.recentDocuments.map(({ path }) => path),
        };
      })
      .toEqual({ open: [sourceDocumentPath], recent: [] });
  } finally {
    await electronApp.close();
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
});

for (const beforeRegistration of [false, true]) {
  test(`removes a source document from the session when it is deleted ${beforeRegistration ? 'before watch registration' : 'on disk'}`, async () => {
    const temporaryDirectory = await realpath(
      await mkdtemp(join(tmpdir(), 'fuxian-e2e-deleted-source-')),
    );
    const sessionFilePath = join(temporaryDirectory, 'document-session.json');
    const deletedPath = join(temporaryDirectory, 'deleted.md');
    await writeFile(deletedPath, '# Temporary document\n\nThis file will be deleted.');
    const electronApp = await launchDesktop(deletedPath, { sessionFilePath });

    try {
      const window = await electronApp.firstWindow();
      await window.getByRole('button', { name: '打开 Markdown' }).click();
      const session = window.getByRole('complementary', { name: '文档会话' });
      await expect(session.getByRole('button', { exact: true, name: 'deleted.md' })).toBeVisible();

      if (beforeRegistration) {
        await expect(
          window.frameLocator('iframe').getByRole('heading', { name: 'Temporary document' }),
        ).toBeVisible();
        // Exercise the public registration API with an already-authorized path,
        // but no active watch that could observe the deletion for us.
        await window.evaluate(() => window.fuxian.configureOpenDocumentWatches({ documents: [] }));
      }
      await rm(deletedPath);
      if (beforeRegistration) {
        await window.evaluate(
          (path) =>
            window.fuxian.configureOpenDocumentWatches({
              activePath: path,
              documents: [{ path, resourceUrls: [] }],
            }),
          deletedPath,
        );
      }

      await expect(session.getByText('deleted.md', { exact: true })).toHaveCount(0, {
        timeout: 10_000,
      });
      await expect(window.getByRole('heading', { name: '浮现' })).toBeVisible();
      await expect
        .poll(async () => {
          const persisted = JSON.parse(await readFile(sessionFilePath, 'utf8')) as {
            openDocuments: Array<{ path: string }>;
            recentDocuments: Array<{ path: string }>;
          };
          return [persisted.openDocuments.length, persisted.recentDocuments.length];
        })
        .toEqual([0, 0]);
    } finally {
      await electronApp.close();
      await rm(temporaryDirectory, { force: true, recursive: true });
    }
  });
}

test('removes old paths when a source file or its directory is renamed', async () => {
  const temporaryDirectory = await realpath(await mkdtemp(join(tmpdir(), 'fuxian-e2e-renamed-')));
  const nestedDirectory = join(temporaryDirectory, 'original-directory');
  const renamedFilePath = join(temporaryDirectory, 'renamed-file.md');
  const nestedSourcePath = join(nestedDirectory, 'nested.md');
  await mkdir(nestedDirectory);
  await writeFile(renamedFilePath, '# File rename');
  await writeFile(nestedSourcePath, '# Directory rename');
  const electronApp = await launchDesktop([renamedFilePath, nestedSourcePath]);

  try {
    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    const session = window.getByRole('complementary', { name: '文档会话' });
    await expect(
      session.getByRole('button', { exact: true, name: 'renamed-file.md' }),
    ).toBeVisible();
    await expect(session.getByRole('button', { exact: true, name: 'nested.md' })).toBeVisible();

    await rename(renamedFilePath, join(temporaryDirectory, 'new-name.md'));
    await rename(nestedDirectory, join(temporaryDirectory, 'renamed-directory'));

    await expect(session.getByText('renamed-file.md', { exact: true })).toHaveCount(0, {
      timeout: 10_000,
    });
    await expect(session.getByText('nested.md', { exact: true })).toHaveCount(0, {
      timeout: 10_000,
    });
  } finally {
    await electronApp.close();
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
});

test('removes a stale recent document when reopening discovers it is missing', async () => {
  const temporaryDirectory = await realpath(
    await mkdtemp(join(tmpdir(), 'fuxian-e2e-stale-recent-')),
  );
  const stalePath = join(temporaryDirectory, 'stale.md');
  await writeFile(stalePath, '# Stale recent document');
  const electronApp = await launchDesktop(stalePath);

  try {
    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    const session = window.getByRole('complementary', { name: '文档会话' });
    await session.getByRole('button', { name: '关闭“stale.md”' }).click();
    await expect(session.getByRole('button', { exact: true, name: 'stale.md' })).toBeVisible();
    await rm(stalePath);

    await session.getByRole('button', { exact: true, name: 'stale.md' }).click();

    await expect(session.getByText('stale.md', { exact: true })).toHaveCount(0, {
      timeout: 10_000,
    });
    await expect(window.getByRole('heading', { name: '浮现' })).toBeVisible();
  } finally {
    await electronApp.close();
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
});

test('a reader can open a source document from the start view', async () => {
  const electronApp = await launchDesktop(sourceDocumentPath);

  try {
    const window = await electronApp.firstWindow();

    const startView = window.getByRole('main');
    const startTitle = window.getByRole('heading', { name: '浮现' });
    const slogan = window.getByText('让内容精彩浮现，让 Markdown 值得阅读。');
    const dropHint = window.getByText('或直接拖入文件');
    const openButton = window.getByRole('button', { name: '打开 Markdown' });
    const startActions = openButton.locator('..');
    const newButton = startActions.getByRole('button', { name: '新建 Markdown', exact: true });
    await expect(startTitle).toBeVisible();
    await expect(slogan).toBeVisible();
    await expect(dropHint).toBeVisible();
    await expect(newButton).toBeVisible();

    const [startViewBox, brandBox, sloganBox, actionsBox, openButtonBox, dropHintBox] =
      await Promise.all([
        startView.boundingBox(),
        startTitle.locator('..').boundingBox(),
        slogan.boundingBox(),
        startActions.boundingBox(),
        openButton.boundingBox(),
        dropHint.boundingBox(),
      ]);
    if (!startViewBox || !brandBox || !sloganBox || !actionsBox || !openButtonBox || !dropHintBox) {
      throw new Error('The start view was not measurable.');
    }
    const startViewCenter = startViewBox.x + startViewBox.width / 2;
    for (const elementBox of [brandBox, sloganBox, actionsBox, dropHintBox]) {
      expect(elementBox.x + elementBox.width / 2).toBeCloseTo(startViewCenter, 0);
    }
    expect(openButtonBox.y - (sloganBox.y + sloganBox.height)).toBeGreaterThanOrEqual(35);

    await openButton.click();

    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');
    await expect(
      finishedDocument.getByRole('heading', { level: 1, name: 'A finished document' }),
    ).toBeVisible();

    await expect(
      finishedDocument.getByText('Fuxian turns source text into something ready to read.'),
    ).toBeVisible();
    await expect(finishedDocument.getByRole('listitem')).toHaveText([
      'Clear structure',
      'Focused presentation',
    ]);
  } finally {
    await electronApp.close();
  }
});

test('a reader can manage multiple open and recent documents without duplicates', async () => {
  // Opening and rendering several documents must leave time for Electron to exit on Windows CI.
  test.setTimeout(60_000);
  const equivalentSourceDocumentPath = `${resolve(repositoryRoot, 'fixtures')}/../fixtures/basic.md`;
  const electronApp = await launchDesktop([
    sourceDocumentPath,
    equivalentSourceDocumentPath,
    showcaseDocumentPath,
  ]);

  try {
    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();

    const session = window.getByRole('complementary', { name: '文档会话' });
    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(session.getByRole('button', { exact: true, name: 'showcase.md' })).toBeVisible();
    await expect(
      finishedDocument.getByRole('heading', { level: 1, name: 'A finished document' }),
    ).toBeVisible();

    const openSection = session.getByRole('button', { name: /正在查看/ });
    const recentSection = session.getByRole('button', { name: /最近查看/ });
    await openSection.click();
    await expect(openSection).toHaveAttribute('aria-expanded', 'false');
    await expect(recentSection).toHaveAttribute('aria-expanded', 'true');
    await openSection.click();

    await session.getByRole('button', { exact: true, name: 'basic.md' }).hover();
    await expect(window.getByRole('tooltip')).toContainText(sourceDocumentPath);

    await session.getByRole('button', { exact: true, name: 'showcase.md' }).click();
    await expect(
      finishedDocument.getByRole('heading', { name: '浮现 Fuxian 富文档展示' }),
    ).toBeVisible();

    await session.getByRole('button', { name: '打开文档' }).click();
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toHaveCount(1);
    await expect(session.getByRole('button', { exact: true, name: 'showcase.md' })).toHaveCount(1);
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await session.getByRole('button', { name: '关闭“basic.md”' }).click();
    await expect(session.getByRole('button', { exact: true, name: 'showcase.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toBeVisible();
    await session.getByRole('button', { exact: true, name: 'basic.md' }).click();
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await session.getByRole('button', { name: '关闭“basic.md”' }).click();
    await finishedDocument.locator('body').evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect
      .poll(() => finishedDocument.locator('body').evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
    await session.getByRole('button', { name: '关闭“showcase.md”' }).click();
    const startView = window.getByRole('main');
    await expect(startView.getByRole('heading', { name: '最近查看' })).toBeVisible();
    await expect(startView.getByRole('button', { exact: true, name: 'basic.md' })).toBeVisible();
    await expect(startView.getByRole('button', { exact: true, name: 'showcase.md' })).toBeVisible();
    await startView.getByRole('button', { name: '移除“basic.md”的查看记录' }).click();
    await expect(startView.getByRole('button', { exact: true, name: 'basic.md' })).toHaveCount(0);
    await expect(readFile(sourceDocumentPath, 'utf8')).resolves.toContain('A finished document');
    await startView.getByRole('button', { exact: true, name: 'showcase.md' }).click();
    await expect(
      finishedDocument.getByRole('heading', { name: '浮现 Fuxian 富文档展示' }),
    ).toBeVisible({ timeout: 20_000 });
    await expect
      .poll(() => finishedDocument.locator('body').evaluate(() => window.scrollY))
      .toBe(0);
  } finally {
    await electronApp.close();
  }
});

test('command-line paths open one document session and deduplicate canonical files', async () => {
  const equivalentSourceDocumentPath = `${resolve(repositoryRoot, 'fixtures')}/../fixtures/basic.md`;
  const electronApp = await launchDesktop(sourceDocumentPath, {
    commandLineSourcePaths: [
      sourceDocumentPath,
      equivalentSourceDocumentPath,
      showcaseDocumentPath,
    ],
  });

  try {
    const window = await electronApp.firstWindow();
    const session = window.getByRole('complementary', { name: '文档会话' });
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toHaveCount(1);
    await expect(session.getByRole('button', { exact: true, name: 'showcase.md' })).toHaveCount(1);
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  } finally {
    await electronApp.close();
  }
});

test('a second instance forwards Markdown paths to and activates the primary instance', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'fuxian-e2e-single-instance-'));
  const sessionFilePath = join(temporaryDirectory, 'document-session.json');
  const preferencesFilePath = join(temporaryDirectory, 'reader-preferences.json');
  const electronApp = await launchDesktop(sourceDocumentPath, {
    commandLineSourcePaths: [sourceDocumentPath],
    preferencesFilePath,
    sessionFilePath,
  });

  try {
    const window = await electronApp.firstWindow();
    const session = window.getByRole('complementary', { name: '文档会话' });
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toBeVisible();

    const secondary = spawn(
      electronPath,
      [desktopAppPath, showcaseDocumentPath, sourceDocumentPath],
      {
        env: {
          ...process.env,
          FUXIAN_E2E_PREFERENCES_FILE: preferencesFilePath,
          FUXIAN_E2E_SESSION_FILE: sessionFilePath,
          NODE_ENV: 'test',
        },
        stdio: 'ignore',
      },
    );
    await new Promise<void>((resolveExit, rejectExit) => {
      const timeout = setTimeout(() => {
        secondary.kill();
        rejectExit(new Error('The secondary Fuxian instance did not exit.'));
      }, 10_000);
      secondary.once('error', (error) => {
        clearTimeout(timeout);
        rejectExit(error);
      });
      secondary.once('exit', () => {
        clearTimeout(timeout);
        resolveExit();
      });
    });

    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toHaveCount(1);
    await expect(session.getByRole('button', { exact: true, name: 'showcase.md' })).toHaveCount(1);
    await expect(session.getByRole('button', { exact: true, name: 'showcase.md' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  } finally {
    await electronApp.close();
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
});

test('dropping multiple Markdown documents adds them to the document session', async () => {
  const electronApp = await launchDesktop(sourceDocumentPath);

  try {
    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    await expect(
      window
        .frameLocator('iframe[data-finished-document="active"]')
        .getByRole('heading', { level: 1, name: 'A finished document' }),
    ).toBeVisible();
    await window.evaluate(() => {
      const input = document.createElement('input');
      input.id = 'e2e-dropped-documents';
      input.type = 'file';
      input.multiple = true;
      input.hidden = true;
      document.body.append(input);
    });
    await window
      .locator('#e2e-dropped-documents')
      .setInputFiles([sourceDocumentPath, showcaseDocumentPath]);
    const dataTransfer = await window.evaluateHandle(() => {
      const transfer = new DataTransfer();
      const input = document.querySelector<HTMLInputElement>('#e2e-dropped-documents');
      for (const file of input?.files ?? []) {
        transfer.items.add(file);
      }
      return transfer;
    });

    const samplePoints = await window.evaluate(() => {
      const documentFrame = document.querySelector<HTMLIFrameElement>(
        'iframe[data-finished-document="active"]',
      );
      const displayControls = document.querySelector<HTMLElement>(
        '[data-document-display-controls]',
      );
      return [documentFrame, displayControls].map((element) => {
        if (!element) throw new Error('A drag-overlay sample target is missing.');
        const bounds = element.getBoundingClientRect();
        return {
          x: Math.round(bounds.left + bounds.width / 2),
          y: Math.round(bounds.top + bounds.height / 2),
        };
      });
    });
    const dropTarget = window.locator('[data-session-root]');
    await dropTarget.dispatchEvent('dragenter', { dataTransfer });
    await expect(window.getByText('松开以打开文档')).toBeVisible();
    const overlayCoversTargets = await window.evaluate((points) => {
      const overlay = document.querySelector<HTMLElement>('[data-file-drop-overlay]');
      if (!overlay) throw new Error('The file-drop overlay is missing.');
      overlay.style.pointerEvents = 'auto';
      const results = points.map((point) => {
        const topmostElement = document.elementFromPoint(point.x, point.y);
        return topmostElement === overlay || overlay.contains(topmostElement);
      });
      overlay.style.pointerEvents = '';
      return results;
    }, samplePoints);
    expect(overlayCoversTargets).toEqual(samplePoints.map(() => true));
    await dropTarget.dispatchEvent('drop', { dataTransfer });

    const session = window.getByRole('complementary', { name: '文档会话' });
    await expect(session.getByRole('button', { exact: true, name: 'basic.md' })).toBeVisible();
    await expect(session.getByRole('button', { exact: true, name: 'showcase.md' })).toBeVisible();
    await expect(
      window
        .frameLocator('iframe[data-finished-document="active"]')
        .getByRole('heading', { level: 1, name: 'A finished document' }),
    ).toBeVisible();
  } finally {
    await electronApp.close();
  }
});

test('the start view shows at most five recent documents', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'fuxian-e2e-recent-'));
  const recentPaths = Array.from({ length: 6 }, (_, index) =>
    join(temporaryDirectory, `recent-${index}.md`),
  );
  await Promise.all(
    recentPaths.map((path, index) =>
      writeFile(path, `# Recent document ${index}\n\nContent ${index}`),
    ),
  );
  const electronApp = await launchDesktop(recentPaths);

  try {
    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    const session = window.getByRole('complementary', { name: '文档会话' });

    for (let index = 0; index < recentPaths.length; index += 1) {
      await session.getByRole('button', { name: `关闭“recent-${index}.md”` }).click();
    }

    const startRecent = window.getByRole('region', { name: '最近查看' });
    await expect(startRecent.getByRole('button').filter({ hasText: /^recent-/ })).toHaveCount(5);
    await expect(startRecent.getByRole('button', { name: '查看全部' })).toHaveCount(0);
  } finally {
    await electronApp.close();
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
});

test('a reader sees an actionable error when a source document cannot be read', async () => {
  const missingSourceDocumentPath = resolve(repositoryRoot, 'fixtures/missing.md');
  const electronApp = await launchDesktop(missingSourceDocumentPath);

  try {
    const window = await electronApp.firstWindow();

    await window.getByRole('button', { name: '打开 Markdown' }).click();

    const error = window.getByRole('alert');
    await expect(error.getByRole('heading', { name: '无法打开文档' })).toBeVisible();
    await expect(error).toContainText('missing.md');
    await expect(error.getByRole('button', { name: '打开其他文档' })).toBeVisible();
  } finally {
    await electronApp.close();
  }
});

test('a finished-document link opens outside the isolated preview', async () => {
  const electronApp = await launchDesktop(sourceDocumentPath);

  try {
    await electronApp.evaluate(({ shell }) => {
      const openedUrls: string[] = [];
      Object.defineProperty(globalThis, '__fuxianOpenedExternalUrls', {
        configurable: true,
        value: openedUrls,
      });
      shell.openExternal = async (url): Promise<void> => {
        openedUrls.push(url);
      };
    });

    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();

    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');
    const link = finishedDocument.getByRole('link', { name: 'Fuxian website' });
    await expect(link).toHaveCSS('color', 'rgb(63, 75, 85)');
    await link.hover();
    await expect(link).toHaveCSS('color', 'rgb(37, 41, 45)');
    await link.focus();
    await expect(link).toHaveCSS('outline-style', 'solid');
    await link.click();

    await expect
      .poll(() =>
        electronApp.evaluate(
          () => Reflect.get(globalThis, '__fuxianOpenedExternalUrls') as unknown,
        ),
      )
      .toEqual(['https://example.com/fuxian']);
    await expect(
      finishedDocument.getByRole('heading', { name: 'A finished document' }),
    ).toBeVisible();
  } finally {
    await electronApp.close();
  }
});

test('the rich showcase renders safely and copies highlighted code', async () => {
  const electronApp = await launchDesktop(showcaseDocumentPath);

  try {
    await electronApp.evaluate(({ clipboard }) => clipboard.clear());

    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();

    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');
    await expect(
      finishedDocument.getByRole('heading', { name: '浮现 Fuxian 富文档展示' }),
    ).toBeVisible();
    await expect(finishedDocument.getByRole('table')).toBeVisible();
    await expect(finishedDocument.getByRole('checkbox')).toHaveCount(2);
    await expect(finishedDocument.getByText('title: Fuxian renderer showcase')).toHaveCount(0);
    await expect(finishedDocument.locator('code.hljs.language-typescript')).toBeVisible();
    await expect(finishedDocument.locator('html')).toHaveAttribute(
      'data-render-readiness',
      'ready',
    );
    await expect(
      finishedDocument.locator('[data-render-task-kind="math-inline"] math'),
    ).toBeVisible();
    await expect(
      finishedDocument.locator('[data-render-task-kind="math-display"] math[display="block"]'),
    ).toBeVisible();
    const mermaidTask = finishedDocument.locator('[data-render-task-kind="mermaid"]');
    await expect(mermaidTask.locator('.render-task-output svg')).toBeVisible();
    await expect(mermaidTask).toContainText('Markdown 源文档');
    await expect(mermaidTask).toContainText('完成态文档');
    await expect
      .poll(() =>
        mermaidTask
          .locator('path.flowchart-link')
          .first()
          .evaluate((edge) => ({
            fill: getComputedStyle(edge).fill,
            stroke: getComputedStyle(edge).stroke,
          })),
      )
      .toMatchObject({ fill: 'none', stroke: 'rgb(51, 51, 51)' });
    await expect(
      finishedDocument.getByRole('img', {
        name: 'Source document 到 finished document 的阅读流程',
      }),
    ).toBeVisible();
    await expect(
      finishedDocument
        .locator('[data-resource-source="assets/missing-preview.png"]')
        .getByText('无法加载图片'),
    ).toBeVisible();
    expect(
      await finishedDocument.locator('body').evaluate(() => Reflect.get(globalThis, 'compromised')),
    ).toBeUndefined();

    await finishedDocument.getByRole('button', { name: '复制代码' }).first().click();
    await expect
      .poll(() => electronApp.evaluate(({ clipboard }) => clipboard.readText()))
      .toContain('type FinishedDocument');
  } finally {
    await electronApp.close();
  }
});

test('preserves the generated styles of a complex Mermaid flowchart', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'fuxian-e2e-mermaid-styles-'));
  const sourcePath = join(temporaryDirectory, 'styled-flowchart.md');
  await writeFile(
    sourcePath,
    [
      '# Mermaid styles',
      '',
      '```mermaid',
      '%%{init: {"theme":"base","flowchart":{"curve":"basis","padding":24},"themeVariables":{"lineColor":"#718096","edgeLabelBackground":"#FFFFFF"}}}%%',
      'flowchart TB',
      '  subgraph BEFORE[Before]',
      '    A([Start]) --> B{Ready?}',
      '    B -- No --> C[Prepare]',
      '    C -. Retry .-> B',
      '  end',
      '  BEFORE ==> D([Done])',
      '```',
    ].join('\n'),
    'utf8',
  );
  const electronApp = await launchDesktop(sourcePath);

  try {
    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');
    const mermaidTask = finishedDocument.locator('[data-render-task-kind="mermaid"]');
    await expect(mermaidTask).toHaveAttribute('data-render-state', 'succeeded');
    const edges = mermaidTask.locator('path.flowchart-link');
    await expect(edges).toHaveCount(4);
    await expect
      .poll(() =>
        edges.evaluateAll((elements) =>
          elements.map((edge) => ({
            fill: getComputedStyle(edge).fill,
            stroke: getComputedStyle(edge).stroke,
          })),
        ),
      )
      .toEqual([
        { fill: 'none', stroke: 'rgb(113, 128, 150)' },
        { fill: 'none', stroke: 'rgb(113, 128, 150)' },
        { fill: 'none', stroke: 'rgb(113, 128, 150)' },
        { fill: 'none', stroke: 'rgb(113, 128, 150)' },
      ]);
  } finally {
    await electronApp.close();
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
});

test('a failed Mermaid task keeps source-aware details and can retry in place', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'fuxian-e2e-mermaid-error-'));
  const sourcePath = join(temporaryDirectory, 'invalid-mermaid.md');
  await writeFile(
    sourcePath,
    [
      '# Invalid diagram',
      '',
      'Readable prose remains available.',
      '',
      '```mermaid',
      'not a diagram',
      '```',
    ].join('\n'),
  );
  const electronApp = await launchDesktop(sourcePath);

  try {
    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');
    await expect(finishedDocument.getByText('Readable prose remains available.')).toBeVisible();
    const task = finishedDocument.locator('[data-render-task-kind="mermaid"]');
    await expect(task.getByText('无法呈现图表')).toBeVisible();
    await expect(task.locator('.render-task-error-source')).toContainText('not a diagram');
    await expect(task).toHaveAttribute('data-render-state', 'failed');
    await expect(finishedDocument.locator('html')).toHaveAttribute(
      'data-render-readiness',
      'ready',
    );

    await task.getByRole('button', { name: '重试' }).click();
    await expect(task).toHaveAttribute('data-render-attempt', '2');
    await expect(task.getByText('无法呈现图表')).toBeVisible();
    await expect(task).toHaveAttribute('data-render-state', 'failed');
  } finally {
    await electronApp.close();
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
});

test('the content outline navigates nested headings and can be collapsed', async () => {
  const electronApp = await launchDesktop(showcaseDocumentPath);

  try {
    const window = await electronApp.firstWindow();
    await window.setViewportSize({ height: 900, width: 1_440 });
    await window.getByRole('button', { name: '打开 Markdown' }).click();

    const outline = window.getByRole('complementary', { name: '大纲' });
    const session = window.getByRole('complementary', { name: '文档会话' });
    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');
    await expect(outline).toBeVisible();
    await expect(outline.getByRole('button', { name: '稳定标题' })).toHaveCount(2);
    await expect(outline.getByRole('button', { name: 'Footnotes' })).toHaveCount(0);
    await expect(outline.getByRole('button', { exact: true, name: '深层标题' })).toHaveCount(0);

    await session.getByRole('button', { exact: true, name: 'showcase.md' }).hover();
    const fileTooltip = window.getByRole('tooltip');
    await expect(fileTooltip).toBeVisible({ timeout: 500 });
    const sharedTooltipClass = await fileTooltip.getAttribute('class');
    await window.keyboard.press('Escape');
    await expect(fileTooltip).toBeHidden();

    const longHeadingText =
      '这是一个非常非常非常非常非常非常非常非常非常非常长的标题用于验证真实技术文档不会破坏版心';
    const longHeading = outline.getByRole('button', { exact: true, name: longHeadingText });
    await longHeading.hover();
    const outlineTooltip = window.getByRole('tooltip');
    await expect(outlineTooltip).toHaveText(longHeadingText, { timeout: 500 });
    await expect(outlineTooltip).toHaveAttribute('class', sharedTooltipClass ?? '');
    await expect(longHeading).not.toHaveAttribute('title');
    await window.keyboard.press('Escape');

    await outline.getByRole('button', { name: /展开“这是一个.+”下的深层标题/ }).click();
    const deepHeading = outline.getByRole('button', { exact: true, name: '深层标题' });
    await expect(deepHeading).toBeVisible();
    const deepHeadingRow = deepHeading.locator('xpath=..');
    await expect(deepHeadingRow.locator('[data-outline-guide]')).toHaveCount(3);
    expect(
      await deepHeadingRow
        .locator('[data-outline-guide]')
        .evaluateAll((guides) =>
          guides.map((guide) => Number.parseFloat(getComputedStyle(guide).left)),
        ),
    ).toEqual([16, 30, 44]);

    await outline.getByRole('button', { name: '本地资源' }).click();
    await expect
      .poll(() =>
        finishedDocument
          .getByRole('heading', { name: '本地资源' })
          .evaluate((heading) => Math.round(heading.getBoundingClientRect().top)),
      )
      .toBeLessThan(40);
    await expect(outline.getByRole('button', { name: '本地资源' })).toHaveAttribute(
      'aria-current',
      'location',
    );

    await window.getByRole('button', { name: '隐藏大纲' }).click();
    await expect(outline).toHaveCount(0);
    await expect(window.getByRole('button', { name: '显示大纲' })).toBeVisible();
  } finally {
    await electronApp.close();
  }
});

test('find highlights matches without changing the finished document selection', async () => {
  const electronApp = await launchDesktop(showcaseDocumentPath);

  try {
    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');
    const documentHeading = finishedDocument.getByRole('heading', {
      name: '浮现 Fuxian 富文档展示',
    });
    await expect(documentHeading).toBeVisible();

    await finishedDocument.locator('blockquote').click();
    const selectedText = await finishedDocument.locator('blockquote').evaluate((blockquote) => {
      const selection = globalThis.getSelection();
      const range = document.createRange();
      range.selectNodeContents(blockquote);
      selection?.removeAllRanges();
      selection?.addRange(range);
      return selection?.toString();
    });

    await window.keyboard.press('Control+f');
    const findInput = window.getByRole('textbox', { name: '页内查找' });
    await expect(findInput).toBeFocused();
    await findInput.fill('稳定标题');
    await expect(window.locator('[aria-live="polite"]')).toHaveText('1/2');
    await expect
      .poll(() =>
        finishedDocument.locator('body').evaluate(() => ({
          hasCurrent: CSS.highlights.has('fuxian-find-current'),
          hasResults: CSS.highlights.has('fuxian-find-results'),
          selection: globalThis.getSelection()?.toString(),
        })),
      )
      .toEqual({ hasCurrent: true, hasResults: true, selection: selectedText });

    await window.getByRole('button', { name: '下一个匹配项' }).click();
    await expect(window.locator('[aria-live="polite"]')).toHaveText('2/2');

    await documentHeading.click();
    await expect(findInput).not.toBeFocused();
    await window.keyboard.press('Control+f');
    await expect(findInput).toBeFocused();
    await expect(findInput).toHaveValue('稳定标题');

    await findInput.fill('没有这样的内容');
    await expect(window.locator('[aria-live="polite"]')).toHaveText('0/0');
    await expect(window.getByRole('button', { name: '上一个匹配项' })).toBeDisabled();
    await expect(window.getByRole('button', { name: '下一个匹配项' })).toBeDisabled();

    await window.getByRole('button', { name: '关闭查找' }).click();
    await expect(findInput).toHaveCount(0);
    await expect
      .poll(() =>
        finishedDocument.locator('body').evaluate(() => ({
          hasCurrent: CSS.highlights.has('fuxian-find-current'),
          hasResults: CSS.highlights.has('fuxian-find-results'),
        })),
      )
      .toEqual({ hasCurrent: false, hasResults: false });
  } finally {
    await electronApp.close();
  }
});

test('local images include authored parent references, reject absolute paths and can retry', async () => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'fuxian-e2e-resource-'));
  const documentDirectory = join(temporaryDirectory, 'document');
  const nestedAssetsDirectory = join(documentDirectory, 'assets', 'nested');
  const sourcePath = join(documentDirectory, 'resources.md');
  const missingImagePath = join(documentDirectory, 'assets', 'missing.png');
  const outsideImagePath = join(temporaryDirectory, 'outside.png');
  const validPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );

  await mkdir(nestedAssetsDirectory, { recursive: true });
  await writeFile(join(nestedAssetsDirectory, 'pixel.png'), validPng);
  await writeFile(join(documentDirectory, 'assets', 'broken.png'), 'not an image');
  await writeFile(outsideImagePath, validPng);
  await writeFile(
    sourcePath,
    [
      '# Local resources',
      '![Authorized](assets/nested/pixel.png)',
      '![Missing](assets/missing.png)',
      '![Broken](assets/broken.png)',
      '![Parent](../outside.png)',
      `![Absolute](${outsideImagePath})`,
    ].join('\n\n'),
  );

  const electronApp = await launchDesktop(sourcePath);
  try {
    const window = await electronApp.firstWindow();
    await window.getByRole('button', { name: '打开 Markdown' }).click();
    const finishedDocument = window.frameLocator('iframe[data-finished-document="active"]');

    const authorizedImage = finishedDocument.getByRole('img', { name: 'Authorized' });
    await authorizedImage.scrollIntoViewIfNeeded();
    await expect(authorizedImage).toBeVisible();
    await expect(authorizedImage).toHaveAttribute('src', /^fuxian-resource:\/\//);
    await expect(finishedDocument.locator('img[src^="file:"]')).toHaveCount(0);

    const missingResource = finishedDocument.locator('[data-resource-source="assets/missing.png"]');
    await missingResource.scrollIntoViewIfNeeded();
    await expect(missingResource.getByText('无法加载图片')).toBeVisible();
    await expect(missingResource.locator('img')).toBeHidden();
    await writeFile(missingImagePath, validPng);
    await missingResource.getByRole('button', { name: '重试' }).click();
    await expect
      .poll(() =>
        missingResource.locator('img').evaluate((image: HTMLImageElement) => ({
          hidden: image.hidden,
          naturalWidth: image.naturalWidth,
        })),
      )
      .toEqual({ hidden: false, naturalWidth: 1 });

    const brokenResource = finishedDocument.locator('[data-resource-source="assets/broken.png"]');
    await brokenResource.scrollIntoViewIfNeeded();
    await expect(brokenResource.getByText('无法加载图片')).toBeVisible();
    await expect(brokenResource.locator('img')).toBeHidden();
    await expect(brokenResource.getByRole('button', { name: '重试' })).toBeVisible();

    const parentImage = finishedDocument.locator('[data-resource-source="../outside.png"] img');
    await parentImage.scrollIntoViewIfNeeded();
    await expect(parentImage).toBeVisible();
    await expect
      .poll(() => parentImage.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBe(1);
    await expect(
      finishedDocument.locator(`[data-resource-source="${outsideImagePath}"] img`),
    ).toHaveCount(0);
  } finally {
    await electronApp.close();
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
});
