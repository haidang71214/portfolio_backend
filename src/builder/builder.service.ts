import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CustomComponentKind, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CloudUploadService } from '../shared/cloudinary.service';
import { PageSettingsDto, SaveComponentDto } from './dto/builder.dto';
import {
  assertSafeContent,
  customComponentIds,
  PageDoc,
  parsePageDoc,
  parseSlug,
  slugFrom,
} from './page-doc';
import { prepareImage } from './image-file';
import { isPro, servedDomain } from '../pro/plan';
import { publicData, publicDoc } from './public-page';

const EMPTY_PAGE: PageDoc = {
  version: 1,
  mode: 'guided',
  theme: {},
  blocks: [],
};
const MAX_COMPONENTS = 60;
const asJson = (value: unknown) => value as Prisma.InputJsonValue;
const isDuplicate = (error: unknown) =>
  (error as { code?: string })?.code === 'P2002';

const WITH_PLAN = {
  domain: true,
  user: { select: { pro_until: true } },
} satisfies Prisma.portfolio_pagesInclude;

@Injectable()
export class BuilderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudUploadService,
  ) {}

  async getMyPage(userId: string) {
    const page =
      (await this.prisma.portfolio_pages.findUnique({
        where: { user_id: userId },
        include: WITH_PLAN,
      })) ?? (await this.createPage(userId));
    return this.toEditorPage(page);
  }

  private async createPage(userId: string) {
    const user = await this.prisma.users.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
    const base = slugFrom(user.username);
    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = Math.random().toString(36).slice(2, 6);
      try {
        return await this.prisma.portfolio_pages.create({
          data: {
            user_id: userId,
            slug: attempt === 0 ? base : `${base}-${suffix}`,
            draft: asJson(EMPTY_PAGE),
          },
          include: WITH_PLAN,
        });
      } catch (error) {
        if (!isDuplicate(error)) throw error;
        // Two requests may open the first page at the same time
        const existing = await this.prisma.portfolio_pages.findUnique({
          where: { user_id: userId },
          include: WITH_PLAN,
        });
        if (existing) return existing;
      }
    }
    throw new ConflictException('Chưa tạo được link, bạn thử lại nhé');
  }

  async saveDraft(userId: string, input: unknown, version: number) {
    const doc = parsePageDoc(input);
    const saved = await this.prisma.portfolio_pages.updateMany({
      where: { user_id: userId, version },
      data: { draft: asJson(doc), version: { increment: 1 } },
    });
    if (saved.count === 0) await this.throwStale(userId);
    return this.getMyPage(userId);
  }

  async publish(userId: string, version: number) {
    const page = await this.prisma.portfolio_pages.findUnique({
      where: { user_id: userId },
    });
    if (page?.version !== version) return this.throwStale(userId);
    const doc = parsePageDoc(page.draft);
    if (!doc.blocks.some((block) => !block.hidden)) {
      throw new BadRequestException(
        'Trang chưa có khối nào hiển thị, bạn thêm khối trước khi xuất bản nhé',
      );
    }
    doc.blocks = doc.blocks.filter((block) => !block.hidden);
    doc.components = await this.snapshotComponents(userId, doc);

    const saved = await this.prisma.portfolio_pages.updateMany({
      where: { user_id: userId, version },
      data: { published: asJson(doc), published_at: new Date() },
    });
    if (saved.count === 0) await this.throwStale(userId);
    return this.getMyPage(userId);
  }

  private async throwStale(userId: string): Promise<never> {
    const exists = await this.prisma.portfolio_pages.count({
      where: { user_id: userId },
    });
    if (!exists) throw new NotFoundException('Bạn chưa có trang portfolio');
    throw new ConflictException(
      'Trang này vừa được sửa ở một cửa sổ khác. Bạn tải lại trang để lấy bản mới nhất',
    );
  }

  async updateSettings(userId: string, dto: PageSettingsDto) {
    await this.getMyPage(userId);
    try {
      await this.prisma.portfolio_pages.update({
        where: { user_id: userId },
        data: {
          slug: dto.slug === undefined ? undefined : parseSlug(dto.slug),
          is_public: dto.isPublic,
          count_visits: dto.countVisits,
        },
      });
    } catch (error) {
      if (isDuplicate(error)) {
        throw new ConflictException('Tên link này đã có người dùng');
      }
      throw error;
    }
    return this.getMyPage(userId);
  }

  async getPublicPage(slug: string) {
    const page = await this.prisma.portfolio_pages.findUnique({
      where: { slug: slug.toLowerCase() },
      include: WITH_PLAN,
    });
    if (!page || !page.is_public || !page.published) {
      throw new NotFoundException('Portfolio này không tồn tại hoặc đang tắt');
    }
    const doc = publicDoc(page.published as unknown as PageDoc);
    return {
      slug: page.slug,
      publishedAt: page.published_at,
      countVisits: page.count_visits,
      pro: isPro(page.user.pro_until),
      domain: servedDomain(page.domain, page.user.pro_until),
      doc,
      data: publicData(await this.getPortfolioData(page.user_id), doc),
    };
  }

  /** Everything the blocks can show about one person, in one request */
  async getPortfolioData(userId: string) {
    const byUser = { where: { user_id: userId } };
    const [
      user,
      skills,
      experiences,
      certificates,
      projects,
      articles,
      achievements,
      research,
    ] = await Promise.all([
      this.prisma.users.findUnique({
        where: { id: userId },
        select: {
          username: true,
          email: true,
          images_url: true,
          major: true,
          user_portfolios: {
            select: {
              title: true,
              bio: true,
              github: true,
              linkedin: true,
              website: true,
              location: true,
            },
          },
        },
      }),
      this.prisma.skills.findMany(byUser),
      this.prisma.experiences.findMany({
        ...byUser,
        orderBy: { start_date: 'desc' },
      }),
      this.prisma.certificates.findMany({
        ...byUser,
        orderBy: { issue_date: 'desc' },
      }),
      this.prisma.projects.findMany({
        where: { user_id: userId, is_active: true },
        orderBy: [{ order_index: 'asc' }, { created_at: 'desc' }],
        include: {
          project_images: { orderBy: { display_order: 'asc' } },
          project_tech_stack: { include: { tech_stack: true } },
        },
      }),
      this.prisma.journalist_articles.findMany({
        ...byUser,
        orderBy: { published_at: 'desc' },
      }),
      this.prisma.business_achievements.findMany({
        ...byUser,
        orderBy: { achieved_at: 'desc' },
      }),
      this.prisma.economic_research.findMany({
        ...byUser,
        orderBy: { published_at: 'desc' },
      }),
    ]);
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
    const { user_portfolios: profile, ...account } = user;

    return {
      owner: { ...account, ...profile },
      skills,
      experiences,
      certificates,
      projects: projects.map(
        ({ project_images, project_tech_stack, ...project }) => ({
          ...project,
          images: project_images.map((image) => image.image_url),
          tech: project_tech_stack.map((item) => item.tech_stack.name),
        }),
      ),
      articles,
      achievements,
      research,
    };
  }

  // ── Personal components ────────────────────────────────────────────

  listComponents(userId: string) {
    return this.prisma.custom_components.findMany({
      where: { user_id: userId },
      orderBy: { updated_at: 'desc' },
    });
  }

  async createDesign(userId: string, dto: SaveComponentDto) {
    if (!dto.design) throw new BadRequestException('Bản vẽ đang trống');
    assertSafeContent(dto.design);
    await this.assertRoomForComponent(userId);
    return this.prisma.custom_components.create({
      data: {
        user_id: userId,
        name: dto.name.trim(),
        kind: CustomComponentKind.DESIGN,
        design: asJson(dto.design),
      },
    });
  }

  async createUpload(userId: string, name: string, file?: Express.Multer.File) {
    const image = prepareImage(file);
    await this.assertRoomForComponent(userId);
    const uploaded = await this.cloudinaryService.uploadImage(
      image,
      'components',
    );
    return this.prisma.custom_components.create({
      data: {
        user_id: userId,
        name: name.trim().slice(0, 80) || 'Bản vẽ',
        kind: CustomComponentKind.UPLOAD,
        image_url: uploaded.secure_url,
      },
    });
  }

  async updateComponent(userId: string, id: string, dto: SaveComponentDto) {
    const component = await this.findOwnComponent(userId, id);
    if (dto.design) assertSafeContent(dto.design);
    return this.prisma.custom_components.update({
      where: { id },
      data: {
        name: dto.name.trim(),
        design:
          dto.design && component.kind === CustomComponentKind.DESIGN
            ? asJson(dto.design)
            : undefined,
      },
    });
  }

  async deleteComponent(userId: string, id: string) {
    await this.findOwnComponent(userId, id);
    // The uploaded file stays: a published page may still show it
    return this.prisma.custom_components.delete({ where: { id } });
  }

  async uploadImage(file?: Express.Multer.File) {
    const uploaded = await this.cloudinaryService.uploadImage(
      prepareImage(file),
      'builder',
    );
    return { url: uploaded.secure_url };
  }

  private async findOwnComponent(userId: string, id: string) {
    const component = await this.prisma.custom_components.findFirst({
      where: { id, user_id: userId },
    });
    if (!component) throw new NotFoundException('Không tìm thấy component này');
    return component;
  }

  private async assertRoomForComponent(userId: string) {
    const count = await this.prisma.custom_components.count({
      where: { user_id: userId },
    });
    if (count >= MAX_COMPONENTS) {
      throw new BadRequestException(
        `Bạn có tối đa ${MAX_COMPONENTS} component tự thiết kế`,
      );
    }
  }

  private async snapshotComponents(userId: string, doc: PageDoc) {
    const ids = customComponentIds(doc);
    if (ids.length === 0) return {};
    const components = await this.prisma.custom_components.findMany({
      where: { user_id: userId, id: { in: ids } },
      select: {
        id: true,
        name: true,
        kind: true,
        design: true,
        image_url: true,
      },
    });
    return Object.fromEntries(components.map((item) => [item.id, item]));
  }

  private toEditorPage(
    page: Prisma.portfolio_pagesGetPayload<{ include: typeof WITH_PLAN }>,
  ) {
    return {
      slug: page.slug,
      isPublic: page.is_public,
      countVisits: page.count_visits,
      pro: isPro(page.user.pro_until),
      domain: servedDomain(page.domain, page.user.pro_until),
      version: page.version,
      draft: page.draft,
      publishedAt: page.published_at,
      updatedAt: page.updated_at,
    };
  }
}
