import { _electron as electron } from 'playwright'
import { createRequire } from 'node:module'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import git from '../electron/git.cjs'
const require = createRequire(import.meta.url), root = await mkdtemp(path.join(os.tmpdir(), 'branchline-ux2-'))
const cwd = path.join(root, 'personal-project'), output = path.resolve('docs/ux-review-2026-12-03')
await mkdir(cwd)
await git.git(cwd, ['init', '-b', 'main'])
for (const [key, value] of [['user.name', 'Review Developer'], ['user.email', 'review@example.invalid'], ['commit.gpgsign', 'false']]) await git.git(cwd, ['config', key, value])
await writeFile(path.join(cwd, 'app.ts'), 'export const app = 1\n')
await git.git(cwd, ['add', '.']); await git.git(cwd, ['commit', '-m', '프로젝트 시작'])
await git.git(cwd, ['branch', 'feature/login'])
for (let i = 1; i <= 3; i++) { await writeFile(path.join(cwd, 'app.ts'), `export const app = ${i + 1}\n`); await git.git(cwd, ['commit', '-am', `기능 개선 ${i}`]) }
await writeFile(path.join(cwd, 'app.ts'), 'export const app = 10 // 수정 중\n')
await writeFile(path.join(cwd, 'notes.txt'), '임시 메모\n')
const env = { ...process.env, BRANCHLINE_TEST_DATA: path.join(root, 'profile') }; delete env.ELECTRON_RUN_AS_NODE
let app
try {
  app = await electron.launch({ executablePath: require('electron'), args: [path.resolve('electron/main.cjs')], env })
  const page = await app.firstWindow(); page.setDefaultTimeout(10000); await page.setViewportSize({ width: 1440, height: 950 })
  const capture = name => page.screenshot({ path: path.join(output, name) })
  await page.getByRole('heading', { name: '저장소에서 작업 시작', exact: true }).waitFor()
  await app.evaluate(({ dialog }, cwd) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [cwd] }) }, cwd)
  await page.getByRole('button', { name: '저장소 추가', exact: true }).click()
  await page.getByRole('menuitem', { name: '저장소 열기', exact: true }).click()
  await page.locator('.bl-commit-graph:visible .bl-graph-row').first().waitFor()
  // 내 변경 사항 탭
  await page.getByRole('button', { name: /내 변경 사항/ }).click()
  await page.waitForTimeout(400)
  await capture('12-working-files.png')
  // 파일 선택 → diff
  await page.locator('.bl-repository:visible').getByText('app.ts', { exact: true }).first().click().catch(() => null)
  await page.waitForTimeout(400)
  await capture('13-working-diff.png')
  // 스테이징 후 커밋 영역
  const stageButtons = page.locator('.bl-repository:visible').getByRole('button', { name: /스테이징|커밋/ })
  console.log('stage/commit buttons:', JSON.stringify(await stageButtons.allTextContents()))
  // 브랜치 비교 탭
  await page.getByRole('button', { name: '브랜치 비교', exact: true }).click()
  await page.waitForTimeout(500)
  await capture('14-compare.png')
  // 필터 패널
  await page.getByRole('button', { name: '커밋 그래프', exact: true }).click()
  await page.getByRole('button', { name: '필터', exact: true }).click()
  await page.waitForTimeout(300)
  await capture('15-filter.png')
  await page.getByRole('button', { name: '필터', exact: true }).click()
  // main 브랜치 ⋯ 메뉴
  await page.locator('.bl-desktop-sidebar').getByRole('button', { name: 'main', exact: true }).hover()
  const dots = page.locator('.bl-desktop-sidebar').getByRole('button', { name: /메뉴|더 보기|more/i }).first()
  if (await dots.count()) { await dots.click(); await page.waitForTimeout(300); await capture('16-branch-menu.png'); await page.keyboard.press('Escape') }
  // Stash 버튼 (보관 없음)
  const stashBtn = page.locator('.bl-repository:visible, .bl-desktop-main:visible').getByRole('button', { name: 'Stash', exact: true }).first()
  if (await stashBtn.count()) { await stashBtn.click(); await page.waitForTimeout(300); await capture('17-stash-dialog.png'); await page.keyboard.press('Escape') }
  // Branch 버튼
  const branchBtn = page.getByRole('button', { name: 'Branch', exact: true }).first()
  if (await branchBtn.count()) { await branchBtn.click(); await page.waitForTimeout(300); await capture('18-branch-dialog.png'); await page.keyboard.press('Escape') }
  // Pop 버튼 상태
  const popBtn = page.getByRole('button', { name: 'Pop', exact: true }).first()
  if (await popBtn.count()) console.log('pop disabled:', await popBtn.isDisabled())
  console.log('done')
} finally {
  if (app) await app.close()
  await rm(root, { recursive: true, force: true })
}
