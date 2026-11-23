export function createPaginatedResponse<T>(
  data: T[],
  total: number,
  { page, limit }: { page: number; limit: number },
) {
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
