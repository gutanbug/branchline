import { _electron as electron } from 'playwright'
import { createRequire } from 'node:module'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import git from '../electron/git.cjs'
const require = createRequire(import.meta.url), root = await mkdtemp(path.join(os.tmpdir(), 'branchline-ux-verify-'))
const cwd = path.join(root, 'personal-project'), output = path.resolve('docs/ux-review-2026-12-03/fixed')
await mkdir(cwd); await mkdir(output, { recursive: true })
await git.git(cwd, ['init', '-b', 'main'])
for (const [key, value] of [['user.name', 'Review Developer'], ['user.email', 'review@example.invalid'], ['commit.gpgsign', 'false']]) await git.git(cwd, ['config', key, value])
await writeFile(path.join(cwd, 'app.ts'), 'export const app = 1\n')
await git.git(cwd, ['add', '.']); await git.git(cwd, ['commit', '-m', '프로젝트 시작'])
await git.git(cwd, ['branch', 'feature/login'])
await writeFile(path.join(cwd, 'login.ts'), 'export const login = true\n')
await git.git(cwd, ['add', '.']); await git.git(cwd, ['commit', '-m', '로그인 추가'])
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
  // 단일 파일 커밋 선택 → 확장 시 diff 자동 표시
  await page.locator('.bl-commit-graph:visible .bl-graph-row').first().click()
  await page.getByRole('complementary', { name: '커밋 상세', exact: true }).getByRole('button', { name: '커밋 상세 크게 보기' }).click()
  const expanded = page.getByRole('dialog', { name: '커밋 상세 크게 보기', exact: true })
  await expanded.getByText('export const login = true', { exact: false }).first().waitFor()
  await capture('28-expanded-single-file.png')
  await page.keyboard.press('Escape')
  // 브랜치 비교 방향 안내
  await page.getByRole('button', { name: '브랜치 비교', exact: true }).click()
  await page.getByText('반영하는 방향으로 비교합니다', { exact: false }).waitFor()
  await capture('29-compare-direction.png')
  // Agents: 미설치 Agent 사용하기 비활성
  await page.getByRole('button', { name: 'AI Agents', exact: true }).click()
  await page.getByRole('heading', { name: 'Codex', exact: true }).waitFor()
  await capture('30-agents.png')
  console.log('codex 사용하기 disabled:', await page.getByRole('button', { name: 'Codex 사용하기', exact: true }).isDisabled().catch(() => 'n/a (설치됨)'))
  console.log('done')
} finally {
  if (app) await app.close()
  await rm(root, { recursive: true, force: true })
}
