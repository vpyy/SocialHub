/* Chụp 4 màn hình: login sáng, home sáng, home tối, home mobile 375px */
const path = require('path')
const { chromium } = require('playwright')

const BASE = 'http://localhost:4173'

// ── Fake JWT (chưa hết hạn) ──
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const token = [b64({ alg: 'HS256', typ: 'JWT' }), b64({ sub: '1', exp: Math.floor(Date.now() / 1000) + 86400 }), 'sig'].join('.')

const user = {
  id: '1',
  username: 'minhhoang',
  displayName: 'Minh Hoàng',
  avatarUrl: 'https://ui-avatars.com/api/?name=MH&background=6366f1&color=fff',
  emailVerified: true,
}

const now = Date.now()
const post = (i) => ({
  id: `p${i}`,
  authorId: i === 0 ? '1' : String(100 + i),
  authorDisplayName: i === 0 ? 'Minh Hoàng' : ['Lan Nguyễn', 'Tuấn Phạm', 'Mai Trần', 'Hùng Lê'][i % 4],
  authorUsername: i === 0 ? 'minhhoang' : ['lannguyen', 'tuanpham', 'maitran', 'hungle'][i % 4],
  authorAvatarUrl: `https://ui-avatars.com/api/?name=${i}&background=${['ec4899', '14b8a6', 'f59e0b', '8b5cf6', 'ef4444'][i % 5]}&color=fff`,
  content: [
    'Buổi sáng tuyệt vời cùng cà phê và code ☕️ C2: nền tảng glass đã lên hình rất mượt!',
    'Vừa hoàn thiện hàng nút tương tác 5 cột — icon lucide 20px, nhìn cân đối hẳn.',
    'Chế độ tối giờ card dùng trắng 5-8%, dải đen giữa composer đã biến mất.',
    'Mobile 375px: huy hiệu số đã quay lại, không còn đè chữ SocialHub.',
    'Feed cột giữa max-w-2xl, card gap-4, đường kẻ ngăn đã được bỏ.',
  ][i % 5],
  media: [],
  visibility: 'PUBLIC',
  likeCount: [12, 34, 8, 56, 23][i % 5],
  commentCount: [3, 12, 1, 24, 7][i % 5],
  shareCount: [1, 5, 0, 9, 2][i % 5],
  likedByCurrentUser: i === 1,
  createdAt: new Date(now - (i + 1) * 3600 * 1000).toISOString(),
  hashtags: [],
})

const feedBody = { data: { content: [0, 1, 2, 3, 4].map(post), last: true, totalElements: 5 } }

async function mockApi(page) {
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url())
    const p = url.pathname
    const json = (obj) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(obj) })

    if (p.endsWith('/notifications/unread-count')) return json({ data: { count: 3 } })
    if (p.endsWith('/conversations'))
      return json({ data: { content: [{ id: 'c1', unreadCount: 2 }], last: true } })
    if (p.endsWith('/posts/feed')) return json(feedBody)
    if (p.endsWith('/posts/following')) return json(feedBody)
    if (p.endsWith('/auth/refresh')) return json({ data: { accessToken: token } })
    return json({ data: null })
  })
}

async function seed(page, dark) {
  await page.addInitScript(({ token, user, dark }) => {
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(user))
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, { token, user, dark })
}

async function shotHome(browser, { dark, mobile, file }) {
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 375, height: 812 } : { width: 1280, height: 800 },
    deviceScaleFactor: 2,
  })
  const page = await ctx.newPage()
  await seed(page, dark)
  await mockApi(page)
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: file, fullPage: false })
  await ctx.close()
}

async function main() {
  const browser = await chromium.launch()
  const out = (f) => path.join(__dirname, '..', 'screenshots', f)

  // 1. Login sáng
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
    const page = await ctx.newPage()
    await page.addInitScript(() => localStorage.setItem('theme', 'light'))
    await mockApi(page)
    await page.goto(BASE + '/login', { waitUntil: 'networkidle' })
    await page.waitForTimeout(800)
    await page.screenshot({ path: out('login-light.png') })
    await ctx.close()
  }

  // 2. Home sáng
  await shotHome(browser, { dark: false, mobile: false, file: out('home-light.png') })
  // 3. Home tối
  await shotHome(browser, { dark: true, mobile: false, file: out('home-dark.png') })
  // 4. Home mobile 375px
  await shotHome(browser, { dark: false, mobile: true, file: out('home-mobile-375.png') })

  await browser.close()
  console.log('DONE')
}

main().catch((e) => { console.error(e); process.exit(1) })
