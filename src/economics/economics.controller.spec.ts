import { Test, TestingModule } from '@nestjs/testing';
import { EconomicsController } from './economics.controller';
import { EconomicsService } from './economics.service';
import { CloudUploadService } from '../shared/cloudinary.service';

describe('EconomicsController', () => {
  let controller: EconomicsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EconomicsController],
      providers: [
        {
          provide: EconomicsService,
          useValue: {},
        },
        {
          provide: CloudUploadService,
          useValue: {},
        },
      ],
    }).compile();

    controller = module.get<EconomicsController>(EconomicsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
