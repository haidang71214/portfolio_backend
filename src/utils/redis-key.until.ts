// D:\portfolio\src\until\redis-key.until.ts
export const RedisKeys = {
  // 1. Cấp độ toàn hệ thống (Global)
  SystemConfig: 'system:config',

  // 2. Module Users
  AllUser:'user:all',
  UserProfile: (userId: string) => `user:profile:${userId}`,

  // 3. Module Technology (Tech Stack & Projects)
  // --- TECH STACKS ---
  AllTechStacks: 'tech_stack:all', 
  TechStackDetail: (techId: string) => `tech_stack:detail:${techId}`, 
  
  // --- PROJECTS ---
  ProjectDetail: (projectId: string) => `project:detail:${projectId}`, 
  ProjectsByUserId: (userId: string) => `user:${userId}:project_list`, 

  // 4. Module Profile (Portfolio, Skills, Certs, Experiences)
  // --- PORTFOLIOS ---
  AllPortfolios: 'portfolio:all',
  PortfolioDetail: (portfolioId: string) => `portfolio:detail:${portfolioId}`,
  PortfolioByUserId: (userId: string) => `user:${userId}:portfolio`, 

  // --- SKILLS ---
  SkillsByUserId: (userId: string) => `user:${userId}:skills`,
  SkillDetail: (skillId: string) => `skill:detail:${skillId}`,

  // --- CERTIFICATES ---
  CertificatesByUserId: (userId: string) => `user:${userId}:certificates`,
  CertificateDetail: (certId: string) => `certificate:detail:${certId}`,

  // --- EXPERIENCES ---
  ExperiencesByUserId: (userId: string) => `user:${userId}:experiences`,
  ExperienceDetail: (expId: string) => `experience:detail:${expId}`,

  // --- JOURNALIST ARTICLES ---
  ArticlesByUserId: (userId: string) => `user:${userId}:articles`,
  ArticleDetail: (articleId: string) => `article:detail:${articleId}`,

  // --- ECONOMICS BUSINESS ACHIEVEMENTS ---
  AchievementsByUserId: (userId: string) => `user:${userId}:achievements`,
  AchievementDetail: (achievementId: string) => `achievement:detail:${achievementId}`,

  // --- ECONOMICS RESEARCH REPORTS ---
  ResearchByUserId: (userId: string) => `user:${userId}:research`,
  ResearchDetail: (researchId: string) => `research:detail:${researchId}`,

  // 5. Module Templates
  AllTemplates: 'template:all',
  TemplateDetail: (templateId: string) => `template:detail:${templateId}`,
  OwnedTemplatesByUserId: (userId: string) => `user:${userId}:owned_templates`,
};


