export async function api<T>(path: string, data?: object, signal?: AbortSignal): Promise<T> {
  const multipart = data instanceof FormData;
  const timeout = AbortSignal.timeout(path === '/api/health' ? 5000 : 20000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const response = await fetch(path, {
      method: data ? 'POST' : 'GET',
      headers: data && !multipart ? { 'Content-Type': 'application/json' } : undefined,
      body: data ? (multipart ? data : JSON.stringify(data)) : undefined,
      signal: requestSignal,
    });
    if (!response.ok) {
      if (response.status === 504) throw new UserError('Yêu cầu mất quá nhiều thời gian. Hãy thử lại với ít dữ kiện hơn.');
      if (response.status === 429 || response.status === 503) {
        throw new UserError(path === '/api/food/predict' ? 'Chưa thể phân loại ảnh. Hãy kiểm tra trạng thái mô hình và thử lại.' : 'Dịch vụ đang bận hoặc chưa sẵn sàng. Hãy thử lại sau.');
      }
      if (response.status === 413) {
        throw new UserError('Ảnh vượt giới hạn 8 MB hoặc 16 megapixel.');
      }
      if (response.status === 400 || response.status === 422) {
        throw new UserError(inputError(path));
      }
      throw new UserError('Dịch vụ gặp lỗi khi xử lý yêu cầu. Hãy thử lại sau.');
    }
    return await response.json() as T;
  } catch (error) {
    if (timeout.aborted) throw new UserError('Phản hồi mất quá nhiều thời gian. Hãy thử lại.');
    throw error;
  }
}

class UserError extends Error {}

function inputError(path: string): string {
  if (path === '/api/food/predict') return 'Không đọc được ảnh. Hãy chọn ảnh JPEG, PNG hoặc WebP hợp lệ.';
  if (path === '/api/logic/first-order') return 'Kiểm tra tên vị từ, số đối số và cú pháp. Mỗi dòng chỉ nhập một dữ kiện.';
  if (path === '/api/logic/parse' || path === '/api/logic/query') {
    return 'Câu hoặc dữ kiện nằm ngoài văn phạm được hỗ trợ. Hãy thử một câu mẫu có dấu chấm hoặc dấu hỏi.';
  }
  if (path.startsWith('/api/route/')) return 'Thiết lập hành trình chưa hợp lệ. Hãy kiểm tra các điểm đã chọn.';
  return 'Dữ liệu đầu vào chưa hợp lệ. Hãy kiểm tra và thử lại.';
}

export function message(error: unknown): string {
  return error instanceof UserError ? error.message : 'Không thể tải dữ liệu. Hãy kiểm tra kết nối và thử lại.';
}

const AMENITIES: Record<string, string> = {
  food: 'Địa điểm ăn uống', cafe: 'Quán cà phê', restaurant: 'Nhà hàng', fast_food: 'Quán ăn nhanh',
  parking: 'Bãi đỗ xe', bicycle_parking: 'Bãi đỗ xe đạp', bench: 'Ghế nghỉ', toilets: 'Nhà vệ sinh',
  drinking_water: 'Điểm nước uống', library: 'Thư viện', fountain: 'Đài phun nước',
  loading_dock: 'Điểm bốc dỡ hàng', parking_entrance: 'Lối vào bãi đỗ xe',
};
export function label(value: string): string {
  const text = value.split('=').at(-1) ?? value;
  if (value.startsWith('amenity=')) return `${AMENITIES[text] ?? 'Tiện ích'} (${value})`;
  return text.replaceAll('_', ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

const formatters = new Map<number, Intl.NumberFormat>();
export function number(value: number, digits = 2): string {
  let formatter = formatters.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits });
    formatters.set(digits, formatter);
  }
  return formatter.format(value);
}
