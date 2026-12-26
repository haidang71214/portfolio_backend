export const RedisKeys = {
  SystemConfig: 'system:config',

  AllUser: 'user:all',
  UserProfile: (userId: string) => `user:profile:${userId}`,

  ResetCode: (userId: string) => `user:reset_code:${userId}`,
  EndedSession: (sessionId: string) => `user:ended_session:${sessionId}`,
  TokensFrom: (keycloakId: string) => `user:tokens_from:${keycloakId}`,
  ResetTries: (userId: string) => `user:reset_tries:${userId}`,

  AllTechStacks: 'tech_stack:all',
  TechStackDetail: (techId: string) => `tech_stack:detail:${techId}`,

  ProjectDetail: (projectId: string) => `project:detail:${projectId}`,
  ProjectsByUserId: (userId: string) => `user:${userId}:project_list`,

  AllPortfolios: 'portfolio:all',
  PortfolioDetail: (userId: string) => `portfolio:detail:${userId}`,
  PortfolioByUserId: (userId: string) => `user:${userId}:portfolio`,

  SkillsByUserId: (userId: string) => `user:${userId}:skills`,
  SkillDetail: (skillId: string) => `skill:detail:${skillId}`,

  CertificatesByUserId: (userId: string) => `user:${userId}:certificates`,
  CertificateDetail: (certId: string) => `certificate:detail:${certId}`,

  ExperiencesByUserId: (userId: string) => `user:${userId}:experiences`,
  ExperienceDetail: (expId: string) => `experience:detail:${expId}`,

  ArticlesByUserId: (userId: string) => `user:${userId}:articles`,
  ArticleDetail: (articleId: string) => `article:detail:${articleId}`,

  AchievementsByUserId: (userId: string) => `user:${userId}:achievements`,
  AchievementDetail: (achievementId: string) =>
    `achievement:detail:${achievementId}`,

  ResearchByUserId: (userId: string) => `user:${userId}:research`,
  ResearchDetail: (researchId: string) => `research:detail:${researchId}`,

  AllTemplates: 'template:all',
  TemplateDetail: (templateId: string) => `template:detail:${templateId}`,
  OwnedTemplatesByUserId: (userId: string) => `user:${userId}:owned_templates`,
};
