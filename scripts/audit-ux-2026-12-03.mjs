import { _electron as electron } from 'playwright'
import { createRequire } from 'node:module'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import git from '../electron/git.cjs'
const require = createRequire(import.meta.url), root = await mkdtemp(path.join(os.tmpdir(), 'branchline-ux-2026-12-03-'))
const cwd = path.join(root, 'personal-project'), output = path.resolve(process.env.AUDIT_OUTPUT || 'docs/ux-review-2026-12-03')
await mkdir(cwd); await mkdir(output, { recursive: true })
await git.git(cwd, ['init', '-b', 'main'])
for (const [key, value] of [['user.name', 'Review Developer'], ['user.email', 'review@example.invalid'], ['commit.gpgsign', 'false']]) await git.git(cwd, ['config', key, value])
await writeFile(path.join(cwd, 'app.ts'), 'export const app = 1\n')
await writeFile(path.join(cwd, 'README.md'), '# 개인 프로젝트\n')
await git.git(cwd, ['add', '.']); await git.git(cwd, ['commit', '-m', '프로젝트 시작'])
await git.git(cwd, ['branch', 'feature/login'])
for (let i = 1; i <= 4; i++) { await writeFile(path.join(cwd, 'app.ts'), `export const app = ${i + 1}\n`); await git.git(cwd, ['commit', '-am', `기능 개선 ${i}`]) }
await git.git(cwd, ['switch', 'feature/login'])
await writeFile(path.join(cwd, 'login.ts'), 'export const login = true\n')
await git.git(cwd, ['add', '.']); await git.git(cwd, ['commit', '-m', '로그인 추가'])
await git.git(cwd, ['switch', 'main'])
await writeFile(path.join(cwd, 'app.ts'), 'export const app = 10 // 수정 중\n')
await writeFile(path.join(cwd, 'notes.txt'), '임시 메모\n')
const env = { ...process.env, BRANCHLINE_TEST_DATA: path.join(root, 'profile') }; delete env.ELECTRON_RUN_AS_NODE
let app
try {
  app = await electron.launch({ executablePath: require('electron'), args: [path.resolve('electron/main.cjs')], env })
  const page = await app.firstWindow(); page.setDefaultTimeout(10000); await page.setViewportSize({ width: 1440, height: 950 })
  const capture = name => page.screenshot({ path: path.join(output, name) })
  await page.getByRole('heading', { name: '저장소에서 작업 시작', exact: true }).waitFor()
  await capture('01-welcome.png')
  await app.evaluate(({ dialog }, cwd) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [cwd] }) }, cwd)
  await page.getByRole('button', { name: '저장소 추가', exact: true }).click()
  await capture('02-add-menu.png')
  await page.getByRole('menuitem', { name: '저장소 열기', exact: true }).click()
  await page.locator('.bl-commit-graph:visible .bl-graph-row').first().waitFor()
  await capture('03-history.png')
  // 커밋 선택 → 상세
  await page.locator('.bl-commit-graph:visible .bl-graph-row').first().click()
  await page.waitForTimeout(400)
  await capture('04-commit-detail.png')
  // 사이드바 내용
  await capture('05-sidebar.png')
  // 내 변경(working files) 보기
  const workingButton = page.getByRole('button', { name: /내 변경|변경 사항|working/i }).first()
  if (await workingButton.count()) { await workingButton.click().catch(() => null) }
  await page.waitForTimeout(400)
  await capture('06-after-nav.png')
  // 브랜치 메뉴
  const branchButton = page.locator('.bl-desktop:visible').getByRole('button', { name: /브랜치|main/ }).first()
  // 탭 뷰 전환 버튼들 확인
  const viewButtons = await page.locator('.bl-desktop-main:visible [role="tab"], .bl-desktop-main:visible .bl-content-tabs button').allTextContents().catch(() => [])
  console.log('view tabs:', JSON.stringify(viewButtons))
  // 팀 현황
  await page.getByRole('button', { name: '프로젝트 현황', exact: true }).click()
  await page.waitForTimeout(600)
  await capture('07-team.png')
  // AI Agents
  await page.getByRole('button', { name: 'AI Agents', exact: true }).click()
  await page.waitForTimeout(600)
  await capture('08-agents.png')
  // 외부 도구 연결
  await page.getByRole('button', { name: '외부 도구 연결', exact: true }).click()
  await page.waitForTimeout(600)
  await capture('09-integrations.png')
  // 설정
  await page.getByRole('button', { name: '앱 설정', exact: true }).click()
  await page.waitForTimeout(600)
  await capture('10-settings.png')
  // 좁은 창
  await page.setViewportSize({ width: 760, height: 700 })
  await page.getByRole('button', { name: '내 작업', exact: true }).click()
  await page.waitForTimeout(400)
  await capture('11-narrow.png')
  console.log('done')
} finally {
  if (app) await app.close()
  await rm(root, { recursive: true, force: true })
}
