// D:\portfolio\src\until\redis-key.until.ts
export const RedisKeys = {
  // 1. Cấp độ toàn hệ thống (Global)
  SystemConfig: 'system:config',

  // 2. Module Users
  UserProfile: (userId: string) => `user:profile:${userId}`,

  // 3. Module Technology (Tech Stack)
  AllTechnologies: 'tech:all', // Nếu bạn hay query toàn bộ tech stack
  TechDetail: (techId: string) => `tech:detail:${techId}`,
  
  // 4. Module Profile (Portfolio của bạn)
  MyProfile: 'profile:main', // Có thể chỉ có 1 profile chính
  
  // 5. Auth / JWT (Ví dụ lưu refresh token blacklist hoặc session)
  AuthSession: (userId: string) => `auth:session:${userId}`,
  BlacklistedToken: (jti: string) => `auth:blacklist:${jti}`, // jti là JWT ID

  // 6. Phân trang hoặc List (ví dụ danh sách user)
  PaginatedUsers: (page: number, limit: number) => `users:list:page_${page}:limit_${limit}`,
};
