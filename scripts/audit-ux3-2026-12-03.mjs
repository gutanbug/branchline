import { _electron as electron } from 'playwright'
import { createRequire } from 'node:module'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import git from '../electron/git.cjs'
const require = createRequire(import.meta.url), root = await mkdtemp(path.join(os.tmpdir(), 'branchline-ux3-'))
const cwd = path.join(root, 'personal-project'), output = path.resolve('docs/ux-review-2026-12-03')
await mkdir(cwd)
await git.git(cwd, ['init', '-b', 'main'])
for (const [key, value] of [['user.name', 'Review Developer'], ['user.email', 'review@example.invalid'], ['commit.gpgsign', 'false']]) await git.git(cwd, ['config', key, value])
await writeFile(path.join(cwd, 'app.ts'), 'export const app = 1\n')
await git.git(cwd, ['add', '.']); await git.git(cwd, ['commit', '-m', '프로젝트 시작'])
await git.git(cwd, ['branch', 'feature/login'])
await writeFile(path.join(cwd, 'app.ts'), 'export const app = 2\n'); await git.git(cwd, ['commit', '-am', '기능 개선'])
await writeFile(path.join(cwd, 'app.ts'), 'export const app = 10 // 수정 중\n')
const env = { ...process.env, BRANCHLINE_TEST_DATA: path.join(root, 'profile') }; delete env.ELECTRON_RUN_AS_NODE
let app
try {
  app = await electron.launch({ executablePath: require('electron'), args: [path.resolve('electron/main.cjs')], env })
  const page = await app.firstWindow(); page.setDefaultTimeout(8000); await page.setViewportSize({ width: 1440, height: 950 })
  const capture = name => page.screenshot({ path: path.join(output, name) })
  await page.getByRole('heading', { name: '저장소에서 작업 시작', exact: true }).waitFor()
  // 복제 대화상자
  await page.getByRole('button', { name: '저장소 복제', exact: true }).click()
  await page.getByRole('dialog', { name: '저장소 복제' }).waitFor()
  await capture('20-clone-dialog.png')
  await page.keyboard.press('Escape')
  await app.evaluate(({ dialog }, cwd) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [cwd] }) }, cwd)
  await page.getByRole('button', { name: '저장소 추가', exact: true }).click()
  await page.getByRole('menuitem', { name: '저장소 열기', exact: true }).click()
  await page.locator('.bl-commit-graph:visible .bl-graph-row').first().waitFor()
  // 필터 패널
  await page.getByRole('button', { name: '커밋 필터', exact: true }).click()
  await page.waitForTimeout(300)
  await capture('21-filter-panel.png')
  await page.getByRole('button', { name: '커밋 필터', exact: true }).click()
  // Stash 대화상자
  await page.getByRole('button', { name: 'Stash 변경 보관', exact: true }).click()
  await page.waitForTimeout(400)
  await capture('22-stash-save.png')
  await page.keyboard.press('Escape')
  // Branch 대화상자
  await page.getByRole('button', { name: 'Branch · 브랜치 만들기', exact: true }).click()
  await page.waitForTimeout(400)
  await capture('23-branch-create.png')
  await page.keyboard.press('Escape')
  // 브랜치 ⋯ 메뉴
  await page.locator('.bl-desktop-sidebar .bl-repo-tree-item[data-branch]', { hasText: 'main' }).first().hover()
  await page.waitForTimeout(200)
  const menuButton = page.locator('.bl-desktop-sidebar [aria-haspopup="menu"]').last()
  if (await menuButton.count()) { await menuButton.click().catch(() => null); await page.waitForTimeout(300); await capture('24-branch-menu.png'); await page.keyboard.press('Escape') }
  // 원격 설정(동기화) 뷰
  await page.getByRole('button', { name: '원격 설정 열기', exact: true }).click()
  await page.waitForTimeout(500)
  await capture('25-remote-settings.png')
  // Worktree 뷰
  await page.getByRole('button', { name: 'Worktree 관리', exact: true }).click()
  await page.waitForTimeout(500)
  await capture('26-worktrees.png')
  // Stash 보관함 뷰
  await page.getByRole('button', { name: 'Stash 보관함 열기', exact: true }).click()
  await page.waitForTimeout(500)
  await capture('27-stash-view.png')
  console.log('done')
} finally {
  if (app) await app.close()
  await rm(root, { recursive: true, force: true })
}
