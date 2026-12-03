export async function api<T>(path: string, data?: object, signal?: AbortSignal): Promise<T> {
  const multipart = data instanceof FormData;
  const response = await fetch(path, {
    method: data ? 'POST' : 'GET',
    headers: data && !multipart ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? (multipart ? data : JSON.stringify(data)) : undefined,
    signal,
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(typeof body.detail === 'string' ? body.detail : 'Dữ liệu đầu vào không hợp lệ.');
  }
  return body as T;
}

export function message(error: unknown): string {
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi.';
}

export function label(value: string): string {
  const text = value.split('=').at(-1) ?? value;
  if (value === 'amenity=food') return 'Địa điểm ăn uống (amenity=food)';
  return text.replaceAll('_', ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function number(value: number, digits = 2): string {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits }).format(value);
}
