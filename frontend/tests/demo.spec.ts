import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, test } from '@playwright/test'

const screenshots = `../logs/screenshots/${process.env.DEMO_PW_RUN ?? new Date().toISOString().replaceAll(':', '-')}`
const sample = path.resolve('../assets/sample-images/pizza.jpg')

test('responsive homepage, navigation and offline assets', async ({ page }) => {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (entry) => { if (entry.type() === 'error') errors.push(entry.text()); });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1[:/]|localhost[:/])/, (route) => {
    external.push(route.request().url());
    return route.abort();
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Nền tảng Trí tuệ nhân tạo' })).toBeVisible();
  await expect(page.getByText(/Kết quả chạy cục bộ|Kết quả bộ chấm cục bộ|Grader|Phần hidden đã chạy/i)).toHaveCount(0);
  for (const [width, height] of [[1366, 768], [1920, 1080], [390, 844]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `${screenshots}/home-${width}x${height}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Toàn màn hình', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
  await page.getByRole('button', { name: 'Thoát toàn màn hình' }).click();
  await page.getByRole('link', { name: 'Tìm đường', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bản đồ Stanford' })).toBeVisible();
  await page.getByRole('link', { name: 'Suy luận logic', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bảng chân trị' })).toBeVisible();
  await page.getByRole('button', { name: 'Đặt lại demo' }).click();
  await expect(page.getByRole('heading', { name: 'Công thức logic' })).toBeVisible();
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('food samples, upload and real top-five', async ({ page, request }) => {
  const health = await (await request.get('/api/health')).json();
  expect(health.food.ready).toBe(true);
  await page.goto('/#food');
  await page.getByRole('button', { name: 'Phở', exact: true }).click();
  await page.getByRole('button', { name: 'Phân loại ảnh' }).click();
  await expect(page.locator('.rank-list li')).toHaveCount(5);
  await expect(page.getByText('Thời gian xử lý')).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: `${screenshots}/food-predict.png`, fullPage: true });
  await page.locator('input[type=file]').setInputFiles({ name: 'invalid.txt', mimeType: 'text/plain', buffer: Buffer.from('invalid') });
  await expect(page.getByRole('alert')).toContainText('JPEG');
  await expect(page.getByRole('button', { name: 'Phân loại ảnh' })).toBeDisabled();
  await expect(page.locator('.rank-list li')).toHaveCount(0);
  await page.locator('input[type=file]').setInputFiles(sample);
  await expect(page.getByAltText('Xem trước ảnh tải lên')).toBeVisible();
  await page.getByRole('button', { name: 'Phân loại ảnh' }).click();
  await expect(page.locator('.rank-list li')).toHaveCount(5);
});

test('routes, waypoints, UCS/A* and simulation controls', async ({ page }) => {
  await page.goto('/#route');
  await expect(page.getByRole('heading', { name: 'Kết quả tìm đường' })).toBeVisible();
  await page.getByLabel('Hành trình mẫu').selectOption('1');
  const routeResult = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Kết quả tìm đường' }) });
  await expect(routeResult.getByText('Cantor Arts Center', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Tìm đường qua nhiều điểm' }).click();
  await expect(page.getByRole('heading', { name: 'Kết quả tìm đường' })).toBeVisible();
  await expect(page.getByText(/Điểm trung gian đã đi qua/)).toContainText('Bookstore');
  await page.getByText('Chi tiết thuật toán', { exact: true }).click();
  await expect(page.locator('td').getByText('Bookstore', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'So sánh UCS và A*' }).click();
  await expect(page.getByRole('columnheader', { name: 'Thuật toán' })).toBeVisible();
  await page.getByRole('button', { name: 'Từng bước' }).click();
  const progress = page.getByRole('progressbar');
  await expect(progress).toHaveAttribute('value', '1');
  await page.getByRole('button', { name: 'Chạy mô phỏng', exact: true }).or(page.getByRole('button', { name: 'Tiếp tục', exact: true })).click();
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  await page.getByLabel('Tốc độ').fill('5');
  await page.getByRole('button', { name: 'Hiển thị kết quả cuối' }).click();
  await page.getByRole('button', { name: 'Phóng to' }).click();
  await page.getByRole('button', { name: 'Thu nhỏ' }).click();
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: `${screenshots}/route-waypoints.png`, fullPage: true });
  await page.getByRole('button', { name: 'Xóa Bookstore' }).click();
  await page.getByLabel('Điểm trung gian', { exact: true }).selectOption('landmark=bookstore');
  await page.getByRole('button', { name: 'Thêm điểm trung gian' }).click();
  await expect(page.getByRole('button', { name: 'Xóa Bookstore' })).toBeVisible();
  await page.getByRole('button', { name: 'Tìm đường trên lưới' }).click();
  await page.getByLabel('Hoành độ đích m').fill('2');
  await page.getByRole('button', { name: 'Chạy UCS' }).click();
  await expect(page.getByText('Chi phí đường đi')).toBeVisible();
  await page.getByRole('button', { name: 'Tìm kiếm A*' }).click();
  await expect(page.getByRole('columnheader', { name: 'Thuật toán' })).toBeVisible();
});

test('propositional, first-order, puzzle, parity and parser', async ({ page }) => {
  await page.goto('/#logic');
  await page.getByLabel('Câu hỏi').selectOption('1c');
  await page.getByLabel('Ban ngày (Day)', { exact: true }).check();
  await page.getByLabel('Ban đêm (Night)', { exact: true }).check();
  await expect(page.getByText(/Giá trị công thức Sai/)).toBeVisible();
  const row = page.locator('tbody tr[aria-current=true]');
  await expect(row).toHaveCount(1);
  await expect(row.getByRole('cell').nth(1)).toHaveText('Đúng');
  await expect(row.getByRole('cell').nth(2)).toHaveText('Đúng');
  await expect(row.getByRole('cell').nth(3)).toHaveText('Đúng');
  await expect(row.getByRole('cell').nth(4)).toHaveText('Sai');
  await page.getByLabel('Ban đêm (Night)', { exact: true }).uncheck();
  await expect(row.getByRole('cell').nth(2)).toHaveText('Sai');
  await expect(row.getByRole('cell').nth(4)).toHaveText('Đúng');
  await page.getByRole('button', { name: 'Logic vị từ', exact: true }).click();
  await page.getByRole('button', { name: 'Truy vấn gia đình' }).click();
  await expect(page.getByText('Suy ra được', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Câu đố người nói dối' }).click();
  await page.getByRole('button', { name: 'Từng trường hợp' }).click();
  await expect(page.getByText('1/64 tổ hợp')).toBeVisible();
  await page.getByRole('button', { name: 'Chạy toàn bộ' }).click();
  await expect(page.getByText('Người nói thật', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Suy luận số chẵn và số lẻ' }).click();
  await expect(page.getByRole('columnheader', { name: 'Phản ví dụ' })).toBeVisible();
  await page.getByRole('button', { name: 'Phân tích ngôn ngữ (Semantic Parsing)' }).click();
  await page.getByRole('button', { name: 'Chạy suy luận' }).click();
  await expect(page.getByText('Suy ra được', { exact: true })).toBeVisible();
  await page.screenshot({ path: `${screenshots}/logic-resolution.png`, fullPage: true });
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Xóa cơ sở tri thức' }).click();
  await page.getByRole('button', { name: 'Chạy suy luận' }).click();
  await expect(page.getByText('Chưa đủ thông tin để kết luận', { exact: true })).toBeVisible();
  await page.getByLabel('Câu đầu vào').fill('Who built this?');
  await page.getByRole('button', { name: 'Chỉ phân tích' }).click();
  await expect(page.getByRole('alert')).toContainText('văn phạm');
  await page.getByRole('button', { name: 'Giải thích suy luận' }).click();
  await expect(page.getByRole('heading', { name: 'Quy trình suy luận' })).toBeVisible();
  const steps = page.locator('.process-pipeline > li');
  await expect(steps).toHaveCount(6);
  for (const [index, title] of ['Câu tiếng Anh', 'Công thức logic', 'Cơ sở tri thức', 'Chuẩn hóa CNF', 'Hợp giải', 'Kết luận'].entries()) {
    await expect(steps.nth(index)).toContainText(title);
  }
});

test('food pipeline and unavailable model prevent prediction', async ({ page, request }) => {
  const health = await (await request.get('/api/health')).json();
  await page.route('**/api/health', (route) => route.fulfill({
    json: { ...health, food: { ...health.food, ready: false } },
  }));
  const predictionRequests: string[] = [];
  page.on('request', (req) => { if (req.url().endsWith('/api/food/predict')) predictionRequests.push(req.url()); });
  await page.goto('/#food');
  await expect(page.getByText('2/3 phần sẵn sàng')).toBeVisible();
  await expect(page.getByText('Mô hình phân loại chưa sẵn sàng.')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(sample);
  await expect(page.getByAltText('Xem trước ảnh tải lên')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Phân loại ảnh' })).toBeDisabled();
  const steps = page.locator('.process-pipeline > li');
  await expect(steps).toHaveCount(6);
  for (const [index, title] of ['Ảnh đầu vào', 'Tiền xử lý ảnh', 'Trích xuất đặc trưng', 'Vector đặc trưng (1.280 chiều)', 'Bộ phân loại tuyến tính', 'Kết quả Top-5'].entries()) {
    await expect(steps.nth(index)).toContainText(title);
  }
  await expect(page.locator('.secondary-details details')).not.toHaveAttribute('open', '');
  expect(predictionRequests).toEqual([]);
});

test('route edits clear results, reject late responses and handle same-point routes', async ({ page }) => {
  await page.goto('/#route');
  const outcome = page.getByRole('heading', { name: 'Kết quả tìm đường' });
  await expect(outcome).toBeVisible();
  await expect(page.getByLabel('Hàm ước lượng (Heuristic)')).toHaveCount(0);
  const destination = page.getByLabel('Điểm đến', { exact: true });
  await destination.selectOption('landmark=gates');
  await expect(outcome).toHaveCount(0);
  await expect(page.getByLabel('Hành trình mẫu')).toHaveValue('custom');
  await page.getByRole('button', { name: 'Tìm đường', exact: true }).click();
  await expect(outcome).toBeVisible();
  await expect(page.locator('.route-result .metric').filter({ hasText: 'Quãng đường' })).toContainText('0 m');

  let release!: () => void;
  const hold = new Promise<void>((resolve) => { release = resolve; });
  let received!: () => void;
  const responseHeld = new Promise<void>((resolve) => { received = resolve; });
  let completed!: () => void;
  const handlerDone = new Promise<void>((resolve) => { completed = resolve; });
  await page.route('**/api/route/search', async (route) => {
    try {
      const response = await route.fetch();
      received();
      await hold;
      await route.fulfill({ response });
    } finally { completed(); }
  }, { times: 1 });
  try {
    const sent = page.waitForRequest('**/api/route/search');
    await page.getByLabel('Hành trình mẫu').selectOption('0');
    await sent;
    await responseHeld;
    await expect(page.getByRole('button', { name: 'Đang tìm đường…' })).toBeDisabled();
    await destination.selectOption('landmark=bookstore');
    await expect(outcome).toHaveCount(0);
  } finally { release(); }
  await handlerDone;
  await expect(outcome).toHaveCount(0);
  await page.getByLabel('Thuật toán').selectOption('astar');
  await expect(page.getByLabel('Hàm ước lượng (Heuristic)')).toBeEnabled();
  await page.getByLabel('Hàm ước lượng (Heuristic)').selectOption('no-waypoints');
  await expect(page.getByText(/Tuyến trả về vẫn phải đi qua/)).toBeVisible();
  await page.getByRole('button', { name: 'Tìm đường', exact: true }).click();
  await expect(outcome).toBeVisible();
  await expect(page.locator('.route-stops')).toContainText('Bookstore');
});

for (const [width, height] of [[1366, 768], [1920, 1080], [768, 1024], [390, 844]]) {
  test(`all modules at ${width}×${height}, using only local resources`, async ({ page, baseURL }) => {
    const errors: string[] = [];
    const external: string[] = [];
    const removedRequests: string[] = [];
    const origin = new URL(baseURL!).origin;
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (entry) => { if (entry.type() === 'error') errors.push(entry.text()); });
    page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    page.on('requestfailed', (request) => {
      const failure = request.failure()?.errorText;
      if (failure !== 'net::ERR_ABORTED') errors.push(`${failure} ${request.url()}`);
    });
    await page.route(/^https?:\/\//, (route) => {
      const url = new URL(route.request().url());
      if (/test-summary|demo-reference|\/report\//.test(url.pathname)) removedRequests.push(url.pathname);
      if (url.origin === origin) return route.continue();
      external.push(url.href);
      return route.abort();
    });
    await page.setViewportSize({ width, height });
    const noOverflow = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    };
    const capture = async (module: string) => {
      await noOverflow();
      await expect(page.getByText(/Kết quả chạy cục bộ|Kết quả bộ chấm cục bộ|Grader|Điểm bài tập|Phần hidden đã chạy/i)).toHaveCount(0);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `${screenshots}/after-${module}-${width}x${height}.png`, fullPage: true });
    };
    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });

    await page.goto('/');
    await expect(page.getByText('Hệ thống sẵn sàng', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Giới thiệu dự án' })).toBeVisible();
    await expect(page.getByText('Võ Trí Thức')).toBeVisible();
    await expect(page.getByText('Lý Thanh Tân · Lê Thanh Nhã · Nguyễn Tấn Đức')).toBeVisible();
    await capture('home');

    await nav.getByRole('link', { name: 'Phân loại món ăn' }).click();
    await page.getByRole('button', { name: 'Phở', exact: true }).click();
    await page.getByRole('button', { name: 'Phân loại ảnh', exact: true }).click();
    await expect(page.locator('.rank-list li')).toHaveCount(5);
    await capture('food');

    await nav.getByRole('link', { name: 'Tìm đường' }).click();
    await page.getByRole('button', { name: 'Tìm đường qua nhiều điểm' }).click();
    await expect(page.getByRole('heading', { name: 'Kết quả tìm đường' })).toBeVisible();
    await expect(page.getByText(/Điểm trung gian đã đi qua/)).toContainText('Bookstore');
    await expect(page.getByText('OpenStreetMap contributors')).toBeVisible();
    await expect(page.locator('.leaflet-control-attribution')).toContainText('Stanford CS221');
    await capture('route');
    await page.getByRole('button', { name: 'So sánh UCS và A*' }).click();
    await expect(page.getByRole('columnheader', { name: 'Tổng chi phí đường đi' })).toBeVisible();
    await noOverflow();

    await nav.getByRole('link', { name: 'Suy luận logic' }).click();
    await page.getByLabel('Câu hỏi').selectOption('1c');
    await page.getByLabel('Ban ngày (Day)', { exact: true }).check();
    await expect(page.locator('tbody tr[aria-current=true]')).toContainText('Đúng');
    await capture('logic');
    if (width === 390) {
      for (const [tab, heading] of [
        ['Logic vị từ', 'Cú pháp và công thức vị từ'],
        ['Câu đố người nói dối', 'Đề bài và lời khai'],
        ['Suy luận số chẵn và số lẻ', 'Kiểm chứng hữu hạn'],
        ['Phân tích ngôn ngữ (Semantic Parsing)', 'Cơ sở tri thức'],
        ['Giải thích suy luận', 'Quy trình suy luận'],
      ]) {
        await page.getByRole('button', { name: tab, exact: true }).click();
        await expect(page.getByRole('heading', { name: heading })).toBeVisible();
        await noOverflow();
      }
    }
    if (width === 1366 || width === 1920) {
      await page.getByRole('button', { name: 'Trình chiếu', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Thoát trình chiếu' })).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByLabel('Ban ngày (Day)', { exact: true })).toBeChecked();
      expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
      await capture('presentation-logic');
      await page.getByRole('button', { name: 'Toàn màn hình', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible();
      await page.getByRole('button', { name: 'Thoát trình chiếu' }).click();
      await expect(page.getByRole('button', { name: 'Toàn màn hình', exact: true })).toBeVisible();
      await expect(page.getByLabel('Ban ngày (Day)', { exact: true })).toBeChecked();
      await page.getByRole('button', { name: 'Đặt lại demo' }).click();
      await expect(page.getByLabel('Câu hỏi')).toHaveValue('1a');
      await expect(page.getByLabel('Đang là mùa hè (Summer)', { exact: true })).not.toBeChecked();
    }
    expect(removedRequests).toEqual([]);
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('food drop, input limits and measured assessment', async ({ page }) => {
  await page.goto('/#food');
  await expect(page.getByText('Hệ thống sẵn sàng', { exact: true })).toBeVisible();
  const metricsRequests: string[] = [];
  page.on('request', (req) => { if (req.url().endsWith('/api/food/metrics')) metricsRequests.push(req.url()); });
  const upload = page.locator('input[type=file]');
  const classify = page.getByRole('button', { name: 'Phân loại ảnh', exact: true });
  await upload.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(8 * 1024 * 1024 + 1) });
  await expect(page.getByRole('alert')).toContainText('8 MB');
  await expect(classify).toBeDisabled();
  await upload.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  await expect(page.getByRole('alert')).toContainText('Không đọc được ảnh');
  await expect(classify).toBeDisabled();

  const uploadBytes = [...Buffer.concat([await readFile(sample), Buffer.from([0])])];
  const transfer = await page.evaluateHandle((bytes) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(bytes)], 'demo.jpg', { type: 'image/jpeg' }));
    return data;
  }, uploadBytes);
  await page.locator('.upload-preview').dispatchEvent('drop', { dataTransfer: transfer });
  await transfer.dispose();
  await expect(classify).toBeEnabled();
  await classify.click();
  await expect(page.locator('.rank-list li')).toHaveCount(5);
  await expect(page.getByText('Tên món ăn thực tế', { exact: true })).toHaveCount(0);

  expect(metricsRequests).toEqual([]);
  await page.getByText('Thông tin và hiệu năng mô hình', { exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Tập kiểm tra', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Độ chính xác Top-1 theo vòng huấn luyện' })).toBeVisible();
  await page.getByText('Báo cáo đánh giá phân loại và ma trận nhầm lẫn theo loại món', { exact: true }).click();
  await expect(page.getByRole('columnheader', { name: 'Món ăn mô hình dự đoán' })).toBeVisible();
  expect(metricsRequests).toHaveLength(1);
  await page.screenshot({ path: `${screenshots}/after-food-assessment.png`, fullPage: true });
});

test('route handles an unreachable destination without inventing a cost', async ({ page }) => {
  await page.goto('/#route');
  await expect(page.getByRole('heading', { name: 'Kết quả tìm đường' })).toBeVisible();
  await page.getByLabel('Điểm trung gian', { exact: true }).selectOption('landmark=bookstore');
  await page.getByRole('button', { name: 'Thêm điểm trung gian' }).click();
  await expect(page.getByLabel('Điểm trung gian', { exact: true }).getByRole('option', { name: 'Bookstore', exact: true })).toHaveAttribute('disabled', '');
  await page.route('**/api/route/search', async (route) => {
    const response = await route.fetch({
      postData: { ...route.request().postDataJSON(), end: 'demo=impossible' },
    });
    const result = await response.json();
    expect(result.found).toBe(false);
    expect(result.cost).toBeNull();
    await route.fulfill({ response });
  }, { times: 1 });
  await page.getByRole('button', { name: 'Tìm đường', exact: true }).click();
  await expect(page.getByText(/Không tìm được tuyến thỏa/)).toBeVisible();
  await expect(page.getByText('Quãng đường', { exact: true })).toHaveCount(0);
});

test('logic maps contradiction, adds facts, preserves drafts and confirms clearing', async ({ page }) => {
  await page.goto('/#logic');
  await page.getByRole('button', { name: 'Logic vị từ', exact: true }).click();
  const query = page.getByLabel('Truy vấn', { exact: true });
  await query.fill('!Granddaughter(mai,minh)');
  await page.getByRole('button', { name: 'Truy vấn gia đình' }).click();
  await expect(page.getByText('Mâu thuẫn với cơ sở tri thức', { exact: true })).toBeVisible();
  await query.fill('InvalidPredicate()');
  await expect(page.getByText('Mâu thuẫn với cơ sở tri thức', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Truy vấn gia đình' }).click();
  await expect(page.getByRole('alert')).toContainText('cú pháp');

  const semantic = page.getByRole('button', { name: 'Phân tích ngôn ngữ (Semantic Parsing)' });
  await semantic.click();
  const sentence = 'Every tabby is a cat.';
  await page.getByRole('button', { name: sentence, exact: true }).click();
  await page.getByRole('button', { name: 'Thêm dữ kiện', exact: true }).click();
  await expect(page.getByText('Đã thêm dữ kiện', { exact: true })).toBeVisible();
  const knowledge = page.locator('.knowledge');
  await expect(knowledge).toContainText(sentence);
  await page.getByRole('button', { name: 'Logic mệnh đề', exact: true }).click();
  await semantic.click();
  await expect(page.getByLabel('Câu đầu vào')).toHaveValue(sentence);
  await expect(knowledge).toContainText(sentence);
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Xóa cơ sở tri thức' }).click();
  await expect(knowledge).toContainText(sentence);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Xóa cơ sở tri thức' }).click();
  await expect(page.getByText('Cơ sở tri thức đang trống.')).toBeVisible();
  await page.getByRole('button', { name: 'Khôi phục dữ liệu mẫu' }).click();
  await expect(knowledge.locator('li')).toHaveCount(2);
});

test('distinguishes initial outage, recovery and connection loss', async ({ page }) => {
  test.setTimeout(45000);
  let available = false;
  await page.route('**/api/health', (route) => available ? route.continue() : route.abort());
  await page.goto('/#food');
  await expect(page.locator('.sidebar-footer')).toHaveText('Chưa kết nối được');
  await expect(page.getByRole('button', { name: 'Phân loại ảnh', exact: true })).toBeDisabled();
  available = true;
  await expect(page.locator('.sidebar-footer')).toHaveText('Hệ thống sẵn sàng', { timeout: 12000 });
  await expect(page.getByRole('button', { name: 'Phân loại ảnh', exact: true })).toBeEnabled();
  available = false;
  await expect(page.locator('.sidebar-footer')).toHaveText('Đã mất kết nối', { timeout: 12000 });
  await expect(page.getByRole('button', { name: 'Phân loại ảnh', exact: true })).toBeDisabled();
  available = true;
  await expect(page.locator('.sidebar-footer')).toHaveText('Hệ thống sẵn sàng', { timeout: 12000 });
  await expect(page.getByRole('button', { name: 'Phân loại ảnh', exact: true })).toBeEnabled();
});
