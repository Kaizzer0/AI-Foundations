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
  await expect(page.locator('.route-result')).toContainText('Bookstore');
});
